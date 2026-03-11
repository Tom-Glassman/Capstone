#ifndef CONFIG_H
#define CONFIG_H

// --- BLE Device Name ---
#define BLE_DEVICE_NAME     "MainUnit"

// --- BLE UUIDs (must match End_caps) ---
#define CAP_SERVICE_UUID    "cf219075-3e0d-4c65-8ff9-09ffaee37b8d"
#define CAP_DATA_CHAR_UUID  "3098bc29-907d-4bdd-87f0-f2860b41432c"
#define CAP_CMD_CHAR_UUID   "d986cd1e-8b2e-46b4-96ec-cef556c190e0"

// --- BLE UUIDs for App-facing service ---
#define APP_SERVICE_UUID    "a1b2c3d4-e5f6-7890-abcd-ef1234567890"
#define APP_DATA_CHAR_UUID  "a1b2c3d4-e5f6-7890-abcd-ef1234567891"
#define APP_CMD_CHAR_UUID   "a1b2c3d4-e5f6-7890-abcd-ef1234567892"

// --- Expected Bar Cap BLE names ---
#define CAP1_BLE_NAME   "BarCap_1"
#define CAP2_BLE_NAME   "BarCap_2"

// --- Cap data packet size (must match End_caps CapDataPacket) ---
#define CAP_PACKET_SIZE 14

#endif // CONFIG_H
