#ifndef ISPU_LOADER_H
#define ISPU_LOADER_H

#include <stdint.h>

// Sensor data + tick from ISPU (DOUT_00–06)
struct IspuOutput {
    int16_t accel_x;
    int16_t accel_y;
    int16_t accel_z;
    int16_t gyro_x;
    int16_t gyro_y;
    int16_t gyro_z;
    uint32_t tick;
};

// CNN phase detection output (DOUT_08–09)
struct IspuPhase {
    uint8_t  phase;       // 0=idle, 1=descent, 2=pause, 3=ascent
    uint16_t rep_count;
};

// Rep metadata timestamps (DOUT_10–14), valid when rep_complete == true
struct IspuRepMeta {
    bool     rep_complete;
    uint16_t rep_count;
    uint32_t tick_rep_start;
    uint32_t tick_pause;
    uint32_t tick_ascent;
    uint32_t tick_rep_end;
};

bool ispu_load();
IspuOutput   ispu_read_output();
IspuPhase    ispu_read_phase();
IspuRepMeta  ispu_read_rep_meta();   // also clears the rep_complete flag
void         ispu_clear_rep_flag();

#endif