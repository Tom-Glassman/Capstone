#include "bluetooth_comm.h"
#include "config.h"
#include <NimBLEDevice.h>
#include <Arduino.h>

static NimBLEServer *pServer = nullptr;
static NimBLECharacteristic *pDataChar = nullptr;
static NimBLECharacteristic *pCmdChar = nullptr;
static bool connected = false;
static CmdCallback cmd_callback = nullptr;

// Connection callbacks (NimBLE v2.x signatures)
class ServerCallbacks : public NimBLEServerCallbacks
{
    void onConnect(NimBLEServer *s, NimBLEConnInfo &connInfo) override
    {
        connected = true;
        Serial.println("BLE: Client connected");
    }
    void onDisconnect(NimBLEServer *s, NimBLEConnInfo &connInfo, int reason) override
    {
        connected = false;
        Serial.printf("BLE: Client disconnected (reason: %d)\n", reason);
        NimBLEDevice::startAdvertising();
    }
};

// Command write callback (NimBLE v2.x signature)
class CmdCharCallbacks : public NimBLECharacteristicCallbacks
{
    void onWrite(NimBLECharacteristic *pChar, NimBLEConnInfo &connInfo) override
    {
        std::string val = pChar->getValue();
        if (val.length() >= 1 && cmd_callback)
        {
            Serial.printf("BLE: Received command byte: 0x%02X\n", (uint8_t)val[0]);
            cmd_callback((uint8_t)val[0]);
        }
    }
};

bool ble_init(CmdCallback on_command)
{
    cmd_callback = on_command;

    char name[16];
    snprintf(name, sizeof(name), "%s_%d", BLE_DEVICE_NAME, CAP_ID);

    NimBLEDevice::init(name);
    NimBLEDevice::setPower(ESP_PWR_LVL_P9);

    pServer = NimBLEDevice::createServer();
    if (!pServer) { Serial.println("BLE: Server creation failed!"); return false; }
    pServer->setCallbacks(new ServerCallbacks());

    NimBLEService *pService = pServer->createService(DATA_SERVICE_UUID);
    if (!pService) { Serial.println("BLE: Service creation failed!"); return false; }

    pDataChar = pService->createCharacteristic(
        DATA_CHAR_UUID,
        NIMBLE_PROPERTY::READ | NIMBLE_PROPERTY::NOTIFY
    );
    if (!pDataChar) { Serial.println("BLE: Data char creation failed!"); return false; }

    pCmdChar = pService->createCharacteristic(
        CMD_CHAR_UUID,
        NIMBLE_PROPERTY::WRITE
    );
    if (!pCmdChar) { Serial.println("BLE: Cmd char creation failed!"); return false; }
    pCmdChar->setCallbacks(new CmdCharCallbacks());

    pService->start();

    NimBLEAdvertising *pAdv = NimBLEDevice::getAdvertising();
    pAdv->addServiceUUID(DATA_SERVICE_UUID);
    pAdv->setName(name);
    pAdv->setMinInterval(32);   // 20ms (32 * 0.625ms) — fast advertising
    pAdv->setMaxInterval(64);   // 40ms — improves connection reliability
    pAdv->enableScanResponse(true);
    pAdv->start();

    Serial.printf("BLE: Advertising as '%s'\n", name);
    return true;
}

bool ble_is_connected()
{
    return connected;
}

bool ble_send_data(const uint8_t *data, uint8_t len)
{
    if (!connected || !pDataChar) return false;
    pDataChar->setValue(data, len);
    pDataChar->notify();
    return true;
}
