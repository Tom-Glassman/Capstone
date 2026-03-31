#include <Arduino.h>
#include "config.h"
#include "data_types.h"
#include "ble_server.h"
#include "ble_client.h"
#include "ads1299.h"

static String serial_buffer = "";
static bool ads_ok = false;
static bool emg_streaming = false;
static bool csv_mode = false;

// --- Synced run state ---
static bool synced_running = false;
static uint32_t synced_start_ms = 0;

// Latest cap data (updated asynchronously by BLE notifications)
static CapDataPacket latest_cap1 = {};
static CapDataPacket latest_cap2 = {};
static bool cap1_fresh = false;
static bool cap2_fresh = false;

// Latest EMG data
static BodyDataPacket latest_body = {};
static bool body_fresh = false;

// Print a fully assembled MainUnitPacket (human-readable)
void print_main_unit_packet(const MainUnitPacket &pkt)
{
    CapDataPacket c1, c2;
    BodyDataPacket body;
    memcpy(&c1, pkt.cap1_data, sizeof(CapDataPacket));
    memcpy(&c2, pkt.cap2_data, sizeof(CapDataPacket));
    memcpy(&body, pkt.body_data, sizeof(BodyDataPacket));

    Serial.println("=============== MainUnitPacket ===============");
    Serial.printf("  Time           : %lu ms\n", (unsigned long)pkt.time);
    Serial.printf("  Status         : 0x%02X\n", pkt.status);
    Serial.println("  --- Cap 1 ---");
    Serial.printf("    Bar Tilt     : %.3f rad\n", c1.bar_tilt / 1000.0f);
    Serial.printf("    Vert Accel   : %.2f m/s^2\n", c1.vert_accel / 100.0f);
    Serial.printf("    Horiz Accel  : %.2f m/s^2\n", c1.horiz_accel / 100.0f);
    Serial.printf("    Lateral Accel: %.2f m/s^2\n", c1.lateral_accel / 100.0f);
    Serial.printf("    Status       : 0x%02X\n", c1.status);
    Serial.println("  --- Cap 2 ---");
    Serial.printf("    Bar Tilt     : %.3f rad\n", c2.bar_tilt / 1000.0f);
    Serial.printf("    Vert Accel   : %.2f m/s^2\n", c2.vert_accel / 100.0f);
    Serial.printf("    Horiz Accel  : %.2f m/s^2\n", c2.horiz_accel / 100.0f);
    Serial.printf("    Lateral Accel: %.2f m/s^2\n", c2.lateral_accel / 100.0f);
    Serial.printf("    Status       : 0x%02X\n", c2.status);
    Serial.println("  --- EMG (uV) ---");
    for (int i = 0; i < 6; i++)
        Serial.printf("    CH%d: %.2f\n", i + 1, body.emg_data[i] * 0.02235f);
    Serial.printf("    Status       : 0x%02X\n", body.status);
    Serial.println("==============================================");
}

// Print a synced sample as a single CSV line (prefixed with DATA:)
// Format: DATA:time,tilt1,tilt2,vertaccel1,vertaccel2,horizaccel1,horizaccel2,
//               lateralaccel1,lateralaccel2,emgch1,...,emgch6
void print_csv_line(const MainUnitPacket &pkt)
{
    CapDataPacket c1, c2;
    BodyDataPacket body;
    memcpy(&c1, pkt.cap1_data, sizeof(CapDataPacket));
    memcpy(&c2, pkt.cap2_data, sizeof(CapDataPacket));
    memcpy(&body, pkt.body_data, sizeof(BodyDataPacket));

    Serial.printf("DATA:%lu,%.3f,%.3f,%.2f,%.2f,%.2f,%.2f,%.2f,%.2f,%ld,%ld,%ld,%ld,%ld,%ld\n",
        (unsigned long)pkt.time,
        c1.bar_tilt  / 1000.0f,    c2.bar_tilt  / 1000.0f,
        c1.vert_accel / 100.0f,    c2.vert_accel / 100.0f,
        c1.horiz_accel / 100.0f,   c2.horiz_accel / 100.0f,
        c1.lateral_accel / 100.0f, c2.lateral_accel / 100.0f,
        body.emg_data[0], body.emg_data[1], body.emg_data[2],
        body.emg_data[3], body.emg_data[4], body.emg_data[5]
    );
}

