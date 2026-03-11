#ifndef BLE_CLIENT_H
#define BLE_CLIENT_H

#include <cstdint>
#include <functional>

// Callback when data is received from a Bar Cap
// Parameters: cap_id (1 or 2), data pointer, data length
using CapDataCallback = std::function<void(uint8_t cap_id, const uint8_t *data, uint8_t len)>;

// Initialize the BLE client (central role) and begin scanning
bool ble_client_init(CapDataCallback on_cap_data);

// Connection status
bool ble_client_cap1_connected();
bool ble_client_cap2_connected();

// Send a command byte to a specific cap (or both)
bool ble_client_send_cmd_cap1(uint8_t cmd);
bool ble_client_send_cmd_cap2(uint8_t cmd);

// Call periodically to maintain connections (reconnect if dropped)
void ble_client_update();

#endif // BLE_CLIENT_H
