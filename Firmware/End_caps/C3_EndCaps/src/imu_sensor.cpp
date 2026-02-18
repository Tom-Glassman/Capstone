#include "imu_sensor.h"
#include "config.h"
#include <Wire.h>
#include <math.h>
#include <Arduino.h>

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

static float initial_pitch = 0.0f;
static bool calibrated = false;

static uint8_t i2c_read_reg(uint8_t reg) 
{
    Wire.beginTransmission(IMU_ADDR);
    Wire.write(reg);
    Wire.endTransmission(false);
    Wire.requestFrom((uint8_t)IMU_ADDR, (uint8_t)1);
    return Wire.read();
}

static void i2c_write_reg(uint8_t reg, uint8_t val) 
{
    Wire.beginTransmission(IMU_ADDR);
    Wire.write(reg);
    Wire.write(val);
    Wire.endTransmission();
}

static void i2c_read_bytes(uint8_t reg, uint8_t *buf, uint8_t len) 
{
    Wire.beginTransmission(IMU_ADDR);
    Wire.write(reg);
    Wire.endTransmission(false);
    Wire.requestFrom((uint8_t)IMU_ADDR, len);

    for (uint8_t i = 0; i < len; i++) 
    {
        buf[i] = Wire.read();
    }
}

bool imu_init() 
{
    Wire.begin(I2C_SDA_PIN, I2C_SCL_PIN, I2C_FREQ);

    // Check WHO_AM_I
    uint8_t id = i2c_read_reg(REG_WHO_AM_I);
    if (id != ISM330IS_ID) 
    {
        Serial.printf("IMU WHO_AM_I mismatch: got 0x%02X, expected 0x%02X\n", id, ISM330IS_ID);
        return false;
    }

    // Software reset
    i2c_write_reg(REG_CTRL3_C, 0x01);
    delay(10);

    // Accel: 208 Hz, ±4g
    // CTRL1_XL = 0x58 -> ODR=208Hz(0101), FS=±4g(10), LPF2_XL_EN=0
    i2c_write_reg(REG_CTRL1_XL, 0x58);

    // Gyro: 208 Hz, ±500 dps
    // CTRL2_G = 0x54 -> ODR=208Hz(0101), FS=500dps(01)
    i2c_write_reg(REG_CTRL2_G, 0x54);

    delay(50);  // Let sensor stabilize

    Serial.println("IMU initialized OK");
    return true;
}

bool imu_read(ImuData &data) 
{
    uint8_t buf[12];
    i2c_read_bytes(REG_OUTX_L_G, buf, 12);

    // Gyro
    data.gyro_x = (int16_t)(buf[1] << 8 | buf[0]);
    data.gyro_y = (int16_t)(buf[3] << 8 | buf[2]);
    data.gyro_z = (int16_t)(buf[5] << 8 | buf[4]);

    // Accel
    data.accel_x = (int16_t)(buf[7] << 8 | buf[6]);
    data.accel_y = (int16_t)(buf[9] << 8 | buf[8]);
    data.accel_z = (int16_t)(buf[11] << 8 | buf[10]);

    return true;
}

void imu_calibrate() 
{
    ImuData data;
    if (!imu_read(data)) return;

    float ax = data.accel_x * ACCEL_SENSITIVITY * G_TO_MS2;
    float az = data.accel_z * ACCEL_SENSITIVITY * G_TO_MS2;

    initial_pitch = atan2f(ax, az);
    calibrated = true;
    Serial.printf("IMU calibrated. Initial pitch: %.3f rad\n", initial_pitch);
}

ProcessedImu imu_process(const ImuData &data) 
{
    ProcessedImu out;

    float ax = data.accel_x * ACCEL_SENSITIVITY * G_TO_MS2;
    float ay = data.accel_y * ACCEL_SENSITIVITY * G_TO_MS2;
    float az = data.accel_z * ACCEL_SENSITIVITY * G_TO_MS2;

    float gx = data.gyro_x * GYRO_SENSITIVITY * DPS_TO_RADS;
    float gy = data.gyro_y * GYRO_SENSITIVITY * DPS_TO_RADS;
    float gz = data.gyro_z * GYRO_SENSITIVITY * DPS_TO_RADS;

    // Tilt: pitch angle relative to initial calibration
    float pitch = atan2f(ax, az);
    float tilt = calibrated ? (pitch - initial_pitch) : pitch;
    out.bar_tilt = (int16_t)(tilt * 1000);  // radians * 1000

    // Accelerations in m/s^2 * 100
    out.accel_x = (int16_t)(ax * 100);
    out.accel_y = (int16_t)(ay * 100);
    out.accel_z = (int16_t)(az * 100);

    // Angular velocities in rad/s * 1000
    out.gyro_x = (int16_t)(gx * 1000);
    out.gyro_y = (int16_t)(gy * 1000);
    out.gyro_z = (int16_t)(gz * 1000);

    return out;
}