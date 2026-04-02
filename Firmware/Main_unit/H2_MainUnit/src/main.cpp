// Uncomment for testing within the terminal
// #define TERMINAL_MODE

#include <Arduino.h>
#include "config.h"
#include "data_types.h"
#include "ble_server.h"
#include "ble_client.h"
#include "ads1299.h"

#ifdef TERMINAL_MODE
#include "test_terminal.h"
#endif

// --- State ---
static bool ads_ok = false;

static bool synced_running = false;
static uint32_t synced_start_ms = 0;
static bool send_once = false;  // single-shot for PING / CONN_TEST

// Latest cap data (updated asynchronously by BLE notifications)
static CapDataPacket latest_cap1 = {};
static CapDataPacket latest_cap2 = {};
static bool cap1_fresh = false;
static bool cap2_fresh = false;

// Latest EMG data
static BodyDataPacket latest_body = {};
static bool body_fresh = false;

// Send a command byte to the appropriate cap device(s)
static void send_to_caps(uint8_t cmd_byte)
{
    uint8_t device = (cmd_byte & DEVICE_MASK) >> DEVICE_SHIFT;

    switch (device)
    {
        case DEV_CAP1:
            if (ble_client_cap1_connected())
                ble_client_send_cmd_cap1(cmd_byte);
            break;

        case DEV_CAP2:
            if (ble_client_cap2_connected())
                ble_client_send_cmd_cap2(cmd_byte);
            break;

        case DEV_BOTH_CAPS:
        case DEV_WHOLE_SYS:
            if (ble_client_cap1_connected())
                ble_client_send_cmd_cap1(cmd_byte);
            if (ble_client_cap2_connected())
                ble_client_send_cmd_cap2(cmd_byte);
            break;

        default:
            break;
    }
}

// Start a synced data collection run
static void start_synced_run()
{
    // Clear data buffers
    memset(&latest_cap1, 0, sizeof(latest_cap1));
    memset(&latest_cap2, 0, sizeof(latest_cap2));
    memset(&latest_body, 0, sizeof(latest_body));
    cap1_fresh = false;
    cap2_fresh = false;
    body_fresh = false;

    // Send RUN to both caps
    uint8_t run_cmd = MAKE_CMD(DEV_BOTH_CAPS, CMD_RUN);
    if (ble_client_cap1_connected()) ble_client_send_cmd_cap1(run_cmd);
    if (ble_client_cap2_connected()) ble_client_send_cmd_cap2(run_cmd);

    synced_start_ms = millis();
    synced_running = true;

    bool c1 = ble_client_cap1_connected();
    bool c2 = ble_client_cap2_connected();
    Serial.printf("Synced run started (cap1=%s, cap2=%s, emg=%s)\n",
                  c1 ? "ON" : "off", c2 ? "ON" : "off", ads_ok ? "ON" : "off");
}

void print_cap_to_serial(uint8_t cap_id, const CapDataPacket &pkt)
{
    Serial.printf("Cap %d | Time: %lu ms | Tilt: %.2f deg | Vert Accel: %.2f m/s^2 | Horiz Accel: %.2f m/s^2 | Lat Accel: %.2f m/s^2 | Status: 0x%02X\n",
                  cap_id, pkt.time,
                  pkt.bar_tilt / 1000.0 * (180.0 / M_PI),
                  pkt.vert_accel / 100.0,
                  pkt.horiz_accel / 100.0,
                  pkt.lateral_accel / 100.0,
                  pkt.status);
}

// Stop a synced data collection run
static void stop_synced_run()
{
    synced_running = false;

    // Send STOP to both caps
    uint8_t stop_cmd = MAKE_CMD(DEV_BOTH_CAPS, CMD_STOP);
    if (ble_client_cap1_connected()) ble_client_send_cmd_cap1(stop_cmd);
    if (ble_client_cap2_connected()) ble_client_send_cmd_cap2(stop_cmd);

    Serial.printf("Synced run stopped. Duration: %lu ms\n",
                  (unsigned long)(millis() - synced_start_ms));
}

// Build and send a MainUnitPacket to the App via BLE
static void send_main_unit_packet()
{
    bool c1 = ble_client_cap1_connected();
    bool c2 = ble_client_cap2_connected();

    MainUnitPacket pkt = {};
    pkt.time = millis() - synced_start_ms;

    // Pack cap data (zero-fill if not connected)
    if (c1) 
    {
        memcpy(pkt.cap1_data, &latest_cap1, sizeof(CapDataPacket));
        // print_cap_to_serial(latest_cap1.cap_id, latest_cap1);
    }
    if (c2) memcpy(pkt.cap2_data, &latest_cap2, sizeof(CapDataPacket));

    // Pack EMG data
    memcpy(pkt.body_data, &latest_body, sizeof(BodyDataPacket));

    // Status: report disconnections (bitwise OR so app sees all)
    pkt.status = STATUS_OK;
    if (!c1) pkt.status |= STATUS_DC_C1;
    if (!c2) pkt.status |= STATUS_DC_C2;

    // Send to App via BLE notify
    ble_server_send_data((uint8_t *)&pkt, sizeof(pkt));

    // Clear freshness flags
    cap1_fresh = false;
    cap2_fresh = false;
    body_fresh = false;
}

