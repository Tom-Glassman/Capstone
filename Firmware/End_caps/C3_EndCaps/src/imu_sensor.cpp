#include "imu_sensor.h"
#include "config.h"
#include <SPI.h>
#include <math.h>
#include <Arduino.h>

static float initial_pitch = 0.0f;
static bool calibrated = false;

static uint8_t spi_transfer_byte(uint8_t tx)
{
    return SPI.transfer(tx);
}

static uint8_t read_register(uint8_t addr)
{
    digitalWrite(IMU_PIN_CS, LOW);
    SPI.transfer(addr | 0x80);  // Set bit 7 for read


    delayMicroseconds(4);

    uint8_t val = SPI.transfer(0x00);
    digitalWrite(IMU_PIN_CS, HIGH);

    return val;
}

static void write_register(uint8_t addr, uint8_t value)
{
    digitalWrite(IMU_PIN_CS, LOW);
    spi_transfer_byte(addr & 0x7F);  // Clear bit 7 for write

    delayMicroseconds(4);

    spi_transfer_byte(value);
    digitalWrite(IMU_PIN_CS, HIGH);
}

static void spi_read_bytes(uint8_t reg, uint8_t *buf, uint8_t len)
{
    digitalWrite(IMU_PIN_CS, LOW);
    SPI.transfer(reg | 0x80);  // Read, auto-increment is default on ISM330IS
    for (uint8_t i = 0; i < len; i++)
    {
        buf[i] = SPI.transfer(0x00);
    }
    digitalWrite(IMU_PIN_CS, HIGH);
}

bool imu_init()
{
    Serial.println("Initializing IMU...");
    // delay(1000);

    pinMode(IMU_PIN_CS, OUTPUT);
    



    Serial.println("IMU Pin Mode...");
    // delay(1000);

    Serial.println("IMU Digital Write High...");
    // delay(1000);
    digitalWrite(IMU_PIN_CS, HIGH);

    // INT pins as inputs (optional — for future use)
    Serial.println("IMU Int Pins...");
    // delay(1000);

    pinMode(IMU_PIN_INT1, INPUT);
    pinMode(IMU_PIN_INT2, INPUT);

    // digitalWrite(IMU_PIN_INT1, LOW);
    // digitalWrite(IMU_PIN_INT2, LOW);

        Serial.println(" IMU SPI Begin...");
    // delay(1000);

    SPI.begin(IMU_PIN_SCLK, IMU_PIN_MISO, IMU_PIN_MOSI);

        Serial.println("IMU Begin Transaction...");
    // delay(1000);

    SPI.beginTransaction(SPISettings(2000000, MSBFIRST, SPI_MODE3));
    // ISM330IS supports SPI mode 0 and 3, up to 10 MHz

    // // --- Flush IMU SPI state ---
    // // Strapping pins (IO0/IO1/IO2) get toggled during ESP32-H2 boot,
    // // which corrupts the ISM330IS SPI state machine. Fix: drive CS high,
    // // clock out dummy bytes to flush any partial transaction, then
    // // do a clean CS toggle to resync.
    // digitalWrite(IMU_PIN_CS, HIGH);
    // delay(1);
    // // Clock 16 dummy bytes with CS high to clear any stuck state
    // for (int i = 0; i < 16; i++)
    //     SPI.transfer(0xFF);
    // delay(1);
    // // Do a dummy read to resync the protocol
    // digitalWrite(IMU_PIN_CS, LOW);
    // SPI.transfer(0xFF);
    // SPI.transfer(0xFF);
    // digitalWrite(IMU_PIN_CS, HIGH);
    // delay(10);

    // Check WHO_AM_I (try a few times in case first read is stale)
    uint8_t id = 0;
    for (int attempt = 0; attempt < 5; attempt++)
    {
        id = read_register(REG_WHO_AM_I);
        Serial.printf("WHO_AM_I attempt %d: 0x%02X\n", attempt + 1, id);
        if (id == ISM330IS_ID) break;
        delay(10);
    }

    if (id != ISM330IS_ID)
    {
        Serial.printf("IMU WHO_AM_I mismatch: got 0x%02X, expected 0x%02X\n", id, ISM330IS_ID);
        return false;
    }

    // Software reset
            Serial.println("IMU Software Reset...");
    // delay(1000);

    write_register(REG_CTRL3_C, 0x01);
    delay(10);

    // After reset, SPI mode bit (SIM) in CTRL3_C defaults to 0 = 4-wire SPI (correct for us)
    // IF_INC bit (auto-increment) also defaults to 1 (correct for burst reads)

    // Accel: 208 Hz, ±4g
    // CTRL1_XL = 0x58 -> ODR=208Hz(0101), FS=±4g(10), LPF2_XL_EN=0
            Serial.println("IMU Accel Config...");
    // delay(1000);

    write_register(REG_CTRL1_XL, 0x58);

    // Gyro: 208 Hz, ±500 dps
    // CTRL2_G = 0x54 -> ODR=208Hz(0101), FS=500dps(01)

            Serial.println("IMU GYRO Config...");
    // delay(1000);

    write_register(REG_CTRL2_G, 0x54);

    delay(50);  // Let sensor stabilize

    Serial.println("IMU initialized OK (SPI)");
    return true;
}

bool imu_read(ImuData &data)
{
    uint8_t buf[12];
    spi_read_bytes(REG_OUTX_L_G, buf, 12);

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
