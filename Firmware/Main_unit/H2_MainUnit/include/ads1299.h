#ifndef ADS1299_H
#define ADS1299_H

#include <cstdint>
#include "config.h"

// SPI Command Definitions
#define ADS1299_WAKEUP 0x02
#define ADS1299_STANDBY 0x04
#define ADS1299_RESET 0x06
#define ADS1299_START 0x08
#define ADS1299_STOP 0x0A

// SPI Data Read Commands
#define ADS1299_RDATAC 0x10
#define ADS1299_SDATAC 0x11
#define ADS1299_RDATA 0x12

// Register Assignments
#define ADS1299_REG_ID 0x00
#define ADS1299_REG_CONFIG1 0x01
#define ADS1299_REG_CONFIG2 0x02
#define ADS1299_REG_CONFIG3 0x03

// Register Read/Write Commands
#define ADS1299_RREG 0x20
#define ADS1299_WREG 0x40

#define ADS1299_FRAME_SIZE 27 // 3 status bytes + 8 channels * 3 bytes each

struct ADS1299_Frame
{
    uint32_t status;
    int32_t channel[8];
    uint8_t num_channels;
    bool valid;
};

void ads1299_init_hardware();
bool ads1299_begin();
bool ads1299_data_ready();
ADS1299_Frame ads1299_read_frame();
uint8_t ads1299_read_register(uint8_t addr);

#endif // ADS1299_H