// Print a decoded CapDataPacket to the console
void print_cap_packet(uint8_t cap_id, const uint8_t *data, uint8_t len)
{
    if (len < sizeof(CapDataPacket))
    {
        Serial.printf("[Cap %d] Received %d bytes (expected %d)\n",
                       cap_id, len, sizeof(CapDataPacket));
        return;
    }

    CapDataPacket pkt;
    memcpy(&pkt, data, sizeof(CapDataPacket));

    Serial.println("---------------------------------------");
    Serial.printf("  Cap ID          : %d\n", pkt.cap_id);
    Serial.printf("  Time            : %lu ms\n", (unsigned long)pkt.time);
    Serial.printf("  Bar Tilt        : %.3f rad\n", pkt.bar_tilt / 1000.0f);
    Serial.printf("  Vert Accel      : %.2f m/s^2\n", pkt.vert_accel / 100.0f);
    Serial.printf("  Horiz Accel     : %.2f m/s^2\n", pkt.horiz_accel / 100.0f);
    Serial.printf("  Lateral Accel   : %.2f m/s^2\n", pkt.lateral_accel / 100.0f);
    Serial.printf("  Status          : 0x%02X\n", pkt.status);
    Serial.println("---------------------------------------");
}

// Called when a Bar Cap sends data via BLE notification
void on_cap_data(uint8_t cap_id, const uint8_t *data, uint8_t len)
{
    if (len < sizeof(CapDataPacket)) return;

    // During synced run, buffer data silently
    if (synced_running)
    {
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
        return;
    }

    // Normal mode — print human-readable
    Serial.printf("\n[Cap %d] Data received (%d bytes)\n", cap_id, len);
    print_cap_packet(cap_id, data, len);
}

// Called when the App sends a command via BLE (not used in terminal mode, but keeps server functional)
void on_app_command(uint8_t cmd)
{
    Serial.printf("App CMD received: 0x%02X -> forwarding to cap1\n", cmd);
    ble_client_send_cmd_cap1(cmd);
    // ble_client_send_cmd_cap2(cmd);
}

// Send a command byte to the appropriate device(s)
void send_command(uint8_t cmd_byte)
{
    uint8_t device = (cmd_byte & DEVICE_MASK) >> DEVICE_SHIFT;
    uint8_t command = cmd_byte & CMD_MASK;

    Serial.printf("Sending command 0x%02X (device=%d, cmd=%d)\n", cmd_byte, device, command);

    bool sent = false;

    switch (device)
    {
        case DEV_CAP1:
            if (ble_client_cap1_connected())
            {
                ble_client_send_cmd_cap1(cmd_byte);
                Serial.println("  -> Sent to Cap 1");
                sent = true;
            }
            else
            {
                Serial.println("  ERROR: Cap 1 not connected");
            }
            break;

        // case DEV_CAP2:
        //     if (ble_client_cap2_connected())
        //     {
        //         ble_client_send_cmd_cap2(cmd_byte);
        //         Serial.println("  -> Sent to Cap 2");
        //         sent = true;
        //     }
        //     else
        //     {
        //         Serial.println("  ERROR: Cap 2 not connected");
        //     }
        //     break;

        case DEV_BOTH_CAPS:
        case DEV_WHOLE_SYS:
            if (ble_client_cap1_connected())
            {
                ble_client_send_cmd_cap1(cmd_byte);
                Serial.println("  -> Sent to Cap 1");
                sent = true;
            }
            else
            {
                Serial.println("  WARNING: Cap 1 not connected");
            }
            // Cap 2 disabled for now
            // if (ble_client_cap2_connected())
            // {
            //     ble_client_send_cmd_cap2(cmd_byte);
            //     Serial.println("  -> Sent to Cap 2");
            //     sent = true;
            // }
            break;

        default:
            Serial.printf("  Unknown device code: %d\n", device);
            break;
    }

    if (!sent)
    {
        Serial.println("  No devices received the command.");
    }
}

