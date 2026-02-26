#include <Arduino.h>
#include "config.h"
#include "imu_sensor.h"
#include "command_helper.h"
#include "bluetooth_comm.h"
#include <time.h>

static bool running = false;       // true when RUN command active
static bool send_once = false;     // true for single PING response
static uint8_t system_status = STATUS_OK;
static uint32_t exercise_start_ms = 0;

struct output_data {
    uint32_t time;
    uint8_t cap_id;
    int16_t bar_tilt;
    int16_t vert_accel;
    int16_t horiz_accel;
    int16_t lateral_accel;
    uint8_t status;
};

// Build 12-byte data packet
output_data build_packet(uint8_t *buf, const ProcessedImu &imu) 
{
    uint32_t elapsed = millis() - exercise_start_ms;

    output_data data;
    data.time = elapsed;
    data.cap_id = CAP_ID;
    data.bar_tilt = imu.bar_tilt;
    data.vert_accel = imu.accel_z;
    data.horiz_accel = imu.accel_x;
    data.lateral_accel = imu.accel_y;
    data.status = system_status;
    
    return data;
}

// Handle incoming commands
void on_command(uint8_t raw) 
{
    ParsedCommand cmd = parse_command(raw);

    if (!cmd.targets_me) 
    {
        Serial.printf("Command not for me (device: %d)\n", cmd.device);
        return;
    }

    switch (cmd.cmd) 
    {
        case Command::CONN_TEST:
            Serial.println("CMD: Connection Test");
            send_once = true;
            break;

        case Command::PING:
            Serial.println("CMD: Ping - sending single reading");
            send_once = true;
            break;

        case Command::RUN:
            Serial.println("CMD: Run - starting continuous data");
            running = true;
            exercise_start_ms = millis();
            imu_calibrate();
            break;

        case Command::STOP:
            Serial.println("CMD: Stop");
            running = false;
            break;

        default:
            Serial.printf("CMD: Unknown (0x%02X)\n", raw);
            break;
    }
}

void setup() 
{
    Serial.begin(115200);
    delay(1000);
    Serial.printf("\n=== Bar Cap %d Starting ===\n", CAP_ID);

    // Init IMU
    if (!imu_init()) 
    {
        system_status = STATUS_IMU_ERR;
        Serial.println("ERROR: IMU init failed!");
    }

    imu_calibrate();

    // Init BLE
    if (!ble_init(on_command)) 
    {
        Serial.println("ERROR: BLE init failed!");
    }

    Serial.println("Setup complete. Waiting for connection...");
}

void loop() 
{

    if (!ble_is_connected()) 
    {
        delay(100);
        return;
    }

    // // Only send data when commanded
    // if (!running && !send_once) 
    // {
    //     delay(10);
    //     return;
    // }

    // Read and process IMU
    ImuData raw;
    ProcessedImu p_data = imu_process(raw);
    if (imu_read(raw)) 
    {
        p_data = imu_process(raw);
        Serial.printf("tilt=%.3f rad | ax=%.2f, ay=%.2f, az=%.2f m/s^2 | gx=%.3f, gy=%.3f, gz=%.3f rad/s\n",
            p_data.bar_tilt / 1000.0f,
            p_data.accel_x / 100.0f, p_data.accel_y / 100.0f, p_data.accel_z / 100.0f,
            p_data.gyro_x / 1000.0f, p_data.gyro_y / 1000.0f, p_data.gyro_z / 1000.0f);
    }

    output_data data = build_packet(nullptr, p_data);
    ble_send_data((uint8_t*)&data, sizeof(data));

    delay(100); // around 200hz 
    if (running) 
    {
        delay(5);  
    }
}

// // #include <Wire.h>
// // void setup() {
// //     Serial.begin(115200);
// //     Wire.begin(I2C_SDA_PIN, I2C_SCL_PIN); // use your actual pin defines
// //     delay(1000);
// //     for (uint8_t addr = 1; addr < 127; addr++) {
// //         Wire.beginTransmission(addr);
// //         if (Wire.endTransmission() == 0)
// //             Serial.printf("Found device at 0x%02X\n", addr);
// //     }
// //     Serial.println("Scan done");
// // }
// // void loop() {}


// #include <Arduino.h>
// #include "imu_sensor.h"

// void setup() 
// {
//     Serial.begin(115200);
//     delay(1000);
//     Serial.println("\n=== IMU Read Test (Full 6-Axis) ===");

//     if (!imu_init()) 
//     {
//         Serial.println("ERROR: IMU init failed!");
//         while (true) { delay(1000); }
//     }

//     imu_calibrate();

//     Serial.println("Reading IMU at ~10 Hz");
// }

// void loop() 
// {
//     ImuData raw;
//     if (imu_read(raw)) 
//     {
//         ProcessedImu data = imu_process(raw);
//         Serial.printf("tilt=%d \t\t ax=%d, ay=%d, az=%d \t\t gx=%d, gy=%d, gz=%d\n",
//             data.bar_tilt,
//             data.accel_x, data.accel_y, data.accel_z,
//             data.gyro_x, data.gyro_y, data.gyro_z);
//     }
//     delay(100);
// }