// Called when a Bar Cap sends data via BLE notification
static void on_cap_data(uint8_t cap_id, const uint8_t *data, uint8_t len)
{
    if (len < sizeof(CapDataPacket)) return;

    if (cap_id == 1)
    {
        memcpy(&latest_cap1, data, sizeof(CapDataPacket));
        cap1_fresh = true;
    }
    else if (cap_id == 2)
    {
        memcpy(&latest_cap2, data, sizeof(CapDataPacket));
        cap2_fresh = true;
    }

    // If this is a single-shot request, send immediately
    if (send_once)
    {
        synced_start_ms = millis();  // so pkt.time is ~0
        send_main_unit_packet();
        send_once = false;
    }
}

// Called when the App sends a command via BLE write
static void on_app_command(uint8_t raw)
{
    uint8_t device = (raw & DEVICE_MASK) >> DEVICE_SHIFT;
    uint8_t command = raw & CMD_MASK;

    // Force conn_test data
    // command = 0x0A;

    Serial.printf("App CMD: 0x%02X (dev=%d, cmd=%d)\n", raw, device, command);

    switch (command)
    {
        case CMD_RUN:
            if (synced_running)
            {
                Serial.println("  Already running, ignoring duplicate RUN");
                return;
            }
            start_synced_run();
            break;

        case CMD_STOP:
            if (synced_running)
                stop_synced_run();
            else
                Serial.println("  Not running, ignoring STOP");
            break;

        case CMD_PING:
            Serial.println("  Ping — requesting single reading");
            // Send PING to caps, respond with next available data
            send_to_caps(raw);
            send_once = true;
            break;

        case CMD_CONN_TEST:
        {
            bool c1 = ble_client_cap1_connected();
            bool c2 = ble_client_cap2_connected();
            Serial.printf("  Connection test: cap1=%s cap2=%s emg=%s\n",
                          c1 ? "OK" : "DC", c2 ? "OK" : "DC", ads_ok ? "OK" : "NO");

            // Status-only packet
            MainUnitPacket pkt = {};
            pkt.time = 0;
            pkt.status = STATUS_OK;
            if (!c1 && !c2)       pkt.status = STATUS_DC_C1 | STATUS_DC_C2;
            else if (!c1)         pkt.status = STATUS_DC_C1;
            else if (!c2)         pkt.status = STATUS_DC_C2;

            ble_server_send_data((uint8_t *)&pkt, sizeof(pkt));
            break;
        }

        default:
            Serial.printf("  Unknown command 0x%02X, forwarding to caps\n", command);
            send_to_caps(raw);
            break;
    }
}

void setup()
{
    Serial.begin(115200);
    delay(1000);
    Serial.println("\n=== Main Unit (ESP32-H2) ===");

    // Init ADS1299 EMG
    ads1299_init_hardware();
    if (ads1299_begin())
    {
        ads_ok = true;
        uint8_t id = ads1299_read_register(ADS1299_REG_ID);
        Serial.printf("ADS1299 initialized OK (ID: 0x%02X)\n", id);
    }
    else
    {
        Serial.println("ADS1299 init FAILED — EMG disabled");
    }

#ifdef TERMINAL_MODE
    // Terminal testing mode
    ble_server_init(terminal_on_app_command);
    ble_client_init(terminal_on_cap_data);
    terminal_init();
#else
    ble_server_init(on_app_command);
    ble_client_init(on_cap_data);
#endif

    Serial.println("Ready. Scanning for Bar Caps...");
    
}

void loop()
{
    // Keep cap connections alive (scan + reconnect)
    ble_client_update();
    

#ifdef TERMINAL_MODE
    terminal_update(ads_ok);
#else

    
    if (synced_running)
    {
        // Poll EMG when available
        if (ads_ok && ads1299_data_ready())
        {
            ADS1299_Frame frame = ads1299_read_frame();
            if (frame.valid)
            {
                latest_body.time = millis() - synced_start_ms;
                for (int i = 0; i < 6; i++)
                    latest_body.emg_data[i] = frame.channel[i];
                latest_body.status = STATUS_OK;
                body_fresh = true;
            }
        }

        // At the top with your other state variables
        // static bool auto_run_sent = false;

        // // In loop(), before the synced_running block
        // if (!auto_run_sent && ble_client_cap1_connected())
        // {
        //     start_synced_run();
        //     auto_run_sent = true;
        // }

        // Check if we have a complete set of data from connected sources
        bool c1 = ble_client_cap1_connected();
        bool c2 = ble_client_cap2_connected();

        bool caps_ready = false;

        if (c1 && c2)       caps_ready = cap1_fresh && cap2_fresh;
        else if (c1)         
        {
            caps_ready = cap1_fresh;
        }
        else if (c2)         caps_ready = cap2_fresh;
        else                 caps_ready = true;  // no caps = don't block on caps

        bool emg_ready = body_fresh || !ads_ok;  // skip EMG check if ADS not available
        emg_ready = true;

        if (caps_ready && emg_ready)
        {
            send_main_unit_packet();

            // Debug log at reduced rate (~1 Hz)
            static uint32_t last_log = 0;
            if (millis() - last_log > 1000)
            {
                Serial.printf("[RUN] t=%lu caps=%d%d emg=%d\n",
                    (unsigned long)(millis() - synced_start_ms),
                    c1 ? 1 : 0, c2 ? 1 : 0, ads_ok ? 1 : 0);
                last_log = millis();
            }
            
        }
    }

#endif

    delay(1);
    
}