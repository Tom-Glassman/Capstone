#ifndef CONFIG_H
#define CONFIG_H

#include <cstdint>
#include "data_types.h"

// --- Device Identity ---
// Change to 2 for Bar Cap 2
#define CAP_ID 1

// --- SPI Pins (for ISM330IS) ---
#define IMU_PIN_MOSI   0   // SPI MOSI -> IO0
#define IMU_PIN_CS     1   // SPI CS   -> IO1
#define IMU_PIN_MISO   2   // SPI MISO -> IO2
#define IMU_PIN_SCLK   4   // SPI SCK  -> IO4
// RESET tied to ESP EN — both reset together

// --- IMU Interrupt Pins ---
#define IMU_PIN_INT1   10  // INT1 -> IO10
#define IMU_PIN_INT2   11  // INT2 -> IO11

// --- IMU Config ---
#define IMU_SAMPLE_RATE_HZ 208

// --- BLE Config ---
#define BLE_DEVICE_NAME "BarCap" // Will append CAP_ID
#define DATA_SERVICE_UUID "cf219075-3e0d-4c65-8ff9-09ffaee37b8d"
#define DATA_CHAR_UUID    "3098bc29-907d-4bdd-87f0-f2860b41432c"
#define CMD_CHAR_UUID     "d986cd1e-8b2e-46b4-96ec-cef556c190e0"

// --- Data Packet Size ---
// time(4) + cap_id(1) + tilt(2) + vert_accel(2) + horiz_accel(2) + lateral_accel(2) + status(1) = 14
#define DATA_PACKET_SIZE sizeof(CapDataPacket)

#endif // CONFIG_H
