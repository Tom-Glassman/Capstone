/**
  ******************************************************************************
  * @attention
  *
  * Copyright (c) 2022 STMicroelectronics.
  * All rights reserved.
  *
  * This software is licensed under terms that can be found in the LICENSE file
  * in the root directory of this software component.
  * If no LICENSE file comes with this software, it is provided AS-IS.
  *
  ******************************************************************************
  */

#include "peripherals.h"
#include "reg_map.h"

#include <stdint.h>
#include <stdbool.h>
#include "iir2.h"
#include "network.h"
#include "network_data.h"

#define ACC_SENS 0.000244f
#define GYRO_SENS 1u

void __attribute__ ((signal)) algo_00_init(void);
void __attribute__ ((signal)) algo_00(void);
void __attribute__ ((signal)) algo_01_init(void);
void __attribute__ ((signal)) algo_01(void);


static volatile uint32_t int_status;

// Algo 0 stuff
static struct iir2 filt[3];

// Global stuff
// structure to hold samples, 12 bytes per struct
typedef struct {
	int16_t accel_x;
	int16_t accel_y;
	int16_t accel_z;
	int16_t gyro_x;
	int16_t gyro_y;
	int16_t gyro_z;
} imu_sample_t;

// 52Hz for 8 second rep max, takes 5kb max (assume it takes max for memory)
#define BUFFER_SIZE 400
static volatile imu_sample_t buffer[BUFFER_SIZE];
static volatile uint16_t head = 0;
static volatile uint16_t count = 0;
static volatile uint32_t tick = 0;


// ─── Algo 1: CNN + State Machine ────────────────────────────────────────────

// CNN window parameters — must match training config
#define WINDOW_SIZE   20
#define NUM_CHANNELS  6
#define NUM_CLASSES   4
#define INFERENCE_STRIDE 5  // run inference every N ticks (~96ms at 52Hz)

// Phase labels — must match training label_map
// NOTE: idle (0) removed from state machine for testing, but CNN still outputs it
#define PHASE_IDLE    0
#define PHASE_DESCENT 1
#define PHASE_PAUSE   2
#define PHASE_ASCENT  3

// Normalization constants from training (preprocess.py config.json)
// TODO: replace with actual values from your trained model
static const float norm_mean[NUM_CHANNELS] = { 21.6817f, -130.6594f, 3813.3684f, 206.0390f, -319.9383f, -128.2815f };
static const float norm_std[NUM_CHANNELS]  = { 1657.8153f, 136.5285f, 625.0075f, 208.5667f, 1114.1652f, 197.0041f };

// Quantization parameters from network.h
#define INPUT_SCALE      0.0684676543f
#define INPUT_ZERO_POINT 16

// ─── ST Edge AI network context and buffers ─────────────────────────────────
static _stai_network_context _net_ctx;
static stai_network *net = (stai_network *)&_net_ctx;
static int8_t *net_input = NULL;
static int8_t *net_output = NULL;

// Activation buffer (scratch memory for inference)
static uint8_t _net_activations[STAI_NETWORK_ACTIVATIONS_SIZE]
	__attribute__((aligned(STAI_NETWORK_CONTEXT_ALIGNMENT)));

// ─── State Machine (TEST VERSION — no idle, no confirmation) ────────────────
//
// Cycle: DESCENT → PAUSE → ASCENT → (rep complete) → DESCENT ...
// CNN class 0 (idle) is IGNORED — only classes 1,2,3 drive transitions.
// No confirmation count — raw argmax directly updates phase.
//
// DOUT register layout for metadata:
//   DOUT_08: current phase (1-3, never 0)
//   DOUT_09: rep count
//   DOUT_10: tick at rep_start   (→ DESCENT)
//   DOUT_11: tick at pause       (DESCENT → PAUSE)
//   DOUT_12: tick at ascent      (PAUSE → ASCENT)
//   DOUT_13: tick at rep_end     (ASCENT → next DESCENT)
//   DOUT_14: rep_complete flag   (1 when a full rep just finished, ESP32 clears it)

static uint8_t  current_phase = PHASE_DESCENT;  // start in descent (no idle)
static uint16_t rep_count = 0;

// Timestamps for current rep
static uint32_t tick_rep_start = 0;
static uint32_t tick_pause     = 0;
static uint32_t tick_ascent    = 0;
static uint32_t tick_rep_end   = 0;

static uint8_t get_predicted_class(void)
{
	// Find argmax of int8 output — highest value = most likely class
	int8_t best_val = net_output[0];
	uint8_t best = 0;
	for (uint8_t i = 1; i < NUM_CLASSES; i++) {
		if (net_output[i] > best_val) {
			best_val = net_output[i];
			best = i;
		}
	}
	return best;
}

