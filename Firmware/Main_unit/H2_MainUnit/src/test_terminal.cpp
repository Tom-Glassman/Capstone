#include "test_terminal.h"
#include "config.h"
#include "data_types.h"
#include "ble_server.h"
#include "ble_client.h"
#include "ads1299.h"

static String serial_buffer = "";
static bool emg_streaming = false;
static bool csv_mode = false;

static bool synced_running = false;
static uint32_t synced_start_ms = 0;

static CapDataPacket latest_cap1 = {};
static CapDataPacket latest_cap2 = {};
static bool cap1_fresh = false;
static bool cap2_fresh = false;

static BodyDataPacket latest_body = {};
static bool body_fresh = false;

// --- Packet printing ---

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

static void print_csv_line(const MainUnitPacket &pkt)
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

void terminal_on_cap_data(uint8_t cap_id, const uint8_t *data, uint8_t len)
{
    if (len < sizeof(CapDataPacket)) return;

    if (synced_running)
    {
        if (cap_id == 1) { memcpy(&latest_cap1, data, sizeof(CapDataPacket)); cap1_fresh = true; }
        else if (cap_id == 2) { memcpy(&latest_cap2, data, sizeof(CapDataPacket)); cap2_fresh = true; }
        return;
    }

    Serial.printf("\n[Cap %d] Data received (%d bytes)\n", cap_id, len);
    print_cap_packet(cap_id, data, len);
}

void terminal_on_app_command(uint8_t cmd)
{
    Serial.printf("App CMD received: 0x%02X -> forwarding to cap1\n", cmd);
    ble_client_send_cmd_cap1(cmd);
}

static void send_command(uint8_t cmd_byte)
{
    uint8_t device = (cmd_byte & DEVICE_MASK) >> DEVICE_SHIFT;

    Serial.printf("Sending command 0x%02X (device=%d, cmd=%d)\n",
                  cmd_byte, device, cmd_byte & CMD_MASK);

    bool sent = false;

    switch (device)
    {
        case DEV_CAP1:
            if (ble_client_cap1_connected()) { ble_client_send_cmd_cap1(cmd_byte); Serial.println("  -> Sent to Cap 1"); sent = true; }
            else Serial.println("  ERROR: Cap 1 not connected");
            break;

        case DEV_BOTH_CAPS:
        case DEV_WHOLE_SYS:
            if (ble_client_cap1_connected()) { ble_client_send_cmd_cap1(cmd_byte); Serial.println("  -> Sent to Cap 1"); sent = true; }
            else Serial.println("  WARNING: Cap 1 not connected");
            // Cap 2 disabled for now
            break;

        default:
            Serial.printf("  Unknown device code: %d\n", device);
            break;
    }

    if (!sent) Serial.println("  No devices received the command.");
}

