#include <Arduino.h>
#include "config.h"
#include "data_types.h"
#include "imu_sensor.h"
#include "command_helper.h"
#include "bluetooth_comm.h"
#include "ispu_loader.h"

// ── Comment out this line for normal operation ──
// #define DATA_COLLECTION_MODE

static bool running = false;
static bool send_once = false;
static uint8_t system_status = STATUS_OK;
static uint32_t exercise_start_ms = 0;

static uint8_t cached_phase = 0;
static uint16_t cached_rep_count = 0;

CapDataPacket build_packet(const ProcessedImu &imu)
{
    uint32_t elapsed = millis() - exercise_start_ms;

    CapDataPacket pkt;
    pkt.packet_type   = PACKET_TYPE_CAP_DATA;
    pkt.time          = elapsed;
    pkt.cap_id        = CAP_ID;
    pkt.bar_tilt      = imu.bar_tilt;
    pkt.vert_accel    = imu.accel_z;
    pkt.horiz_accel   = imu.accel_x;
    pkt.lateral_accel = imu.accel_y;
    pkt.phase         = cached_phase;
    pkt.status        = system_status;

    return pkt;
}

void on_command(uint8_t raw)
{
    ParsedCommand cmd = parse_command(raw);

    if (!cmd.targets_me)
    {
        Serial.printf("Command not for me (device: %d)\n", cmd.device);
        return;
    }

    switch (cmd.cmd)
    {
        case Command::CONN_TEST:
            Serial.println("CMD: Connection Test");
            send_once = true;
            break;

        case Command::PING:
            Serial.println("CMD: Ping - sending single reading");
            send_once = true;
            break;

        case Command::RUN:
            Serial.println("CMD: Run - starting continuous data");
            running = true;
            exercise_start_ms = millis();
            imu_calibrate();
            break;

        case Command::STOP:
            Serial.println("CMD: Stop");
            running = false;
            break;

        default:
            Serial.printf("CMD: Unknown (0x%02X)\n", raw);
            break;
    }
}

void setup()
{
    Serial.begin(115200);
    delay(1000);
    Serial.printf("\n=== Bar Cap %d Starting ===\n", CAP_ID);

    if (!imu_init())
    {
        system_status = STATUS_IMU_ERR;
        Serial.println("ERROR: IMU init failed!");
    }

    imu_calibrate();

    if (!ispu_load()) {
        Serial.println("ISPU load failed");
        return;
    }

    if (!ble_init(on_command))
    {
        Serial.println("ERROR: BLE init failed!");
    }

    // running = true;
    exercise_start_ms = millis();
    Serial.println("Setup complete. Waiting for connection...");
}

void loop()
{
    if (!ble_is_connected())
    {
        delay(100);
        return;
    }

    if (!running && !send_once)
    {
        delay(10);
        return;
    }

#ifdef DATA_COLLECTION_MODE

    // ── Data collection: print every new ISPU tick at ~52 Hz ──
    IspuOutput raw_ispu = ispu_read_output();
    static uint32_t last_tick_seen = 0;
    if (raw_ispu.tick != last_tick_seen)
    {
        last_tick_seen = raw_ispu.tick;
        Serial.printf("tick:%lu ax:%d ay:%d az:%d gx:%d gy:%d gz:%d\n",
            raw_ispu.tick, raw_ispu.accel_x, raw_ispu.accel_y, raw_ispu.accel_z,
            raw_ispu.gyro_x, raw_ispu.gyro_y, raw_ispu.gyro_z);
    }

#else

    // ── Normal operation: throttled ISPU reads + full rate IMU ──

    // Read ISPU phase at ~10 Hz
    static uint32_t last_phase_read = 0;
    if (millis() - last_phase_read > 100)
    {
        IspuPhase ph = ispu_read_phase();
        cached_phase = ph.phase;
        cached_rep_count = ph.rep_count;
        last_phase_read = millis();
    }

    // Check for completed rep at ~10 Hz
    static uint32_t last_meta_check = 0;
    if (millis() - last_meta_check > 100)
    {
        IspuRepMeta meta = ispu_read_rep_meta();
        if (meta.rep_complete)
        {
            RepMetadataPacket rep_pkt;
            rep_pkt.packet_type    = PACKET_TYPE_REP_META;
            rep_pkt.cap_id         = CAP_ID;
            rep_pkt.rep_count      = meta.rep_count;
            rep_pkt.tick_rep_start = meta.tick_rep_start;
            rep_pkt.tick_pause     = meta.tick_pause;
            rep_pkt.tick_ascent    = meta.tick_ascent;
            rep_pkt.tick_rep_end   = meta.tick_rep_end;
            ble_send_data((uint8_t *)&rep_pkt, sizeof(rep_pkt));

            Serial.printf("REP %d complete | start:%lu pause:%lu ascent:%lu end:%lu\n",
                meta.rep_count, meta.tick_rep_start, meta.tick_pause,
                meta.tick_ascent, meta.tick_rep_end);
        }
        last_meta_check = millis();
    }

    // ISPU debug print at ~10 Hz
    static uint32_t last_ispu_dbg = 0;
    if (millis() - last_ispu_dbg > 100)
    {
        IspuOutput raw_ispu = ispu_read_output();

        // Read raw CNN prediction from DOUT_15 (0x10 + 15*2 = 0x2E)
        i2c_write_reg(0x01, 0x80);
        uint8_t raw_pred_buf[2];
        i2c_read_bytes(0x2E, raw_pred_buf, 2);
        uint8_t raw_pred = raw_pred_buf[0];

        // Read algo_01 call counter from DOUT_07 (0x10 + 7*2 = 0x1E)
        uint8_t algo1_buf[2];
        i2c_read_bytes(0x1E, algo1_buf, 2);
        i2c_write_reg(0x01, 0x00);
        uint16_t algo1_calls = (uint16_t)(algo1_buf[0] | (algo1_buf[1] << 8));

        Serial.printf("[ISPU] tick=%lu ay=%d az=%d | algo1=%u pred=%d phase=%d rep=%d\n",
            raw_ispu.tick, raw_ispu.accel_y, raw_ispu.accel_z,
            algo1_calls, raw_pred, cached_phase, cached_rep_count);
        last_ispu_dbg = millis();
    }

    // Read and process IMU at full rate
    ImuData raw;
    if (imu_read(raw))
    {
        ProcessedImu p_data = imu_process(raw);
        p_data.phase = cached_phase;

        CapDataPacket pkt = build_packet(p_data);
        ble_send_data((uint8_t *)&pkt, sizeof(pkt));

        if (running)
        {
            static uint32_t last_log = 0;
            if (millis() - last_log > 1000)
            {
                Serial.printf("tilt=%.3f | ax=%.2f ay=%.2f az=%.2f | phase=%d rep=%d\n",
                    p_data.bar_tilt / 1000.0f,
                    p_data.accel_x / 100.0f,
                    p_data.accel_y / 100.0f,
                    p_data.accel_z / 100.0f,
                    cached_phase, cached_rep_count);
                last_log = millis();
            }
        }
    }

    if (send_once)
    {
        send_once = false;
    }

    if (running)
    {
        delay(5);
    }
    else
    {
        delay(100);
    }

#endif
}