// ============================================================
// main.cpp — Main Unit Production Firmware
//
// Flow:
//   1. App connects to Main Unit via BLE (APP_SERVICE_UUID)
//   2. App writes command byte to APP_CMD_CHAR_UUID
//   3. Main Unit handles command:
//      - RUN:  send RUN to caps, start EMG, enter synced mode
//      - STOP: send STOP to caps, stop synced mode
//      - PING: single-shot response with current readings
//      - CONN_TEST: respond with status packet
//   4. During synced mode: assemble MainUnitPacket when all
//      data sources are fresh, send to App via BLE notify
//   5. Rep metadata from caps is forwarded immediately as
//      RepMetadata_MainPacket
//
// To switch to terminal testing mode, uncomment TERMINAL_MODE.
// ============================================================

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

// Cap response timeout (ms). At 200 Hz each sample is 5 ms;
// 50 ms = 10 missed samples before we send without that cap.
#define CAP_TIMEOUT_MS 50

// Latest cap data (updated asynchronously by BLE notifications)
static CapDataPacket latest_cap1 = {};
static CapDataPacket latest_cap2 = {};
static bool cap1_fresh = false;
static bool cap2_fresh = false;
static uint32_t cap1_last_rx = 0;
static uint32_t cap2_last_rx = 0;

// Latest EMG data
static BodyDataPacket latest_body = {};
static bool body_fresh = false;

// --- Helpers ---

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
    cap1_last_rx = 0;
    cap2_last_rx = 0;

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
    pkt.packet_type = PACKET_TYPE_MAIN_DATA;
    pkt.time = millis() - synced_start_ms;

    // Pack cap data (zero-fill if not connected)
    if (c1) memcpy(pkt.cap1_data, &latest_cap1, sizeof(CapDataPacket));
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

// Forward a rep metadata packet from a cap to the App
static void forward_rep_metadata(uint8_t cap_id, const uint8_t *data, uint8_t len)
{
    if (len < sizeof(Cap_RepMetadataPacket)) return;

    RepMetadata_MainPacket pkt = {};
    pkt.packet_type = PACKET_TYPE_REP_META;
    pkt.time = synced_running ? (millis() - synced_start_ms) : 0;
    memcpy(pkt.rep_meta_data, data, sizeof(Cap_RepMetadataPacket));
    pkt.status = STATUS_OK;

    ble_server_send_data((uint8_t *)&pkt, sizeof(pkt));

    // Debug log
    Cap_RepMetadataPacket meta;
    memcpy(&meta, data, sizeof(Cap_RepMetadataPacket));
    Serial.printf("REP META fwd cap%d: rep=%d start=%lu pause=%lu ascent=%lu end=%lu\n",
        cap_id, meta.rep_count,
        (unsigned long)meta.tick_rep_start, (unsigned long)meta.tick_pause,
        (unsigned long)meta.tick_ascent, (unsigned long)meta.tick_rep_end);
}

// --- BLE Callbacks ---

// Called when a Bar Cap sends data via BLE notification.
// The first byte (packet_type) tells us whether this is a
// CapDataPacket or a RepMetadataPacket.
static void on_cap_data(uint8_t cap_id, const uint8_t *data, uint8_t len)
{
    if (len < 1) return;

    uint8_t ptype = data[0];

    switch (ptype)
    {
        case PACKET_TYPE_CAP_DATA:
        {
            if (len < sizeof(CapDataPacket)) return;

            if (cap_id == 1)
            {
                memcpy(&latest_cap1, data, sizeof(CapDataPacket));
                cap1_fresh = true;
                cap1_last_rx = millis();
            }
            else if (cap_id == 2)
            {
                memcpy(&latest_cap2, data, sizeof(CapDataPacket));
                cap2_fresh = true;
                cap2_last_rx = millis();
            }

            // Single-shot: send immediately on first cap response
            if (send_once)
            {
                synced_start_ms = millis();
                send_main_unit_packet();
                send_once = false;
            }
            break;
        }

        case PACKET_TYPE_REP_META:
        {
            // Forward rep metadata to app immediately (not part of synced stream)
            forward_rep_metadata(cap_id, data, len);
            break;
        }

        default:
            Serial.printf("Cap %d: unknown packet_type 0x%02X (%d bytes)\n", cap_id, ptype, len);
            break;
    }
}

// Called when the App sends a command via BLE write
static void on_app_command(uint8_t raw)
{
    uint8_t device = (raw & DEVICE_MASK) >> DEVICE_SHIFT;
    uint8_t command = raw & CMD_MASK;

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
            pkt.packet_type = PACKET_TYPE_MAIN_DATA;
            pkt.time = 0;
            pkt.status = STATUS_OK;
            if (!c1) pkt.status |= STATUS_DC_C1;
            if (!c2) pkt.status |= STATUS_DC_C2;

            ble_server_send_data((uint8_t *)&pkt, sizeof(pkt));
            break;
        }

        default:
            Serial.printf("  Unknown command 0x%02X, forwarding to caps\n", command);
            send_to_caps(raw);
            break;
    }
}

// --- Arduino entry points ---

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

    // === Production synced run ===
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

        // Check if we have a complete set of data from connected sources
        bool c1 = ble_client_cap1_connected();
        bool c2 = ble_client_cap2_connected();
        uint32_t now = millis();

        // A cap counts as "ready" if we got fresh data OR it timed out
        bool cap1_ready = cap1_fresh;
        bool cap2_ready = cap2_fresh;

        if (c1 && !cap1_fresh && cap1_last_rx > 0 && (now - cap1_last_rx) > CAP_TIMEOUT_MS)
            cap1_ready = true;  // timed out — send with stale data
        if (c2 && !cap2_fresh && cap2_last_rx > 0 && (now - cap2_last_rx) > CAP_TIMEOUT_MS)
            cap2_ready = true;

        bool caps_ready = false;
        if (c1 && c2)        caps_ready = cap1_ready && cap2_ready;
        else if (c1)         caps_ready = cap1_ready;
        else if (c2)         caps_ready = cap2_ready;
        else                 caps_ready = true;  // no caps = don't block on caps

        bool emg_ready = body_fresh || !ads_ok;

        if (caps_ready && emg_ready)
        {
            send_main_unit_packet();

            // Debug log at reduced rate (~1 Hz)
            static uint32_t last_log = 0;
            if (now - last_log > 1000)
            {
                Serial.printf("[RUN] t=%lu caps=%d%d emg=%d\n",
                    (unsigned long)(now - synced_start_ms),
                    c1 ? 1 : 0, c2 ? 1 : 0, ads_ok ? 1 : 0);
                last_log = now;
            }
        }
    }

#endif

    delay(1);
}
