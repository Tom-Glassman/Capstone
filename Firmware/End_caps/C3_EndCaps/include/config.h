#ifndef CONFIG_H
#define CONFIG_H

#include <cstdint>
#include "data_types.h"

// --- Device Identity ---
// Change to 2 for Bar Cap 2
#define CAP_ID 1

// --- I2C Pins (for ISM330IS) ---
#define I2C_SDA_PIN 21  // IO1
#define I2C_SCL_PIN 22  // IO8
#define I2C_FREQ 400000

// --- IMU Config ---
#define IMU_ADDR 0x6B
#define IMU_SAMPLE_RATE_HZ 208

// --- BLE Config ---
#define BLE_DEVICE_NAME "BarCap" // Will append CAP_ID
#define DATA_SERVICE_UUID "cf219075-3e0d-4c65-8ff9-09ffaee37b8d"
#define DATA_CHAR_UUID    "3098bc29-907d-4bdd-87f0-f2860b41432c"
#define CMD_CHAR_UUID     "d986cd1e-8b2e-46b4-96ec-cef556c190e0"

// --- Data Packet Size ---
// packet_type(1) + time(4) + cap_id(1) + tilt(2) + vert_accel(2) + horiz_accel(2) + lateral_accel(2) + phase(1) + status(1) = 16
#define DATA_PACKET_SIZE sizeof(CapDataPacket)

#endif // CONFIG_H
