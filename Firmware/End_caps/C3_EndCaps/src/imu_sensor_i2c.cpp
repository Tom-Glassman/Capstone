#include "imu_sensor_i2c.h"
#include "config.h"
#include <Wire.h>
#include <math.h>
#include <Arduino.h>


static float initial_pitch = 0.0f;
static bool calibrated = false;

uint8_t i2c_read_reg(uint8_t reg) 
{
    Wire1.beginTransmission(IMU_ADDR);
    Wire1.write(reg);
    Wire1.endTransmission(false);
    Wire1.requestFrom((uint8_t)IMU_ADDR, (uint8_t)1);
    return Wire1.read();
}

void i2c_write_reg(uint8_t reg, uint8_t val) 
{
    Wire1.beginTransmission(IMU_ADDR);
    Wire1.write(reg);
    Wire1.write(val);
    Wire1.endTransmission();
}

void i2c_read_bytes(uint8_t reg, uint8_t *buf, uint8_t len) 
{
    Wire1.beginTransmission(IMU_ADDR);
    Wire1.write(reg);
    Wire1.endTransmission(false);
    Wire1.requestFrom((uint8_t)IMU_ADDR, len);

    for (uint8_t i = 0; i < len; i++) 
    {
        buf[i] = Wire1.read();
    }
}

bool imu_init() 
{
    // CS HIGH for I2C mode — but only if CS is on a DIFFERENT pin
    // than SDA/SCL (pin 1 should be fine)
    pinMode(IMU_PIN_CS, OUTPUT);
    digitalWrite(IMU_PIN_CS, HIGH);
    delay(10);

    // Nothing else should touch GPIO 0 or 4 before this
    if (!Wire1.begin(I2C_SDA_PIN, I2C_SCL_PIN)) {
        Serial.println("Wire.begin() FAILED");
        return false;
    }
    Wire1.setClock(100000);
    delay(50);

    // Quick scan to see what's on the bus
    Serial.println("I2C scan:");
    for (uint8_t addr = 1; addr < 127; addr++) {
        Wire1.beginTransmission(addr);
        if (Wire1.endTransmission() == 0)
            Serial.printf("  Found: 0x%02X\n", addr);
    }

    uint8_t id = i2c_read_reg(REG_WHO_AM_I);
    if (id != ISM330IS_ID) {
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