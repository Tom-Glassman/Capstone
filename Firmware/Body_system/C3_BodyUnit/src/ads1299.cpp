#include "ads1299.h"
#include <SPI.h>
#include <Arduino.h>

static SPIClass *spi = nullptr;
static SPISettings spi_settings(ADS_SPI_SPEED, MSBFIRST, SPI_MODE1);

uint8_t ads1299_read_reg(uint8_t addr)
{
    uint8_t result;
    digitalWrite(ADS_CS_PIN, LOW);
    spi->beginTransaction(spi_settings);
    spi->transfer(ADS_CMD_RREG | (addr & 0x1F));  // opcode: read register
    spi->transfer(0x00);                            // read 1 register
    result = spi->transfer(0x00);                   // get the value
    spi->endTransaction();
    digitalWrite(ADS_CS_PIN, HIGH);
    return result;
}

uint8_t ads1299_get_id()
{
    return ads1299_read_reg(ADS_REG_ID);
}

bool ads1299_init()
{
    pinMode(ADS_CS_PIN, OUTPUT);
    pinMode(ADS_DRDY_PIN, INPUT);
    pinMode(ADS_RESET_PIN, OUTPUT);

    digitalWrite(ADS_CS_PIN, HIGH);
    digitalWrite(ADS_RESET_PIN, HIGH);

    spi = new SPIClass(HSPI);
    spi->begin(ADS_SCLK_PIN, ADS_MISO_PIN, ADS_MOSI_PIN, ADS_CS_PIN);

    // Hardware reset
    digitalWrite(ADS_RESET_PIN, LOW);
    delayMicroseconds(10);
    digitalWrite(ADS_RESET_PIN, HIGH);
    delay(1);

    // Stop continuous read mode so we can access registers
    digitalWrite(ADS_CS_PIN, LOW);
    spi->beginTransaction(spi_settings);
    spi->transfer(ADS_CMD_SDATAC);
    spi->endTransaction();
    digitalWrite(ADS_CS_PIN, HIGH);
    delayMicroseconds(4);

    // Check ID
    uint8_t id = ads1299_get_id();
    Serial.printf("ADS1299 ID: 0x%02X\n", id);

    return (id & ADS1299_ID_MASK) == ADS1299_6_ID;
}
