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
    NimBLEAdvertisedDevice *advDevice = nullptr;
    uint8_t cap_id;
    const char *target_name;
};

// Callback classes need access to external state, declared here and defined in .cpp
class Cap1ClientCallbacks : public NimBLEClientCallbacks
{
    void onConnect(NimBLEClient *pClient) override;
    void onDisconnect(NimBLEClient *pClient) override;
};

class Cap2ClientCallbacks : public NimBLEClientCallbacks
{
    void onConnect(NimBLEClient *pClient) override;
    void onDisconnect(NimBLEClient *pClient) override;
};

class ScanCallbacks : public NimBLEScanCallbacks
{
    void onResult(NimBLEAdvertisedDevice *advertisedDevice) override;
    void onScanEnd(NimBLEScanResults results) override;
};

// Public API
bool ble_client_init(CapDataCallback on_cap_data);
bool ble_client_cap1_connected();
bool ble_client_cap2_connected();
bool ble_client_send_cmd_cap1(uint8_t cmd);
bool ble_client_send_cmd_cap2(uint8_t cmd);
void ble_client_update();

#endif
