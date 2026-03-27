#ifndef CONFIG_H
#define CONFIG_H

// BLE Device Name 
#define BLE_DEVICE_NAME     "MainUnit"

// BLE CAP 1 UUID (must match End_caps) 
#define CAP_SERVICE_UUID    "cf219075-3e0d-4c65-8ff9-09ffaee37b8d"
#define CAP_DATA_CHAR_UUID  "3098bc29-907d-4bdd-87f0-f2860b41432c"
#define CAP_CMD_CHAR_UUID   "d986cd1e-8b2e-46b4-96ec-cef556c190e0"

// BLE UUIDs for App-facing service 
#define APP_SERVICE_UUID    "8699a061-6d1e-4dc8-aca8-abd550ae0863"
#define APP_DATA_CHAR_UUID  "4f86a907-7045-49e0-829d-c32a1cd7d3f0"
#define APP_CMD_CHAR_UUID   "0d0d5f0d-33db-44c3-8f69-cd67e62f05ed"

// Expected Bar Cap BLE names 
#define CAP1_BLE_NAME   "BarCap_1"
#define CAP2_BLE_NAME   "BarCap_2"

// Cap data packet size 
#define CAP_PACKET_SIZE 14

// ADS1299 SPI Pins
#define ADS_PIN_MOSI   0    // DIN
#define ADS_PIN_MISO   2    // DOUT
#define ADS_PIN_SCLK   4    // SCLK
#define ADS_PIN_CS     1    // CS
#define ADS_PIN_DRDY   26   // DRDY

#endif // CONFIG_H
