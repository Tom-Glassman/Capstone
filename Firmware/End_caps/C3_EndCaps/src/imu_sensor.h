#ifndef IMU_SENSOR_H
#define IMU_SENSOR_H

#include <Arduino.h>

namespace ISM330IS_Reg 
{
    constexpr uint8_t WHO_AM_I        = 0x0F;

    // Control registers
    constexpr uint8_t FUNC_CFG_ACCESS = 0x01;
    constexpr uint8_t CTRL1_XL        = 0x10;
    constexpr uint8_t CTRL2_G         = 0x11;
    constexpr uint8_t CTRL3_C         = 0x12;
    constexpr uint8_t CTRL4_C         = 0x13;
    constexpr uint8_t CTRL5_C         = 0x14;
    constexpr uint8_t CTRL6_C         = 0x15;
    constexpr uint8_t CTRL7_G         = 0x16;

    // Status
    constexpr uint8_t STATUS_REG      = 0x1E;

    // Gyroscope output (pitch = X, roll = Y, yaw = Z)
    constexpr uint8_t OUTX_L_G        = 0x22;
    constexpr uint8_t OUTX_H_G        = 0x23;
    constexpr uint8_t OUTY_L_G        = 0x24;
    constexpr uint8_t OUTY_H_G        = 0x25;
    constexpr uint8_t OUTZ_L_G        = 0x26;
    constexpr uint8_t OUTZ_H_G        = 0x27;

    // Accelerometer output
    constexpr uint8_t OUTX_L_A        = 0x28;
    constexpr uint8_t OUTX_H_A        = 0x29;
    constexpr uint8_t OUTY_L_A        = 0x2A;
    constexpr uint8_t OUTY_H_A        = 0x2B;
    constexpr uint8_t OUTZ_L_A        = 0x2C;
    constexpr uint8_t OUTZ_H_A        = 0x2D;
}

// I2C addresses (7-bit, for Wire library)
namespace ISM330IS_Addr
{
    constexpr uint8_t SA0_LOW  = 0x6A;  // SDO/SA0 pin connected to GND
    constexpr uint8_t SA0_HIGH = 0x6B;  // SDO/SA0 pin connected to VDD
}

constexpr uint8_t DEVICE_ID = 0x22;

// CTRL3_C bit masks
namespace CTRL3_C_Bits
{
    constexpr uint8_t BDU       = 0x40;  // Block data update
    constexpr uint8_t IF_INC    = 0x04;  // Auto-increment address
    constexpr uint8_t SW_RESET  = 0x01;  // Software reset
}

// STATUS_REG bit masks
namespace STATUS_Bits
{
    constexpr uint8_t XLDA = 0x01;  // Accel data available
    constexpr uint8_t GDA  = 0x02;  // Gyro data available
    constexpr uint8_t TDA  = 0x04;  // Temp data available
}

enum class AccelFullScale : uint8_t 
{
    FS_2G  = 0x00,
    FS_4G  = 0x08,
    FS_8G  = 0x0C,
    FS_16G = 0x04
};

enum class GyroFullScale : uint8_t 
{
    FS_125DPS  = 0x02,  // Fixed: was 0x01
    FS_250DPS  = 0x00,
    FS_500DPS  = 0x04,
    FS_1000DPS = 0x08,
    FS_2000DPS = 0x0C
};

enum class OutputDataRate : uint8_t 
{
    ODR_OFF     = 0x00,
    ODR_12_5Hz  = 0x01,
    ODR_26Hz    = 0x02,
    ODR_52Hz    = 0x03,
    ODR_104Hz   = 0x04,
    ODR_208Hz   = 0x05,
    ODR_416Hz   = 0x06,
    ODR_833Hz   = 0x07,
    ODR_1_66kHz = 0x08,
    ODR_3_33kHz = 0x09,
    ODR_6_66kHz = 0x0A
};

struct IMURawData 
{
    int16_t gyro_x;
    int16_t gyro_y;
    int16_t gyro_z;
    int16_t accel_x;
    int16_t accel_y;
    int16_t accel_z;
};

struct IMUCalibration
{
    int16_t gyro_offset_x  = 0;
    int16_t gyro_offset_y  = 0;
    int16_t gyro_offset_z  = 0;
    int16_t accel_offset_x = 0;
    int16_t accel_offset_y = 0;
    int16_t accel_offset_z = 0;
    float baseline_tilt    = 0.0f;
};

class IMUSensor 
{
    public:
        // Constructor: optionally specify I2C address (default: SA0 low)
        explicit IMUSensor(uint8_t i2c_addr = ISM330IS_Addr::SA0_LOW);
        ~IMUSensor();

        // Initialization
        bool init();
        void configure(AccelFullScale accel_fs, GyroFullScale gyro_fs, OutputDataRate odr);
        bool verifyConnection();

        // Calibration
        bool calibrate(uint16_t num_samples = 100);
        void resetCalibration();

        // Data reading
        bool readRaw(IMURawData& data);
        bool isDataReady();

        // Processed outputs (scaled int16_t for protocol)
        int16_t getTilt();
        int16_t getVerticalAccel();
        int16_t getHorizontalAccel();

        // Scale factors for conversion
        static constexpr int16_t TILT_SCALE  = 1000;  // radians * 1000
        static constexpr int16_t ACCEL_SCALE = 100;   // m/s² * 100

        // Status
        bool isInitialized() const { return m_initialized; }

    private:
        // I2C communication
        uint8_t readRegister(uint8_t reg);
        void writeRegister(uint8_t reg, uint8_t value);
        void readRegisters(uint8_t start_reg, uint8_t* buffer, uint8_t count);

        // Conversion helpers
        float rawAccelToMS2(int16_t raw);
        float rawGyroToRadS(int16_t raw);
        float calculateTilt(int16_t ax, int16_t ay, int16_t az);
        void updateSensitivity();

        AccelFullScale m_accel_fs  = AccelFullScale::FS_4G;
        GyroFullScale m_gyro_fs    = GyroFullScale::FS_500DPS;
        OutputDataRate m_odr       = OutputDataRate::ODR_104Hz;

        float m_accel_sensitivity  = 0.122f;   // mg/LSB for ±4g
        float m_gyro_sensitivity   = 17.5f;    // mdps/LSB for ±500dps

        IMURawData m_last_reading  = {};
        IMUCalibration m_calibration;

        bool m_initialized = false;
};

#endif // IMU_SENSOR_H