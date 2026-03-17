#include <Arduino.h>
#include "config.h"
#include "ble_server.h"
#include "ble_client.h"
#include "ads1299.h"

// // Latest data from each cap
// static uint8_t cap1_data[CAP_PACKET_SIZE];
// static uint8_t cap2_data[CAP_PACKET_SIZE];
// static bool cap1_fresh = false;
// static bool cap2_fresh = false;

// // Called when a Bar Cap sends data via BLE notification
// void on_cap_data(uint8_t cap_id, const uint8_t *data, uint8_t len)
// {
//     if (len > CAP_PACKET_SIZE) len = CAP_PACKET_SIZE;

//     if (cap_id == 1)
//     {
//         memcpy(cap1_data, data, len);
//         cap1_fresh = true;
//     }
//     else if (cap_id == 2)
//     {
//         memcpy(cap2_data, data, len);
//         cap2_fresh = true;
//     }
// }

// // Called when the App sends a command — forward it to both caps
// void on_app_command(uint8_t cmd)
// {
//     Serial.printf("App CMD: 0x%02X -> forwarding to caps\n", cmd);
//     ble_client_send_cmd_cap1(cmd);
//     ble_client_send_cmd_cap2(cmd);
// }

// void setup()
// {
//     Serial.begin(115200);
//     delay(1000);
//     Serial.println("\n=== Main Unit (ESP32-H2) ===");

//     memset(cap1_data, 0, sizeof(cap1_data));
//     memset(cap2_data, 0, sizeof(cap2_data));

//     // BLE server first (calls NimBLEDevice::init)
//     ble_server_init(on_app_command);

//     // BLE client second (scanning for caps)
//     ble_client_init(on_cap_data);

//     Serial.println("Ready. Scanning for Bar Caps...");
// }

// void loop()
// {
//     // Keep cap connections alive
//     ble_client_update();

//     // Forward fresh cap data to the app
//     if (cap1_fresh)
//     {
//         ble_server_send_data(cap1_data, CAP_PACKET_SIZE);
//         cap1_fresh = false;
//     }
//     if (cap2_fresh)
//     {
//         ble_server_send_data(cap2_data, CAP_PACKET_SIZE);
//         cap2_fresh = false;
//     }

//     delay(1);
// }

void setup()
{
    Serial.begin(115200);
    delay(1000);
    Serial.println("\n=== Main Unit (ESP32-H2) ===");
    

    ads1299_init_hardware();

    if (ads1299_begin())
    {
        Serial.println("ADS1299 initialized OK");
    }
    else
    {
        Serial.println("ADS1299 init FAILED");
    }

    Serial.println("ADS1299 ID: 0x" + String(ads1299_read_register(ADS1299_REG_ID), HEX));

}

void loop()
{
    delay(100);
}