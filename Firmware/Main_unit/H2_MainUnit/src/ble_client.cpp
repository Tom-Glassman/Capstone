#include "ble_client.h"
#include <Arduino.h>

static CapDataCallback data_callback = nullptr;
static CapConnection cap1;
// static CapConnection cap2;
static bool scanning = false;
static Cap1ClientCallbacks cap1Callbacks;
// static Cap2ClientCallbacks cap2Callbacks;
static ScanCallbacks scanCallbacks;

// Notification callbacks
static void cap1_notify_cb(NimBLERemoteCharacteristic *pChar, uint8_t *pData, size_t length, bool isNotify)
{
    if (data_callback && length > 0)
        data_callback(1, pData, (uint8_t)length);
}

// static void cap2_notify_cb(NimBLERemoteCharacteristic *pChar, uint8_t *pData, size_t length, bool isNotify)
// {
//     if (data_callback && length > 0)
//         data_callback(2, pData, (uint8_t)length);
// }

// Cap1ClientCallbacks (NimBLE v2.x signatures)
void Cap1ClientCallbacks::onConnect(NimBLEClient *pClient)
{
    cap1.connected = true;
    Serial.println("BLE Client: Cap 1 connected");
}

void Cap1ClientCallbacks::onDisconnect(NimBLEClient *pClient, int reason)
{
    cap1.connected = false;
    cap1.dataChar = nullptr;
    cap1.cmdChar = nullptr;
    Serial.printf("BLE Client: Cap 1 disconnected (reason: %d)\n", reason);
}

// // Cap2ClientCallbacks (NimBLE v2.x signatures)
// void Cap2ClientCallbacks::onConnect(NimBLEClient *pClient)
// {
//     cap2.connected = true;
//     Serial.println("BLE Client: Cap 2 connected");
// }
//
// void Cap2ClientCallbacks::onDisconnect(NimBLEClient *pClient, int reason)
// {
//     cap2.connected = false;
//     cap2.dataChar = nullptr;
//     cap2.cmdChar = nullptr;
//     Serial.printf("BLE Client: Cap 2 disconnected (reason: %d)\n", reason);
// }

// ScanCallbacks (NimBLE v2.x signatures)
void ScanCallbacks::onResult(const NimBLEAdvertisedDevice *advertisedDevice)
{
    std::string nameStr = advertisedDevice->getName();

    // Only log devices that have a name (skip unnamed devices to reduce noise)
    if (nameStr.length() > 0)
    {
        Serial.printf("BLE Scan: '%s' (%s)\n",
                      nameStr.c_str(),
                      advertisedDevice->getAddress().toString().c_str());
    }

    if (nameStr == CAP1_BLE_NAME && !cap1.connected && !cap1.found)
    {
        Serial.printf("BLE Scan: >>> Found Cap 1! (%s) <<<\n", advertisedDevice->getAddress().toString().c_str());
        cap1.address = advertisedDevice->getAddress();
        cap1.found = true;
        NimBLEDevice::getScan()->stop();
    }
    // else if (nameStr == CAP2_BLE_NAME && !cap2.connected && !cap2.found)
    // {
    //     Serial.printf("BLE Scan: >>> Found Cap 2! (%s) <<<\n", advertisedDevice->getAddress().toString().c_str());
    //     cap2.advDevice = const_cast<NimBLEAdvertisedDevice *>(advertisedDevice);
    //     cap2.found = true;
    // }
    //
    // if ((cap1.connected || cap1.found) && (cap2.connected || cap2.found))
    //     NimBLEDevice::getScan()->stop();
}

void ScanCallbacks::onScanEnd(const NimBLEScanResults &results, int reason)
{
    scanning = false;
    Serial.printf("BLE Scan: Complete (reason: %d, found: %d devices)\n", reason, results.getCount());
}

