#ifndef IMU_SENSOR_H
#define IMU_SENSOR_H

#include <cstdint>

// Raw readings from IMU
struct ImuData 
{
    int16_t accel_x;  // raw accel
    int16_t accel_y;
    int16_t accel_z;
    int16_t gyro_x;   // raw gyro
    int16_t gyro_y;
    int16_t gyro_z;
};

// Processed values for the data packet
struct ProcessedImu 
{
    int16_t bar_tilt;    // tilt from starting position (radians * 1000)
    int16_t accel_x;     // m/s^2 * 100
    int16_t accel_y;     // m/s^2 * 100
    int16_t accel_z;     // m/s^2 * 100
    int16_t gyro_x;      // rad/s * 1000
    int16_t gyro_y;      // rad/s * 1000
    int16_t gyro_z;      // rad/s * 1000
};

bool imu_init();
bool imu_read(ImuData &data);
ProcessedImu imu_process(const ImuData &data);
void imu_calibrate();  // capture initial orientation

void i2c_write_reg(uint8_t reg, uint8_t val);
uint8_t i2c_read_reg(uint8_t reg);
void i2c_read_bytes(uint8_t reg, uint8_t *buf, uint8_t len);

#endif // IMU_SENSOR_H