static bool is_valid_transition(uint8_t from, uint8_t to)
{
	// No idle in the cycle: DESCENT → PAUSE → ASCENT → DESCENT
	if (from == PHASE_DESCENT && to == PHASE_PAUSE)   return true;
	if (from == PHASE_PAUSE   && to == PHASE_ASCENT)  return true;
	if (from == PHASE_ASCENT  && to == PHASE_DESCENT) return true;
	return false;
}

static void update_state_machine(uint8_t predicted)
{
	// Ignore idle predictions entirely
	if (predicted == PHASE_IDLE) return;

	// No confirmation — accept immediately
	if (predicted == current_phase) return;
	if (!is_valid_transition(current_phase, predicted)) return;

	// Completing ASCENT → DESCENT means a rep just finished
	if (current_phase == PHASE_ASCENT && predicted == PHASE_DESCENT) {
		tick_rep_end = tick;
		rep_count++;

		cast_uint32_t(ISPU_DOUT_10) = tick_rep_start;
		cast_uint32_t(ISPU_DOUT_11) = tick_pause;
		cast_uint32_t(ISPU_DOUT_12) = tick_ascent;
		cast_uint32_t(ISPU_DOUT_13) = tick_rep_end;
		cast_uint16_t(ISPU_DOUT_14) = 1;  // rep_complete flag
	}

	current_phase = predicted;

	switch (current_phase) {
	case PHASE_DESCENT:
		tick_rep_start = tick;
		break;
	case PHASE_PAUSE:
		tick_pause = tick;
		break;
	case PHASE_ASCENT:
		tick_ascent = tick;
		break;
	}
}

static uint8_t stride_counter = 0;


// ─── Algo implementations ───────────────────────────────────────────────────

void __attribute__ ((signal)) algo_00_init(void)
{
	struct iir2_conf filt_conf = {
		.b = { 0.1942608f,  0.3885216f, 0.1942608f },
		.a = { 1.0f, -0.42693741f, 0.20398061f },
		.fast_set = true
	};

	for (uint8_t i = 0; i < 3u; i++) {
		iir2_init(&filt[i], &filt_conf);
	}
}

void __attribute__ ((signal)) algo_00(void)
{
	float acc[3], acc_f[3];
	imu_sample_t current_sample;

	current_sample.gyro_x = cast_sint16_t(ISPU_GRAW_X);
	current_sample.gyro_y = cast_sint16_t(ISPU_GRAW_Y);
	current_sample.gyro_z = cast_sint16_t(ISPU_GRAW_Z);
	acc[0] = (float)cast_sint16_t(ISPU_ARAW_X) * ACC_SENS;
	acc[1] = (float)cast_sint16_t(ISPU_ARAW_Y) * ACC_SENS;
	acc[2] = (float)cast_sint16_t(ISPU_ARAW_Z) * ACC_SENS;

	for (uint8_t i = 0; i < 3u; i++) {
		acc_f[i] = iir2_run(&filt[i], acc[i]);
	}

	current_sample.accel_x = (int16_t)(acc_f[0] * (1.0f / ACC_SENS));
	current_sample.accel_y = (int16_t)(acc_f[1] * (1.0f / ACC_SENS));
	current_sample.accel_z = (int16_t)(acc_f[2] * (1.0f / ACC_SENS));

	buffer[head] = current_sample;
	head = (head + 1) % BUFFER_SIZE;
	if (count < BUFFER_SIZE) count++;
	tick++;

	cast_sint16_t(ISPU_DOUT_00) = current_sample.accel_x;
	cast_sint16_t(ISPU_DOUT_01) = current_sample.accel_y;
	cast_sint16_t(ISPU_DOUT_02) = current_sample.accel_z;
	cast_sint16_t(ISPU_DOUT_03) = current_sample.gyro_x;
	cast_sint16_t(ISPU_DOUT_04) = current_sample.gyro_y;
	cast_sint16_t(ISPU_DOUT_05) = current_sample.gyro_z;
	cast_uint32_t(ISPU_DOUT_06) = tick;

	int_status = int_status | 0x1u;
}

