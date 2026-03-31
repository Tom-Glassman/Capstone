#ifndef ADS1299_H
#define ADS1299_H

#include <cstdint>

<<<<<<< HEAD
// SPI Pins. Set with the actual pins being used 
=======
// SPI Pins 
>>>>>>> embedded-ml-dev
#define ADS_SCLK_PIN    4
#define ADS_MISO_PIN    5
#define ADS_MOSI_PIN    6
#define ADS_CS_PIN      7
#define ADS_DRDY_PIN    8
#define ADS_RESET_PIN   9

#define ADS_SPI_SPEED   2000000  // 2 MHz

// Commands
#define ADS_CMD_SDATAC  0x11     // Stop continuous read
#define ADS_CMD_RREG    0x20     // Read register: 0x20 | addr

// ID Register
#define ADS_REG_ID          0x00
#define ADS1299_ID_MASK     0x1F  
#define ADS1299_6_ID        0x1D  

bool ads1299_init();
uint8_t ads1299_read_reg(uint8_t addr);
uint8_t ads1299_get_id();

#endif