// Print help menu
void print_help()
{
    Serial.println();
    Serial.println("============= Command Menu =============");
    Serial.println("  conn_test <device>  - Connection test");
    Serial.println("  ping <device>       - Request single reading");
    Serial.println("  run <device>        - Start continuous data");
    Serial.println("  stop <device>       - Stop continuous data");
    Serial.println("  hex <byte>          - Send raw hex byte (e.g. hex 7A)");
    Serial.println("  status              - Show connection status");
    Serial.println("  run_synced          - Start synced run (paired cap data)");
    Serial.println("  run_csv             - Start synced run (CSV output for logging)");
    Serial.println("  stop_synced         - Stop synced run");
    Serial.println("  emg                 - Start streaming EMG data");
    Serial.println("  emg_stop            - Stop streaming EMG data");
    Serial.println("  emg_read            - Read single EMG frame");
    Serial.println("  help                - Show this menu");
    Serial.println();
    Serial.println("  Devices: cap1, cap2, caps, system");
    Serial.println("=========================================");
    Serial.println();
}

// Parse device string to device code
uint8_t parse_device(const String &dev)
{
    if (dev == "cap1")   return DEV_CAP1;
    if (dev == "cap2")   return DEV_CAP2;
    if (dev == "caps")   return DEV_BOTH_CAPS;
    if (dev == "body")   return DEV_BODY;
    if (dev == "main")   return DEV_MAIN;
    if (dev == "system") return DEV_WHOLE_SYS;
    return 0xFF; // invalid
}

