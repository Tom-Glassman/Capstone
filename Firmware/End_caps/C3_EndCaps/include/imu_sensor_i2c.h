#ifndef IMU_SENSOR_I2C_H
#define IMU_SENSOR_I2C_H

#include <cstdint>
#include <data_types.h>

// --- IMU Config ---
#define IMU_ADDR 0x6B
#define IMU_SAMPLE_RATE_HZ 208

#define REG_CTRL1_XL   0x10  // Accel control
#define REG_CTRL2_G    0x11  // Gyro control
#define REG_CTRL3_C    0x12  // Control register 3
#define REG_WHO_AM_I   0x0F
#define REG_OUTX_L_G   0x22  // Gyro data start
#define REG_OUTX_L_A   0x28  // Accel data start
#define ISM330IS_ID    0x22  // Expected WHO_AM_I value

// Sensitivity: ±4g range -> 0.122 mg/LSB
#define ACCEL_SENSITIVITY 0.000122f  // g per LSB
#define G_TO_MS2 9.81f

// Sensitivity: ±500 dps range -> 17.50 mdps/LSB
#define GYRO_SENSITIVITY 0.01750f  // dps per LSB
#define DPS_TO_RADS 0.017453f      // pi/180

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

#endif // IMU_SENSOR_I2C_H