#ifndef BLUETOOTH_COMM_H
#define BLUETOOTH_COMM_H

#include <cstdint>
#include <functional>
#include <NimBLEDevice.h>

// Callback type for when a command is received
using CmdCallback = std::function<void(uint8_t)>;

// Connection callbacks
class ServerCallbacks : public NimBLEServerCallbacks
{
    void onConnect(NimBLEServer *s) override;
    void onDisconnect(NimBLEServer *s) override;
};

// Command write callback
class CmdCharCallbacks : public NimBLECharacteristicCallbacks
{
    void onWrite(NimBLECharacteristic *pChar) override;
};

// Public API
bool ble_init(CmdCallback on_command);
bool ble_is_connected();
bool ble_send_data(const uint8_t *data, uint8_t len);

#endif // BLUETOOTH_COMM_H