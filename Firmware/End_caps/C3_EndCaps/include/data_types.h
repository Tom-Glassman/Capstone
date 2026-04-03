#ifndef DATA_TYPES_H
#define DATA_TYPES_H

#include <cstdint>

#define PACKET_TYPE_CAP_DATA  0x01
#define PACKET_TYPE_REP_META  0x02

// --- Bar Cap Data Packet ---
// Sent from Bar Cap to Main Unit via BLE
// Total: 16 bytes
struct __attribute__((packed)) CapDataPacket
{
    uint8_t  packet_type;    // PACKET_TYPE_CAP_DATA (0x01)
    uint32_t time;           // ms since exercise start
    uint8_t  cap_id;         // 1 or 2
    int16_t  bar_tilt;       // tilt from starting position (radians * 1000)
    int16_t  vert_accel;     // vertical acceleration (m/s^2 * 100)
    int16_t  horiz_accel;    // horizontal acceleration (m/s^2 * 100)
    int16_t  lateral_accel;  // lateral acceleration (m/s^2 * 100)
    uint8_t  phase;          // exercise phase, 0=idle 1=descent 2=pause 3=ascent
    uint8_t  status;         // system status code
};


struct __attribute__((packed)) RepMetadataPacket
{
    uint8_t  packet_type;      // PACKET_TYPE_REP_META (0x02)
    uint8_t  cap_id;
    uint16_t rep_count;
    uint32_t tick_rep_start;
    uint32_t tick_pause;
    uint32_t tick_ascent;
    uint32_t tick_rep_end;
};

// --- Body System Data Packet ---
// Sent from Body System to Main Unit (UART)
// Total: 7 bytes (may grow with more EMG sensors)
struct __attribute__((packed)) BodyDataPacket
{
    uint32_t time;           // ms since exercise start
    uint16_t emg_data;       // raw EMG sensor data
    uint8_t  status;         // system status code
};

// --- Main Unit Aggregate Packet ---
// Sent from Main Unit to App via BLE
struct __attribute__((packed)) MainUnitPacket
{
    uint32_t time;           // ms since exercise start
    uint8_t  cap1_data[14];  // raw bytes from cap 1
    uint8_t  cap2_data[14];  // raw bytes from cap 2
    uint8_t  body_data[7];   // raw bytes from body system
    uint8_t  status;         // main unit status code
};

// --- Status Codes ---
#define STATUS_OK           0x00
#define STATUS_DC_C1        0x01  // Cap 1 Disconnected
#define STATUS_DC_C2        0x02  // Cap 2 Disconnected
#define STATUS_DC_BODYSYS   0x03  // Body System Disconnected
#define STATUS_NR_C1        0x04  // No response from Cap 1
#define STATUS_NR_C2        0x05  // No response from Cap 2
#define STATUS_NR_BODYSYS   0x06  // No response from Body System
#define STATUS_IMU_ERR      0x10  // IMU sensor error

// --- Command Byte Structure ---
// Bit layout: [7] unused | [6:4] device | [3:0] command
//
// Device codes:
//   000 = (unused)
//   001 = Both Bar Caps
//   010 = Bar Cap 1
//   011 = Bar Cap 2
//   100 = Body Unit
//   101 = Main Unit
//   110 = (unused)
//   111 = Whole System
//
// Command codes:
//   0000 = Connection Test
//   0011 = Ping (request data)
//   1010 = Run (start exercise tracking)
//   1011 = Stop (stop exercise tracking)

#define CMD_MASK        0x0F
#define DEVICE_MASK     0x70
#define DEVICE_SHIFT    4

#define DEV_BOTH_CAPS   0x01
#define DEV_CAP1        0x02
#define DEV_CAP2        0x03
#define DEV_BODY        0x04
#define DEV_MAIN        0x05
#define DEV_WHOLE_SYS   0x07

#define CMD_CONN_TEST   0x00
#define CMD_PING        0x03
#define CMD_RUN         0x0A
#define CMD_STOP        0x0B

// Helper to build a command byte
#define MAKE_CMD(device, command) (((device) << DEVICE_SHIFT) | (command))

#endif // DATA_TYPES_H
