#ifndef CONFIG_H
#define CONFIG_H

#include <cstdint>

// --- Device Identity ---
// Change to 2 for Bar Cap 2
#define CAP_ID 1

// --- I2C Pins (for ISM330IS) --- (Values to be filled later)
#define I2C_SDA_PIN 21  // IO1
#define I2C_SCL_PIN 22  // IO8
#define I2C_FREQ 400000

// --- IMU Config --- (Values to be filled later)
#define IMU_ADDR 0x6B
#define IMU_SAMPLE_RATE_HZ 208

// --- BLE Config ---
#define BLE_DEVICE_NAME "BarCap" // Will append CAP_ID
#define DATA_SERVICE_UUID "cf219075-3e0d-4c65-8ff9-09ffaee37b8d"
#define DATA_CHAR_UUID    "3098bc29-907d-4bdd-87f0-f2860b41432c"
#define CMD_CHAR_UUID     "d986cd1e-8b2e-46b4-96ec-cef556c190e0"

// --- Command Bit Fields ---
// Command byte: [7] unused | [6:4] device | [3:0] command
#define CMD_MASK        0x0F
#define DEVICE_MASK     0x70
#define DEVICE_SHIFT    4

// Device codes
#define DEV_BOTH_CAPS   0x01
#define DEV_CAP1        0x02
#define DEV_CAP2        0x03
#define DEV_BODY        0x04
#define DEV_MAIN        0x05
#define DEV_WHOLE_SYS   0x07

// Command codes (incomplete)
#define CMD_CONN_TEST   0x00
#define CMD_PING        0x03
#define CMD_RUN         0x0A
#define CMD_STOP        0x0B

// --- Status Codes --- (incomplete)
#define STATUS_OK       0x00
#define STATUS_IMU_ERR  0x10

// --- Data Packet Size ---
// time(4) + cap_id(1) + tilt(2) + vert_accel(2) + horiz_accel(2) + status(1) = 12
#define DATA_PACKET_SIZE 12

#endif // CONFIG_H