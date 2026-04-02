#ifndef TEST_TERMINAL_H
#define TEST_TERMINAL_H

#include <Arduino.h>
#include "data_types.h"

// Initialize terminal testing mode (call instead of production setup)
// Requires BLE server/client to already be initialized
void terminal_init();

// Call from loop() to process serial commands and run terminal logic
void terminal_update(bool ads_ok);

// Print helpers (also used by production code for debug)
void print_main_unit_packet(const MainUnitPacket &pkt);
void print_cap_packet(uint8_t cap_id, const uint8_t *data, uint8_t len);

// Terminal-mode callbacks (pass to ble_server_init / ble_client_init)
void terminal_on_cap_data(uint8_t cap_id, const uint8_t *data, uint8_t len);
void terminal_on_app_command(uint8_t cmd);

#endif // TEST_TERMINAL_H