/****************************FOR TESTING******************* */
// Process a complete serial command line
void process_serial_command(const String &line)
{
    String input = line;
    input.trim();
    if (input.length() == 0) return;

    // Split into command and argument
    int space_idx = input.indexOf(' ');
    String cmd_str;
    String arg_str;

    if (space_idx > 0)
    {
        cmd_str = input.substring(0, space_idx);
        arg_str = input.substring(space_idx + 1);
        arg_str.trim();
    }
    else
    {
        cmd_str = input;
    }

    cmd_str.toLowerCase();
    arg_str.toLowerCase();

    // Handle commands
    if (cmd_str == "help")
    {
        print_help();
    }
    else if (cmd_str == "status")
    {
        Serial.println();
        Serial.printf("  Cap 1: %s\n", ble_client_cap1_connected() ? "CONNECTED" : "disconnected");
        // Serial.printf("  Cap 2: %s\n", ble_client_cap2_connected() ? "CONNECTED" : "disconnected");
        Serial.printf("  App  : %s\n", ble_server_app_connected() ? "CONNECTED" : "disconnected");
        Serial.println();
    }
    else if (cmd_str == "hex")
    {
        // Send a raw hex command byte
        if (arg_str.length() == 0)
        {
            Serial.println("Usage: hex <byte>  (e.g. hex 7A)");
            return;
        }
        uint8_t raw = (uint8_t)strtol(arg_str.c_str(), nullptr, 16);
        send_command(raw);
    }
    else if (cmd_str == "run_csv")
    {
        if (synced_running)
        {
            Serial.println("Already running. Use 'stop_synced' first.");
            return;
        }

        // Clear buffers
        memset(&latest_cap1, 0, sizeof(latest_cap1));
        memset(&latest_cap2, 0, sizeof(latest_cap2));
        memset(&latest_body, 0, sizeof(latest_body));
        cap1_fresh = false;
        cap2_fresh = false;
        body_fresh = false;

        // Send RUN to both caps back-to-back for minimal start offset
        uint8_t run_cmd = MAKE_CMD(DEV_BOTH_CAPS, CMD_RUN);
        bool c1 = ble_client_cap1_connected();
        bool c2 = ble_client_cap2_connected();

        if (!c1 && !c2)
        {
            Serial.println("No caps connected!");
            return;
        }

        if (c1) ble_client_send_cmd_cap1(run_cmd);
        if (c2) ble_client_send_cmd_cap2(run_cmd);

        synced_start_ms = millis();
        synced_running = true;
        csv_mode = true;

        Serial.println("CSV_READY");
    }
    else if (cmd_str == "run_synced")
    {
        if (synced_running)
        {
            Serial.println("Already running. Use 'stop_synced' first.");
            return;
        }

        // Clear buffers
        memset(&latest_cap1, 0, sizeof(latest_cap1));
        memset(&latest_cap2, 0, sizeof(latest_cap2));
        memset(&latest_body, 0, sizeof(latest_body));
        cap1_fresh = false;
        cap2_fresh = false;
        body_fresh = false;

        // Send RUN to both caps back-to-back for minimal start offset
        uint8_t run_cmd = MAKE_CMD(DEV_BOTH_CAPS, CMD_RUN);
        bool c1 = ble_client_cap1_connected();
        bool c2 = ble_client_cap2_connected();

        if (!c1 && !c2)
        {
            Serial.println("No caps connected!");
            return;
        }

        if (c1) ble_client_send_cmd_cap1(run_cmd);
        if (c2) ble_client_send_cmd_cap2(run_cmd);

        synced_start_ms = millis();
        synced_running = true;

        Serial.printf("Synced run started (%s%s%s). Waiting for paired data...\n",
                       c1 ? "Cap1" : "", (c1 && c2) ? "+" : "", c2 ? "Cap2" : "");
        Serial.println("Type 'stop_synced' to stop.");
    }
    else if (cmd_str == "stop_synced")
    {
        if (!synced_running)
        {
            Serial.println("Not running.");
            return;
        }

        synced_running = false;
        csv_mode = false;

        // Send STOP to both caps
        uint8_t stop_cmd = MAKE_CMD(DEV_BOTH_CAPS, CMD_STOP);
        if (ble_client_cap1_connected()) ble_client_send_cmd_cap1(stop_cmd);
        if (ble_client_cap2_connected()) ble_client_send_cmd_cap2(stop_cmd);

        uint32_t duration = millis() - synced_start_ms;
        Serial.printf("Synced run stopped. Duration: %lu ms\n", (unsigned long)duration);
    }
    else if (cmd_str == "emg")
    {
        if (!ads_ok)
        {
            Serial.println("ADS1299 not initialized!");
            return;
        }
        emg_streaming = true;
        Serial.println("EMG streaming started. Type 'emg_stop' to stop.");
    }
    else if (cmd_str == "emg_stop")
    {
        emg_streaming = false;
        Serial.println("EMG streaming stopped.");
    }
    else if (cmd_str == "emg_read")
    {
        if (!ads_ok)
        {
            Serial.println("ADS1299 not initialized!");
            return;
        }
        ADS1299_Frame frame = ads1299_read_frame();
        if (frame.valid)
        {
            Serial.printf("Status: 0x%06X | ", frame.status);
            for (int ch = 0; ch < frame.num_channels; ch++)
                Serial.printf("CH%d: %ld ", ch + 1, frame.channel[ch]);
            Serial.println();
        }
        else
        {
            Serial.println("ADS1299: No data ready (timeout)");
        }
    }
    else if (cmd_str == "conn_test" || cmd_str == "ping" || cmd_str == "run" || cmd_str == "stop")
    {
        if (arg_str.length() == 0)
        {
            Serial.println("Usage: <command> <device>");
            Serial.println("  Devices: cap1, cap2, caps, system");
            return;
        }

        uint8_t device = parse_device(arg_str);
        if (device == 0xFF)
        {
            Serial.printf("Unknown device: '%s'\n", arg_str.c_str());
            Serial.println("  Valid: cap1, cap2, caps, body, main, system");
            return;
        }

        uint8_t cmd_code;
        if (cmd_str == "conn_test")   cmd_code = CMD_CONN_TEST;
        else if (cmd_str == "ping")   cmd_code = CMD_PING;
        else if (cmd_str == "run")    cmd_code = CMD_RUN;
        else /* stop */               cmd_code = CMD_STOP;

        uint8_t cmd_byte = MAKE_CMD(device, cmd_code);
        send_command(cmd_byte);
    }
    else
    {
        Serial.printf("Unknown command: '%s'. Type 'help' for options.\n", cmd_str.c_str());
    }
}

