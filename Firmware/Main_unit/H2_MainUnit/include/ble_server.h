#ifndef BLE_SERVER_H
#define BLE_SERVER_H

#include <cstdint>
#include <functional>
#include <NimBLEDevice.h>

// Callback when the App sends a command
using AppCmdCallback = std::function<void(uint8_t)>;

// Connection callbacks
class AppServerCallbacks : public NimBLEServerCallbacks
{
    void onConnect(NimBLEServer *s) override;
    void onDisconnect(NimBLEServer *s) override;
};

// Command write callback (App -> Main Unit)
class AppCmdCallbacks : public NimBLECharacteristicCallbacks
{
    void onWrite(NimBLECharacteristic *pChar) override;
};

// Public API
bool ble_server_init(AppCmdCallback on_app_command);
bool ble_server_app_connected();
bool ble_server_send_data(const uint8_t *data, uint8_t len);

#endif // BLE_SERVER_H
