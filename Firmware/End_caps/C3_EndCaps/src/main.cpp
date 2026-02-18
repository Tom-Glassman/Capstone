// #include <Arduino.h>
// #include "config.h"
// #include "imu_sensor.h"
// #include "command_helper.h"
// #include "bluetooth_comm.h"

// static bool running = false;       // true when RUN command active
// static bool send_once = false;     // true for single PING response
// static uint8_t system_status = STATUS_OK;
// static uint32_t exercise_start_ms = 0;

// // Build 12-byte data packet
// void build_packet(uint8_t *buf, const ProcessedImu &imu) 
// {
//     uint32_t elapsed = millis() - exercise_start_ms;

//     // time (4 bytes, little-endian)
//     buf[0] = elapsed & 0xFF;
//     buf[1] = (elapsed >> 8) & 0xFF;
//     buf[2] = (elapsed >> 16) & 0xFF;
//     buf[3] = (elapsed >> 24) & 0xFF;

//     // cap_id (1 byte)
//     buf[4] = CAP_ID;

//     // bar_tilt (2 bytes, little-endian)
//     buf[5] = imu.bar_tilt & 0xFF;
//     buf[6] = (imu.bar_tilt >> 8) & 0xFF;

//     // vert_accel (2 bytes)
//     buf[7] = imu.vert_accel & 0xFF;
//     buf[8] = (imu.vert_accel >> 8) & 0xFF;

//     // horiz_accel (2 bytes)
//     buf[9] = imu.horiz_accel & 0xFF;
//     buf[10] = (imu.horiz_accel >> 8) & 0xFF;

//     // status (1 byte)
//     buf[11] = system_status;
// }

// // Handle incoming commands
// void on_command(uint8_t raw) 
// {
//     ParsedCommand cmd = parse_command(raw);

//     if (!cmd.targets_me) 
//     {
//         Serial.printf("Command not for me (device: %d)\n", cmd.device);
//         return;
//     }

//     switch (cmd.cmd) 
//     {
//         case Command::CONN_TEST:
//             Serial.println("CMD: Connection Test");
//             send_once = true;
//             break;

//         case Command::PING:
//             Serial.println("CMD: Ping - sending single reading");
//             send_once = true;
//             break;

//         case Command::RUN:
//             Serial.println("CMD: Run - starting continuous data");
//             running = true;
//             exercise_start_ms = millis();
//             imu_calibrate();
//             break;

//         case Command::STOP:
//             Serial.println("CMD: Stop");
//             running = false;
//             break;

//         default:
//             Serial.printf("CMD: Unknown (0x%02X)\n", raw);
//             break;
//     }
// }

// void setup() 
// {
//     Serial.begin(115200);
//     delay(1000);
//     Serial.printf("\n=== Bar Cap %d Starting ===\n", CAP_ID);

//     // Init IMU
//     if (!imu_init()) 
//     {
//         system_status = STATUS_IMU_ERR;
//         Serial.println("ERROR: IMU init failed!");
//     }

//     // Init BLE
//     if (!ble_init(on_command)) 
//     {
//         Serial.println("ERROR: BLE init failed!");
//     }

//     Serial.println("Setup complete. Waiting for connection...");
// }

// void loop() 
// {

//     if (!ble_is_connected()) 
//     {
//         delay(100);
//         return;
//     }

//     // // Only send data when commanded
//     // if (!running && !send_once) 
//     // {
//     //     delay(10);
//     //     return;
//     // }

//     // Read and process IMU
//     ImuData raw;
//     if (imu_read(raw)) 
//     {
//         ProcessedImu processed = imu_process(raw);

//         // Build and send packet
//         uint8_t packet[DATA_PACKET_SIZE];
//         build_packet(packet, processed);
//         ble_send_data(packet, DATA_PACKET_SIZE);

//         if (send_once) 
//         {
//             send_once = false;
//             Serial.printf("Sent: tilt=%d vert=%d horiz=%d\n",
//                 processed.bar_tilt, processed.vert_accel, processed.horiz_accel);
//         }
//     }
//     // around 200hz 
//     if (running) 
//     {
//         delay(5);  
//     }
// }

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


#include <Arduino.h>
#include "imu_sensor.h"

void setup() 
{
    Serial.begin(115200);
    delay(1000);
    Serial.println("\n=== IMU Read Test (Full 6-Axis) ===");

    if (!imu_init()) 
    {
        Serial.println("ERROR: IMU init failed!");
        while (true) { delay(1000); }
    }

    imu_calibrate();

    Serial.println("Reading IMU at ~10 Hz");
}

void loop() 
{
    ImuData raw;
    if (imu_read(raw)) 
    {
        ProcessedImu data = imu_process(raw);
        Serial.printf("tilt=%d | ax=%d, ay=%d, az=%d | gx=%d, gy=%d, gz=%d\n",
            data.bar_tilt,
            data.accel_x, data.accel_y, data.accel_z,
            data.gyro_x, data.gyro_y, data.gyro_z);
    }
    delay(100);
}