void setup()
{
    Serial.begin(115200);
    delay(1000);
    Serial.println("\n=== Main Unit (ESP32-H2) - Terminal Mode ===");

    ads1299_init_hardware();
    if (ads1299_begin())
    {
        ads_ok = true;
        uint8_t id = ads1299_read_register(ADS1299_REG_ID);
        Serial.printf("ADS1299 initialized OK (ID: 0x%02X)\n", id);
    }
    else
    {
        Serial.println("ADS1299 init FAILED — EMG commands disabled");
    }

    // BLE server first (calls NimBLEDevice::init)
    ble_server_init(on_app_command);

    // BLE client second (scanning for caps)
    ble_client_init(on_cap_data);

    Serial.println("Ready. Scanning for Bar Caps...");
    print_help();
}

void loop()
{
    // Keep cap connections alive (scan + reconnect)
    ble_client_update();

    // collect EMG, pair with cap data, build MainUnitPacket
    if (synced_running)
    {
        // update body buffer whenever a new sample is ready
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

        // Check if we have a complete set of data
        bool c1 = ble_client_cap1_connected();
        bool c2 = ble_client_cap2_connected();

        bool caps_ready = false;
        if (c1 && c2)
            caps_ready = cap1_fresh && cap2_fresh;
        else if (c1)
            caps_ready = cap1_fresh;
        else if (c2)
            caps_ready = cap2_fresh;

        // Assemble and print MainUnitPacket when caps + EMG are all fresh
        bool emg_ready = body_fresh || !ads_ok;  // Skip EMG requirement if ADS not available
        if (caps_ready && emg_ready)
        {
            MainUnitPacket pkt = {};

            CapDataPacket c1_dummy = {};
            c1_dummy.cap_id = 1;
            c1_dummy.time = millis() - synced_start_ms;
            c1_dummy.bar_tilt = 0;
            c1_dummy.vert_accel = 0;
            c1_dummy.horiz_accel = 0;
            c1_dummy.lateral_accel = 0;
            c1_dummy.status = 0xFF; // indicate dummy data

            CapDataPacket c2_dummy = {};
            c2_dummy.cap_id = 1;
            c2_dummy.time = millis() - synced_start_ms;
            c2_dummy.bar_tilt = 0;
            c2_dummy.vert_accel = 0;
            c2_dummy.horiz_accel = 0;
            c2_dummy.lateral_accel = 0;
            c2_dummy.status = 0xFF; // indicate dummy data

            pkt.time = millis() - synced_start_ms;

            // Pack cap data as raw bytes
            memcpy(pkt.cap1_data, &c1_dummy, sizeof(CapDataPacket));
            memcpy(pkt.cap2_data, &c2_dummy, sizeof(CapDataPacket));

            // memcpy(pkt.cap1_data, &latest_cap1, sizeof(CapDataPacket));
            // memcpy(pkt.cap2_data, &latest_cap2, sizeof(CapDataPacket));

            // Pack body/EMG data
            memcpy(pkt.body_data, &latest_body, sizeof(BodyDataPacket));

            // Compute overall status
            pkt.status = STATUS_OK;
            if (!c1) pkt.status = STATUS_DC_C1;
            else if (!c2) pkt.status = STATUS_DC_C2;

            if (csv_mode)
                print_csv_line(pkt);
            else
                print_main_unit_packet(pkt);

            cap1_fresh = false;
            cap2_fresh = false;
            body_fresh = false;
        }
    }

    // Stream EMG data when active
    if (emg_streaming && ads_ok && ads1299_data_ready())
    {
        ADS1299_Frame frame = ads1299_read_frame();
        if (frame.valid)
        {
            Serial.printf("%lu", millis());
            for (int ch = 0; ch < frame.num_channels; ch++)
                Serial.printf(",%ld", frame.channel[ch]);
            Serial.println();
        }
    }

    // Read serial input character-by-character
    while (Serial.available())
    {
        char c = Serial.read();
        if (c == '\n' || c == '\r')
        {
            if (serial_buffer.length() > 0)
            {
                process_serial_command(serial_buffer);
                serial_buffer = "";
            }
        }
        else
        {
            serial_buffer += c;
        }
    }

    delay(1);
}