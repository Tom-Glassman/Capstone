#ifndef BLE_SERVER_H
#define BLE_SERVER_H

#include <cstdint>
#include <functional>

// Callback when the App sends a command
using AppCmdCallback = std::function<void(uint8_t)>;

// Initialize BLE device and App-facing server (peripheral role)
// Must be called BEFORE ble_client_init()
bool ble_server_init(AppCmdCallback on_app_command);

// Check if the App is connected
bool ble_server_app_connected();

// Send aggregate data packet to the App
bool ble_server_send_data(const uint8_t *data, uint8_t len);

#endif // BLE_SERVER_H
