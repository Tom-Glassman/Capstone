    #include "ble_server.h"
    #include "config.h"
    #include <NimBLEDevice.h>
    #include <Arduino.h>

    static NimBLEServer *pServer = nullptr;
    static NimBLECharacteristic *pAppDataChar = nullptr;
    static NimBLECharacteristic *pAppCmdChar = nullptr;
    static bool app_connected = false;
    static AppCmdCallback app_cmd_callback = nullptr;

    // --- Connection callbacks (NimBLE v2.x signatures) ---
    class AppServerCallbacks : public NimBLEServerCallbacks
    {
        void onConnect(NimBLEServer *s, NimBLEConnInfo &connInfo) override
        {
            app_connected = true;
            Serial.println("BLE Server: App connected");
            // Allow additional connections (for multi-role)
            NimBLEDevice::startAdvertising();
        }
        void onDisconnect(NimBLEServer *s, NimBLEConnInfo &connInfo, int reason) override
        {
            app_connected = false;
            Serial.printf("BLE Server: App disconnected (reason: %d)\n", reason);
            NimBLEDevice::startAdvertising();
        }
    };

    // --- Command write callback (App -> Main Unit) (NimBLE v2.x signature) ---
    class AppCmdCallbacks : public NimBLECharacteristicCallbacks
    {
        void onWrite(NimBLECharacteristic *pChar, NimBLEConnInfo &connInfo) override
        {
            std::string val = pChar->getValue();
            Serial.printf("BLE Server: Received %d bytes: ", val.length());
            for (size_t i = 0; i < val.length(); i++)
            {
                Serial.printf("%02X ", (uint8_t)val[i]);
            }
            Serial.println();

            // ADD THIS — actually process the command
            if (val.length() >= 1 && app_cmd_callback)
            {
                app_cmd_callback((uint8_t)val[0]);
            }
        }
    };

    bool ble_server_init(AppCmdCallback on_app_command)
    {
        app_cmd_callback = on_app_command;

        // Initialize the NimBLE stack (must be done once, before client init)
        NimBLEDevice::init(BLE_DEVICE_NAME);
        NimBLEDevice::setPower(ESP_PWR_LVL_P9);
        NimBLEDevice::setMTU(128);

        // Create server
        pServer = NimBLEDevice::createServer();
        if (!pServer)
        {
            Serial.println("BLE Server: Server creation failed!");
            return false;
        }
        pServer->setCallbacks(new AppServerCallbacks());

        // Create the App-facing service
        NimBLEService *pService = pServer->createService(APP_SERVICE_UUID);
        if (!pService)
        {
            Serial.println("BLE Server: Service creation failed!");
            return false;
        }

        // Data characteristic (Main Unit -> App): read + notify
        pAppDataChar = pService->createCharacteristic(
            APP_DATA_CHAR_UUID,
            NIMBLE_PROPERTY::READ | NIMBLE_PROPERTY::NOTIFY);
        if (!pAppDataChar)
        {
            Serial.println("BLE Server: Data characteristic creation failed!");
            return false;
        }

        // Command characteristic (App -> Main Unit): write
        pAppCmdChar = pService->createCharacteristic(
            APP_CMD_CHAR_UUID,
            NIMBLE_PROPERTY::WRITE_NR);
        if (!pAppCmdChar)
        {
            Serial.println("BLE Server: Command characteristic creation failed!");
            return false;
        }
        pAppCmdChar->setCallbacks(new AppCmdCallbacks());

        pService->start();

        // Start advertising
        NimBLEAdvertising *pAdv = NimBLEDevice::getAdvertising();
        pAdv->addServiceUUID(APP_SERVICE_UUID);
        pAdv->setName(BLE_DEVICE_NAME);
        pAdv->start();

        Serial.printf("BLE Server: Advertising as '%s'\n", BLE_DEVICE_NAME);
        return true;
    }

    bool ble_server_app_connected()
    {
        return app_connected;
    }

    bool ble_server_send_data(const uint8_t *data, uint8_t len)
    {
        if (!app_connected || !pAppDataChar) return false;
        pAppDataChar->setValue(data, len);
        pAppDataChar->notify();
        return true;
    }