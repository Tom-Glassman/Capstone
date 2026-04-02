#include <Arduino.h>
#include "config.h"
#include "data_types.h"
#include "imu_sensor_i2c.h"
// #include "imu_sensor.h"
#include "command_helper.h"
#include "bluetooth_comm.h"

static bool running = false;       // true when RUN command active
static bool send_once = false;     // true for single PING/CONN_TEST response
static uint8_t system_status = STATUS_OK;
static uint32_t exercise_start_ms = 0;

// Build the data packet from processed IMU readings
CapDataPacket build_packet(const ProcessedImu &imu)
{
    uint32_t elapsed = millis() - exercise_start_ms;

    CapDataPacket pkt;
    pkt.time          = elapsed;
    pkt.cap_id        = CAP_ID;
    pkt.bar_tilt      = imu.bar_tilt;
    pkt.vert_accel    = imu.accel_z;
    pkt.horiz_accel   = imu.accel_x;
    pkt.lateral_accel = imu.accel_y;
    pkt.status        = system_status;

    return pkt;
}

// Handle incoming commands from Main Unit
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
/****************I2C MAIN***********************/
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

    // // Init ISPU
    // if (!ispu_load()) {
    //     Serial.println("ISPU load failed");
    //     return;
    // }

    // // Init BLE
    // if (!ble_init(on_command))
    // {
    //     Serial.println("ERROR: BLE init failed!");
    // }

    Serial.println("Setup complete. Waiting for connection...");
}

void loop()
{
    //removed for testing 
    /*
    if (!ble_is_connected()) 
    {
        delay(100);
        return;
    }

    // Only send data when commanded, removing for testing

    if (!running && !send_once)
    {
        delay(10);
        return;
    }
*/

    //read ISPU output, only process if new data available. rn for debugging just print
    

    // IspuOutput ispu = ispu_read_output();
    // if (ispu.tick != last_tick) {
    //     last_tick = ispu.tick;
    //     Serial.printf("tick:%lu ax:%d ay:%d az:%d gx:%d gy:%d gz:%d\n", ispu.tick, ispu.accel_x, ispu.accel_y, ispu.accel_z, ispu.gyro_x, ispu.gyro_y, ispu.gyro_z);
    // }

    // Read and process IMU
    ImuData raw;
    if (imu_read(raw))
    {
        ProcessedImu p_data = imu_process(raw);

        // Build and send packet
        CapDataPacket pkt = build_packet(p_data);
        ble_send_data((uint8_t *)&pkt, sizeof(pkt));

        if (running)
        {
            // Log at reduced rate for debugging (every ~1s)
            static uint32_t last_log = 0;
            if (millis() - last_log > 1000)
            {
                Serial.printf("tilt=%.3f | ax=%.2f ay=%.2f az=%.2f m/s^2\n",
                    p_data.bar_tilt / 1000.0f,
                    p_data.accel_x / 100.0f,
                    p_data.accel_y / 100.0f,
                    p_data.accel_z / 100.0f);
                last_log = millis();
            }
        }
    }

    // Clear single-shot flag after one send
    if (send_once)
    {
        send_once = false;
    }

    // ~200 Hz sample rate when running
    if (running)
    {
        delay(5);
    }
    else
    {
        delay(100);
    }
}



/****************SPI MAIN***********************/

// void setup()
// {
//     Serial.begin(115200);
//     pinMode(IMU_PIN_CS, OUTPUT);
//     digitalWrite(IMU_PIN_CS, LOW);

//     // Serial.begin(115200, SERIAL_8N1, 3, 5);
//     delay(1000);

//     Serial.printf("\n=== Cap %d Starting ===\n", CAP_ID);

//     delay (1000);

//     // Init IMU
//     Serial.println("Init IMU sensor...\n");
//     delay (1000);


//     if (!imu_init())
//     {
//         system_status = STATUS_IMU_ERR;
//         Serial.println("ERROR: IMU init failed!");
//     }

//     Serial.println("Calibrating IMU...");
//     delay(1000);

//     imu_calibrate();

//     Serial.println("IMU calibration complete.");
//     delay(1000);
//     // // Init BLE
//     // if (!ble_init(on_command))
//     // {
//     //     Serial.println("ERROR: BLE init failed!");
//     // }

//     // Serial.println("Setup complete. Waiting for connection...");
//     running = true;
// }

// void loop()
// {
//     /*****Comment from here for direct IMU data to Serial******/
//     // if (!ble_is_connected())
//     // {
//     //     delay(100);
//     //     return;
//     // }

//     // // Only send data when commanded
//     // if (!running && !send_once)
//     // {
//     //     delay(10);
//     //     return;
//     // }
//     /************To Here. Will run at 10 HZ**************************** */

//     // Read and process IMU
//     ImuData raw;
//     if (imu_read(raw))
//     {
//         ProcessedImu p_data = imu_process(raw);

//         // Build and send packet
//         // CapDataPacket pkt = build_packet(p_data);
//         // ble_send_data((uint8_t *)&pkt, sizeof(pkt));

//         if (running)
//         {
//             // Log at reduced rate for debugging (every ~1s)
//             static uint32_t last_log = 0;
//             if (millis() - last_log > 1000)
//             {
//                 Serial.printf("tilt=%.3f | ax=%.2f ay=%.2f az=%.2f m/s^2\n",
//                     p_data.bar_tilt / 1000.0f,
//                     p_data.accel_x / 100.0f,
//                     p_data.accel_y / 100.0f,
//                     p_data.accel_z / 100.0f);
//                 last_log = millis();
//             }
//         }
//     }  
    
//     delay(100);

//     // if (send_once)
//     // {
//     //     send_once = false;
//     // }

//     // // ~200 Hz sample rate when running
//     // if (running)
//     // {
//     //     delay(5);
//     // }
//     // else
//     // {
//     //     delay(100);
//     // }

//     //  digitalWrite(IMU_PIN_CS, HIGH);
// }