// Connect to a discovered Bar Cap
static bool connect_to_cap(CapConnection &cap, NimBLEClientCallbacks *callbacks,
                           void (*notify_cb)(NimBLERemoteCharacteristic *, uint8_t *, size_t, bool))
{
    if (cap.address.isNull()) return false;

    // Ensure scan is fully stopped before connecting
    NimBLEScan *pScan = NimBLEDevice::getScan();
    if (pScan->isScanning())
    {
        Serial.println("BLE Client: Stopping scan before connect...");
        pScan->stop();
    }
    // Wait for scan to fully stop (onScanEnd sets scanning = false)
    int waitCount = 0;
    while (scanning && waitCount < 20)
    {
        delay(50);
        waitCount++;
    }
    delay(200);  // Extra settle time for the radio

    // Pause peripheral advertising to free up the radio for connection
    NimBLEDevice::stopAdvertising();
    delay(50);

    Serial.printf("BLE Client: Connecting to %s at %s (type: %d)...\n",
                  cap.target_name,
                  cap.address.toString().c_str(),
                  cap.address.getType());

    if (!cap.client)
    {
        cap.client = NimBLEDevice::createClient();
        cap.client->setClientCallbacks(callbacks);
        cap.client->setConnectionParams(24, 48, 0, 600);  // Relaxed for cross-chip link
        cap.client->setConnectTimeout(10000);               // 10 seconds in ms
    }

    if (!cap.client->connect(cap.address, false))  // false = don't refresh services yet
    {
        int err = cap.client->getLastError();
        Serial.printf("BLE Client: Failed to connect to %s (err: %d)\n", cap.target_name, err);
        NimBLEDevice::startAdvertising();  // Resume peripheral advertising
        cap.found = false;
        return false;
    }
    // Resume peripheral advertising (dual-role: central + peripheral)
    NimBLEDevice::startAdvertising();

    // Force 1M PHY — original ESP32 only supports BLE 4.2 (1M PHY)
    if (cap.client->updatePhy(BLE_GAP_LE_PHY_1M_MASK, BLE_GAP_LE_PHY_1M_MASK, 0))
    {
        Serial.println("BLE Client: PHY set to 1M");
    }

    NimBLERemoteService *pService = cap.client->getService(CAP_SERVICE_UUID);
    if (!pService)
    {
        Serial.printf("BLE Client: Service not found on %s\n", cap.target_name);
        cap.client->disconnect();
        cap.found = false;
        return false;
    }

    cap.dataChar = pService->getCharacteristic(CAP_DATA_CHAR_UUID);
    if (cap.dataChar && cap.dataChar->canNotify())
        cap.dataChar->subscribe(true, notify_cb);

    cap.cmdChar = pService->getCharacteristic(CAP_CMD_CHAR_UUID);

    cap.found = false;
    Serial.printf("BLE Client: %s connection %s\n", cap.target_name, cap.connected ? "OK" : "FAILED");
    return cap.connected;
}

// Public API
bool ble_client_init(CapDataCallback on_cap_data)
{
    data_callback = on_cap_data;

    cap1.cap_id = 1;
    cap1.target_name = CAP1_BLE_NAME;
    // cap2.cap_id = 2;
    // cap2.target_name = CAP2_BLE_NAME;

    NimBLEScan *pScan = NimBLEDevice::getScan();
    pScan->setScanCallbacks(&scanCallbacks);
    pScan->setActiveScan(true);
    pScan->setInterval(100);
    pScan->setWindow(99);
    pScan->setDuplicateFilter(true);

    Serial.println("BLE Client: Scan initialized");
    return true;
}

bool ble_client_cap1_connected() { return cap1.connected; }
bool ble_client_cap2_connected() { return false; /* cap2 disabled */ }

bool ble_client_send_cmd_cap1(uint8_t cmd)
{
    if (!cap1.connected || !cap1.cmdChar) return false;
    cap1.cmdChar->writeValue(&cmd, 1, false);
    return true;
}

bool ble_client_send_cmd_cap2(uint8_t cmd)
{
    // Cap2 disabled
    // if (!cap2.connected || !cap2.cmdChar) return false;
    // cap2.cmdChar->writeValue(&cmd, 1, false);
    return false;
}

void ble_client_update()
{
    if (cap1.found && !cap1.connected)
    {
        connect_to_cap(cap1, &cap1Callbacks, cap1_notify_cb);
        return;  // Don't start a new scan in the same cycle
    }
    // if (cap2.found && !cap2.connected)
    //     connect_to_cap(cap2, &cap2Callbacks, cap2_notify_cb);

    if (!cap1.connected && !cap1.found && !scanning)
    {
        scanning = true;
        NimBLEDevice::getScan()->start(5, false, true);
    }
}
