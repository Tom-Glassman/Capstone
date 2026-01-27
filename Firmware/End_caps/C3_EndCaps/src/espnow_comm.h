#ifndef ESPNOW_COMM_H
#define ESPNOW_COMM_H

#include <Arduino.h>
#include <esp_now.h>
#include <WiFi.h>

namespace DeviceCode
{
    constexpr uint8_t BOTH_CAPS    = 0x01;
    constexpr uint8_t CAP_1        = 0x02;
    constexpr uint8_t CAP_2        = 0x03;
    constexpr uint8_t BODY_UNIT    = 0x04;
    constexpr uint8_t MAIN_UNIT    = 0x05;
    constexpr uint8_t WHOLE_SYSTEM = 0x07;

    constexpr uint8_t SHIFT = 4;
    constexpr uint8_t MASK  = 0x70;
}

namespace CommandCode
{
    constexpr uint8_t CONNECTION_TEST = 0x00;
    constexpr uint8_t PING            = 0x03;
    constexpr uint8_t RUN             = 0x0A;
    constexpr uint8_t STOP            = 0x0B;

    constexpr uint8_t MASK = 0x0F;
}

namespace StatusCode
{
    constexpr uint8_t OK          = 0x00;
    constexpr uint8_t DC_C1       = 0x01;
    constexpr uint8_t DC_C2       = 0x02;
    constexpr uint8_t DC_BODY_SYS = 0x03;
    constexpr uint8_t NR_C1       = 0x04;
    constexpr uint8_t NR_C2       = 0x05;
    constexpr uint8_t NR_BODY_SYS = 0x06;
}

namespace ESPNowConfig
{
    constexpr uint8_t CHANNEL          = 1;
    constexpr uint8_t MAC_LENGTH       = 6;
    constexpr size_t  MAX_PAYLOAD_SIZE = 250;
}

struct ParsedCommand
{
    uint8_t device_code;
    uint8_t command_code;
    uint8_t raw;
};

struct __attribute__((packed)) BarCapData
{
    uint32_t time_ms;
    uint8_t  cap_id;
    int16_t  bar_tilt;
    int16_t  vert_accel;
    int16_t  horiz_accel;
    uint8_t  status;
};

enum class CommState : uint8_t
{
    UNINITIALIZED,
    IDLE,
    STREAMING
};

enum class SendResult : uint8_t
{
    SUCCESS,
    FAILED,
    NOT_INITIALIZED,
    PEER_NOT_FOUND
};

using CommandCallback      = void (*)(ParsedCommand cmd);
using SendCompleteCallback = void (*)(bool success);

class ESPNowComm
{
public:
    explicit ESPNowComm(uint8_t cap_id);
    ~ESPNowComm();

    bool init();
    void setMainUnitMAC(const uint8_t* mac);
    bool addPeer();

    void setCommandCallback(CommandCallback callback);
    void setSendCompleteCallback(SendCompleteCallback callback);

    SendResult sendData(const BarCapData& data);
    SendResult sendData(uint32_t time_ms, 
                        int16_t tilt, 
                        int16_t vert_accel,
                        int16_t horiz_accel, 
                        uint8_t status);

    CommState getState() const;
    void setState(CommState state);
    bool isReady() const;

    static ParsedCommand parseCommand(uint8_t raw_cmd);
    bool isCommandForMe(const ParsedCommand& cmd) const;

    void getMyMAC(uint8_t* mac_out) const;
    uint8_t getCapId() const;

private:
    static void onDataSentStatic(const uint8_t* mac_addr, 
                                  esp_now_send_status_t status);
    static void onDataReceivedStatic(const esp_now_recv_info_t* info,
                                      const uint8_t* data, 
                                      int data_len);

    void handleReceived(const uint8_t* sender_mac, 
                        const uint8_t* data, 
                        int len);
    void handleSendResult(bool success);

    uint8_t m_cap_id;
    uint8_t m_main_unit_mac[6] = {0};
    
    CommState m_state     = CommState::UNINITIALIZED;
    bool      m_peer_added = false;

    CommandCallback      m_command_callback       = nullptr;
    SendCompleteCallback m_send_complete_callback = nullptr;

    static ESPNowComm* s_instance;
};

#endif // ESPNOW_COMM_H