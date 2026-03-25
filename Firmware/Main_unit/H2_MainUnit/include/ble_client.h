#ifndef BLE_CLIENT_H
#define BLE_CLIENT_H

#include <cstdint>
#include <functional>
#include <NimBLEDevice.h>
#include "config.h"

using CapDataCallback = std::function<void(uint8_t cap_id, const uint8_t *data, uint8_t len)>;

// Per-cap connection state
struct CapConnection
{
    NimBLEClient *client = nullptr;
    NimBLERemoteCharacteristic *dataChar = nullptr;
    NimBLERemoteCharacteristic *cmdChar = nullptr;
    bool connected = false;
    bool found = false;
    NimBLEAddress address;        // Store address (survives scan end)
    uint8_t cap_id;
    const char *target_name;
};

// Callback classes (NimBLE v2.x signatures)
class Cap1ClientCallbacks : public NimBLEClientCallbacks
{
    void onConnect(NimBLEClient *pClient) override;
    void onDisconnect(NimBLEClient *pClient, int reason) override;
};

// class Cap2ClientCallbacks : public NimBLEClientCallbacks
// {
//     void onConnect(NimBLEClient *pClient) override;
//     void onDisconnect(NimBLEClient *pClient, int reason) override;
// };

class ScanCallbacks : public NimBLEScanCallbacks
{
    void onResult(const NimBLEAdvertisedDevice *advertisedDevice) override;
    void onScanEnd(const NimBLEScanResults &results, int reason) override;
};

// Public API
bool ble_client_init(CapDataCallback on_cap_data);
bool ble_client_cap1_connected();
bool ble_client_cap2_connected();
bool ble_client_send_cmd_cap1(uint8_t cmd);
bool ble_client_send_cmd_cap2(uint8_t cmd);
void ble_client_update();

#endif