static void print_help()
{
    Serial.println();
    Serial.println("============= Command Menu =============");
    Serial.println("  conn_test <device>  - Connection test");
    Serial.println("  ping <device>       - Request single reading");
    Serial.println("  run <device>        - Start continuous data");
    Serial.println("  stop <device>       - Stop continuous data");
    Serial.println("  hex <byte>          - Send raw hex byte");
    Serial.println("  status              - Show connection status");
    Serial.println("  run_synced          - Start synced run (paired cap data)");
    Serial.println("  run_csv             - Start synced run (CSV output)");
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

static uint8_t parse_device(const String &dev)
{
    if (dev == "cap1")   return DEV_CAP1;
    if (dev == "cap2")   return DEV_CAP2;
    if (dev == "caps")   return DEV_BOTH_CAPS;
    if (dev == "body")   return DEV_BODY;
    if (dev == "main")   return DEV_MAIN;
    if (dev == "system") return DEV_WHOLE_SYS;
    return 0xFF;
}

static void process_serial_command(const String &line, bool ads_ok)
{
    String input = line;
    input.trim();
    if (input.length() == 0) return;

    int space_idx = input.indexOf(' ');
    String cmd_str, arg_str;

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

    if (cmd_str == "help")
    {
        print_help();
    }
    else if (cmd_str == "status")
    {
        Serial.println();
        Serial.printf("  Cap 1: %s\n", ble_client_cap1_connected() ? "CONNECTED" : "disconnected");
        Serial.printf("  App  : %s\n", ble_server_app_connected() ? "CONNECTED" : "disconnected");
        Serial.println();
    }
    else if (cmd_str == "hex")
    {
        if (arg_str.length() == 0) { Serial.println("Usage: hex <byte>"); return; }
        uint8_t raw = (uint8_t)strtol(arg_str.c_str(), nullptr, 16);
        send_command(raw);
    }
    else if (cmd_str == "run_csv" || cmd_str == "run_synced")
    {
        if (synced_running) { Serial.println("Already running. Use 'stop_synced' first."); return; }

        memset(&latest_cap1, 0, sizeof(latest_cap1));
        memset(&latest_cap2, 0, sizeof(latest_cap2));
        memset(&latest_body, 0, sizeof(latest_body));
        cap1_fresh = cap2_fresh = body_fresh = false;

        uint8_t run_cmd = MAKE_CMD(DEV_BOTH_CAPS, CMD_RUN);
        bool c1 = ble_client_cap1_connected();
        bool c2 = ble_client_cap2_connected();
        if (!c1 && !c2) { Serial.println("No caps connected!"); return; }

        if (c1) ble_client_send_cmd_cap1(run_cmd);
        if (c2) ble_client_send_cmd_cap2(run_cmd);

        synced_start_ms = millis();
        synced_running = true;
        csv_mode = (cmd_str == "run_csv");

        if (csv_mode)
            Serial.println("CSV_READY");
        else
            Serial.printf("Synced run started (%s%s%s). Type 'stop_synced' to stop.\n",
                           c1 ? "Cap1" : "", (c1 && c2) ? "+" : "", c2 ? "Cap2" : "");
    }
    else if (cmd_str == "stop_synced")
    {
        if (!synced_running) { Serial.println("Not running."); return; }

        synced_running = false;
        csv_mode = false;

        uint8_t stop_cmd = MAKE_CMD(DEV_BOTH_CAPS, CMD_STOP);
        if (ble_client_cap1_connected()) ble_client_send_cmd_cap1(stop_cmd);
        if (ble_client_cap2_connected()) ble_client_send_cmd_cap2(stop_cmd);

        Serial.printf("Synced run stopped. Duration: %lu ms\n", (unsigned long)(millis() - synced_start_ms));
    }
    else if (cmd_str == "emg")
    {
        if (!ads_ok) { Serial.println("ADS1299 not initialized!"); return; }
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
        if (!ads_ok) { Serial.println("ADS1299 not initialized!"); return; }
        ADS1299_Frame frame = ads1299_read_frame();
        if (frame.valid)
        {
            Serial.printf("Status: 0x%06X | ", frame.status);
            for (int ch = 0; ch < frame.num_channels; ch++)
                Serial.printf("CH%d: %ld ", ch + 1, frame.channel[ch]);
            Serial.println();
        }
        else
            Serial.println("ADS1299: No data ready (timeout)");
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
            return;
        }

        uint8_t cmd_code;
        if (cmd_str == "conn_test")   cmd_code = CMD_CONN_TEST;
        else if (cmd_str == "ping")   cmd_code = CMD_PING;
        else if (cmd_str == "run")    cmd_code = CMD_RUN;
        else                          cmd_code = CMD_STOP;

        send_command(MAKE_CMD(device, cmd_code));
    }
    else
    {
        Serial.printf("Unknown command: '%s'. Type 'help' for options.\n", cmd_str.c_str());
    }
}

void terminal_init()
{
    Serial.println("Terminal mode active.");
    print_help();
}

void terminal_update(bool ads_ok)
{
    // Synced run: collect EMG, pair with cap data, build MainUnitPacket
    if (synced_running)
    {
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

        bool c1 = ble_client_cap1_connected();
        bool c2 = ble_client_cap2_connected();
        bool caps_ready = (c1 && c2) ? (cap1_fresh && cap2_fresh) : (c1 ? cap1_fresh : cap2_fresh);
        bool emg_ready = body_fresh || !ads_ok;

        if (caps_ready && emg_ready)
        {
            MainUnitPacket pkt = {};
            pkt.time = millis() - synced_start_ms;

            if (c1)
                memcpy(&pkt.cap1_data, &latest_cap1, sizeof(CapDataPacket));
            else
                memset(pkt.cap1_data, 0, sizeof(CapDataPacket));

            if (c2)
                memcpy(pkt.cap2_data, &latest_cap2, sizeof(CapDataPacket));
            else
                memset(pkt.cap2_data, 0, sizeof(CapDataPacket));

            memcpy(pkt.body_data, &latest_body, sizeof(BodyDataPacket));

            pkt.status = STATUS_OK;
            if (!c1) pkt.status = STATUS_DC_C1;
            else if (!c2) pkt.status = STATUS_DC_C2;

            if (csv_mode) print_csv_line(pkt);
            else print_main_unit_packet(pkt);

            cap1_fresh = cap2_fresh = body_fresh = false;
        }
    }

    // Standalone EMG streaming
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

    // Serial command input
    while (Serial.available())
    {
        char c = Serial.read();
        if (c == '\n' || c == '\r')
        {
            if (serial_buffer.length() > 0)
            {
                process_serial_command(serial_buffer, ads_ok);
                serial_buffer = "";
            }
        }
        else
        {
            serial_buffer += c;
        }
    }
}
