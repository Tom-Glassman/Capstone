#ifndef ISPU_LOADER_H
#define ISPU_LOADER_H

#include <stdint.h>

struct IspuOutput {
    int16_t accel_x;
    int16_t accel_y;
    int16_t accel_z;
    int16_t gyro_x;
    int16_t gyro_y;
    int16_t gyro_z;
    uint32_t tick;
};

bool ispu_load();
IspuOutput ispu_read_output();

#endif