#include "ble_client.h"
#include "config.h"
#include <NimBLEDevice.h>
#include <Arduino.h>

// --- Internal State ---
static CapDataCallback data_callback = nullptr;

// Per-cap connection state
struct CapConnection
{
    NimBLEClient *client = nullptr;
    NimBLERemoteCharacteristic *dataChar = nullptr;
    NimBLERemoteCharacteristic *cmdChar = nullptr;
    bool connected = false;
    bool found = false;
    NimBLEAdvertisedDevice *advDevice = nullptr;
    uint8_t cap_id;
    const char *target_name;
};

static CapConnection cap1;
static CapConnection cap2;
static bool scanning = false;

// Forward declarations
static bool connect_to_cap(CapConnection &cap);

// --- Notification callback ---
// Called when a Bar Cap sends data via BLE notify
static void cap1_notify_cb(NimBLERemoteCharacteristic *pChar,
                           uint8_t *pData, size_t length, bool isNotify)
{
    if (data_callback && length > 0)
    {
        data_callback(1, pData, (uint8_t)length);
    }
}

static void cap2_notify_cb(NimBLERemoteCharacteristic *pChar,
                           uint8_t *pData, size_t length, bool isNotify)
{
    if (data_callback && length > 0)
    {
        data_callback(2, pData, (uint8_t)length);
    }
}

// --- Client callbacks ---
class Cap1ClientCallbacks : public NimBLEClientCallbacks
{
    void onConnect(NimBLEClient *pClient) override
    {
        cap1.connected = true;
        Serial.println("BLE Client: Cap 1 connected");
    }
    void onDisconnect(NimBLEClient *pClient) override
    {
        cap1.connected = false;
        cap1.dataChar = nullptr;
        cap1.cmdChar = nullptr;
        Serial.println("BLE Client: Cap 1 disconnected");
    }
};

class Cap2ClientCallbacks : public NimBLEClientCallbacks
{
    void onConnect(NimBLEClient *pClient) override
    {
        cap2.connected = true;
        Serial.println("BLE Client: Cap 2 connected");
    }
    void onDisconnect(NimBLEClient *pClient) override
    {
        cap2.connected = false;
        cap2.dataChar = nullptr;
        cap2.cmdChar = nullptr;
        Serial.println("BLE Client: Cap 2 disconnected");
    }
};

static Cap1ClientCallbacks cap1Callbacks;
static Cap2ClientCallbacks cap2Callbacks;

// --- Scan callbacks ---
class ScanCallbacks : public NimBLEScanCallbacks
{
    void onResult(NimBLEAdvertisedDevice *advertisedDevice) override
    {
        String name = String(advertisedDevice->getName().c_str());

        if (name == CAP1_BLE_NAME && !cap1.connected && !cap1.found)
        {
            Serial.printf("BLE Scan: Found Cap 1 (%s)\n",
                          advertisedDevice->getAddress().toString().c_str());
            cap1.advDevice = advertisedDevice;
            cap1.found = true;
        }
        else if (name == CAP2_BLE_NAME && !cap2.connected && !cap2.found)
        {
            Serial.printf("BLE Scan: Found Cap 2 (%s)\n",
                          advertisedDevice->getAddress().toString().c_str());
            cap2.advDevice = advertisedDevice;
            cap2.found = true;
        }

        // Stop scanning if both found
        if ((cap1.connected || cap1.found) && (cap2.connected || cap2.found))
        {
            NimBLEDevice::getScan()->stop();
        }
    }

    void onScanEnd(NimBLEScanResults results) override
    {
        scanning = false;
        Serial.println("BLE Scan: Complete");
    }
};

static ScanCallbacks scanCallbacks;

// --- Connect to a discovered Bar Cap ---
static bool connect_to_cap(CapConnection &cap,
                           NimBLEClientCallbacks *callbacks,
                           void (*notify_cb)(NimBLERemoteCharacteristic *,
                                             uint8_t *, size_t, bool))
{
    if (!cap.advDevice) return false;

    Serial.printf("BLE Client: Connecting to %s...\n", cap.target_name);

    if (!cap.client)
    {
        cap.client = NimBLEDevice::createClient();
        cap.client->setCallbacks(callbacks);
        cap.client->setConnectionParams(12, 12, 0, 400);
        cap.client->setConnectTimeout(5);
    }

    if (!cap.client->connect(cap.advDevice))
    {
        Serial.printf("BLE Client: Failed to connect to %s\n", cap.target_name);
        cap.found = false;
        return false;
    }

    // Discover the data service
    NimBLERemoteService *pService = cap.client->getService(CAP_SERVICE_UUID);
    if (!pService)
    {
        Serial.printf("BLE Client: Service not found on %s\n", cap.target_name);
        cap.client->disconnect();
        cap.found = false;
        return false;
    }

    // Get data characteristic and subscribe to notifications
    cap.dataChar = pService->getCharacteristic(CAP_DATA_CHAR_UUID);
    if (cap.dataChar && cap.dataChar->canNotify())
    {
        cap.dataChar->subscribe(true, notify_cb);
        Serial.printf("BLE Client: Subscribed to %s data notifications\n", cap.target_name);
    }
    else
    {
        Serial.printf("BLE Client: Data characteristic issue on %s\n", cap.target_name);
    }

    // Get command characteristic
    cap.cmdChar = pService->getCharacteristic(CAP_CMD_CHAR_UUID);
    if (!cap.cmdChar)
    {
        Serial.printf("BLE Client: Command characteristic not found on %s\n", cap.target_name);
    }

    cap.found = false;  // Reset found flag
    return cap.connected;
}

// --- Public API ---

bool ble_client_init(CapDataCallback on_cap_data)
{
    data_callback = on_cap_data;

    cap1.cap_id = 1;
    cap1.target_name = CAP1_BLE_NAME;
    cap2.cap_id = 2;
    cap2.target_name = CAP2_BLE_NAME;

    // NimBLEDevice::init() should already be called by ble_server before this
    // Configure scanning
    NimBLEScan *pScan = NimBLEDevice::getScan();
    pScan->setScanCallbacks(&scanCallbacks);
    pScan->setActiveScan(true);
    pScan->setInterval(100);
    pScan->setWindow(99);

    Serial.println("BLE Client: Initialized");
    return true;
}

bool ble_client_cap1_connected()
{
    return cap1.connected;
}

bool ble_client_cap2_connected()
{
    return cap2.connected;
}

bool ble_client_send_cmd_cap1(uint8_t cmd)
{
    if (!cap1.connected || !cap1.cmdChar) return false;
    cap1.cmdChar->writeValue(&cmd, 1, false);
    return true;
}

bool ble_client_send_cmd_cap2(uint8_t cmd)
{
    if (!cap2.connected || !cap2.cmdChar) return false;
    cap2.cmdChar->writeValue(&cmd, 1, false);
    return true;
}

void ble_client_update()
{
    // Try to connect to any discovered but unconnected caps
    if (cap1.found && !cap1.connected)
    {
        connect_to_cap(cap1, &cap1Callbacks, cap1_notify_cb);
    }
    if (cap2.found && !cap2.connected)
    {
        connect_to_cap(cap2, &cap2Callbacks, cap2_notify_cb);
    }

    // Start scanning if either cap is disconnected and we're not already scanning
    if ((!cap1.connected || !cap2.connected) && !scanning)
    {
        scanning = true;
        NimBLEDevice::getScan()->start(5, false);  // 5 second scan
    }
}
