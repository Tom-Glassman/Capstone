#ifndef BLUETOOTH_COMM_H
#define BLUETOOTH_COMM_H

#include <cstdint>
#include <functional>

// Callback type for when a command is received
using CmdCallback = std::function<void(uint8_t)>;

bool ble_init(CmdCallback on_command);
bool ble_is_connected();
bool ble_send_data(const uint8_t *data, uint8_t len);

#endif // BLUETOOTH_COMM_H