void __attribute__ ((signal)) algo_01_init(void)
{
	// Initialize the neural network context
	stai_network_init(net);

	// Provide the activation buffer (scratch memory used during inference)
	stai_ptr act_ptr = (stai_ptr)_net_activations;
	stai_network_set_activations(net, &act_ptr, STAI_NETWORK_ACTIVATIONS_NUM);

	// Get pointers to the network's pre-allocated input and output buffers
	stai_ptr in_ptr = NULL;
	stai_size n_in = 0;
	stai_network_get_inputs(net, &in_ptr, &n_in);
	net_input = (int8_t *)in_ptr;

	stai_ptr out_ptr = NULL;
	stai_size n_out = 0;
	stai_network_get_outputs(net, &out_ptr, &n_out);
	net_output = (int8_t *)out_ptr;

	// Initialize state machine (test: start in descent, no idle)
	current_phase = PHASE_DESCENT;
	rep_count = 0;
	stride_counter = 0;

	// Clear metadata registers
	cast_uint16_t(ISPU_DOUT_08) = PHASE_DESCENT;
	cast_uint16_t(ISPU_DOUT_09) = 0;
	cast_uint32_t(ISPU_DOUT_10) = 0;
	cast_uint32_t(ISPU_DOUT_11) = 0;
	cast_uint32_t(ISPU_DOUT_12) = 0;
	cast_uint32_t(ISPU_DOUT_13) = 0;
	cast_uint16_t(ISPU_DOUT_14) = 0;
}

void __attribute__ ((signal)) algo_01(void)
{
	// Only run inference every INFERENCE_STRIDE ticks
	stride_counter++;
	if (stride_counter < INFERENCE_STRIDE) return;
	stride_counter = 0;

	// Need at least a full window in the buffer
	if (count < WINDOW_SIZE) return;

	// ── Fill CNN input from circular buffer ──
	// Read the most recent WINDOW_SIZE samples, normalize, quantize to int8
	uint16_t start;
	if (head >= WINDOW_SIZE) {
		start = head - WINDOW_SIZE;
	} else {
		start = BUFFER_SIZE - (WINDOW_SIZE - head);
	}

	for (uint8_t t = 0; t < WINDOW_SIZE; t++) {
		uint16_t idx = (start + t) % BUFFER_SIZE;
		volatile imu_sample_t *s = &buffer[idx];

		float raw[NUM_CHANNELS];
		raw[0] = (float)s->accel_x;
		raw[1] = (float)s->accel_y;
		raw[2] = (float)s->accel_z;
		raw[3] = (float)s->gyro_x;
		raw[4] = (float)s->gyro_y;
		raw[5] = (float)s->gyro_z;

		// Normalize then quantize to int8, write into network input buffer
		// Layout: channels_last → [timestep][channel]
		for (uint8_t ch = 0; ch < NUM_CHANNELS; ch++) {
			float normalized = (raw[ch] - norm_mean[ch]) / norm_std[ch];
			int32_t quantized = (int32_t)(normalized / INPUT_SCALE + INPUT_ZERO_POINT);

			// Clamp to int8 range
			if (quantized > 127) quantized = 127;
			if (quantized < -128) quantized = -128;

			net_input[t * NUM_CHANNELS + ch] = (int8_t)quantized;
		}
	}

	// ── Run CNN inference (blocking) ──
	stai_network_run(net, STAI_MODE_SYNC);

	// ── Get prediction and update state machine ──
	uint8_t predicted = get_predicted_class();
	update_state_machine(predicted);

	// ── Always write current state ──
	cast_uint16_t(ISPU_DOUT_08) = current_phase;
	cast_uint16_t(ISPU_DOUT_09) = rep_count;
}

int main(void)
{
	uint8_t status = cast_uint8_t(ISPU_STATUS);
	status = status | 0x04u;
	cast_uint8_t(ISPU_STATUS) = status;

	// enable both algo_00 and algo_01
	cast_uint8_t(ISPU_GLB_CALL_EN) = 0x03u;

	while (true) {
		stop_and_wait_start_pulse;

		int_status = 0u;
		cast_uint32_t(ISPU_INT_STATUS) = 0u;
		cast_uint8_t(ISPU_INT_PIN) = 0u;

		cast_uint32_t(ISPU_CALL_EN) = cast_uint32_t(ISPU_ALGO) << 1;

		while (cast_uint32_t(ISPU_CALL_EN) != 0u) {
		}

		uint8_t int_pin = 0u;
		int_pin |= ((int_status & cast_uint32_t(ISPU_INT1_CTRL)) > 0u) ? 0x01u : 0x00u;
		int_pin |= ((int_status & cast_uint32_t(ISPU_INT2_CTRL)) > 0u) ? 0x02u : 0x00u;

		cast_uint32_t(ISPU_INT_STATUS) = int_status;
		cast_uint8_t(ISPU_INT_PIN) = int_pin;
	}
}                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      