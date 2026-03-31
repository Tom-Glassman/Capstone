#include "ads1299.h"
#include <SPI.h>
#include <Arduino.h>

static uint8_t num_channels = 6;

static uint8_t spi_transfer_byte(uint8_t tx)
{
    return SPI.transfer(tx);
}

static void send_command(uint8_t cmd)
{
    digitalWrite(ADS_PIN_CS, LOW);
    spi_transfer_byte(cmd);

    digitalWrite(ADS_PIN_CS, HIGH);
    delayMicroseconds(4);
}

static uint8_t read_register(uint8_t addr)
{
    digitalWrite(ADS_PIN_CS, LOW);
    spi_transfer_byte(ADS1299_RREG | (addr & 0x1F));

    delayMicroseconds(4);

    spi_transfer_byte(0x00);

    delayMicroseconds(4);

    uint8_t val = spi_transfer_byte(0x00);
    digitalWrite(ADS_PIN_CS, HIGH);

    return val;
}

static void write_register(uint8_t addr, uint8_t value)
{
    digitalWrite(ADS_PIN_CS, LOW);
    spi_transfer_byte(ADS1299_WREG | (addr & 0x1F));

    delayMicroseconds(4);

    spi_transfer_byte(0x00);

    delayMicroseconds(4);

    spi_transfer_byte(value);
    digitalWrite(ADS_PIN_CS, HIGH);
}

static int32_t convert_24_to_32(uint8_t msb, uint8_t mid, uint8_t lsb)
{
    int32_t val = ((int32_t)msb << 16) | ((int32_t)mid << 8) | (int32_t)lsb;
    if (val & 0x800000) val |= 0xFF000000;
    return val;
}

void ads1299_init_hardware()
{
    pinMode(ADS_PIN_CS, OUTPUT);
    pinMode(ADS_PIN_DRDY, INPUT);

    digitalWrite(ADS_PIN_CS, HIGH);

    SPI.begin(ADS_PIN_SCLK, ADS_PIN_MISO, ADS_PIN_MOSI);
    SPI.beginTransaction(SPISettings(2000000, MSBFIRST, SPI_MODE1));
}

bool ads1299_begin()
{
    delay(200);

    // Exit RDATAC so we can access registers
    send_command(ADS1299_SDATAC);

    // Verify device ID
    uint8_t id = read_register(ADS1299_REG_ID);
    if (((id >> 2) & 0x03) != 0x03)
        return false;

    // CONFIG1: 250 SPS sample rate (0x96 = high-res mode, 250 SPS)
    write_register(ADS1299_REG_CONFIG1, 0x96);

    // CONFIG2: default test signals off (0xC0)
    write_register(ADS1299_REG_CONFIG2, 0xC0);

    // CONFIG3: Enable internal reference buffer + bias (PD_REFBUF=1, BIAS_MEAS=0, BIASREF_INT=1, PD_BIAS=1)
    write_register(ADS1299_REG_CONFIG3, 0xEC);
    delay(150);  // Reference settling time

    // Config channel Gain. 
    // 0x00 = 1x, 0x10 = 2x, 0x20 = 4x, 0x30 = 6x, 0x40 = 8x, 0x50 = 12x, 0x60 = 24x
    for (uint8_t ch = 0; ch < num_channels; ch++)
    {
        write_register(0x05 + ch, 0x00);  // CH1SET is at 0x05
    }

    // Enable SRB1 as reference for all negative inputs (common for monopolar EMG)
    // MISC1 register (0x15): SRB1=1
    write_register(0x15, 0x20);

    Serial.printf("ADS1299: %d channels configured, gain=24x, 250 SPS\n", num_channels);

    // Start streaming
    send_command(ADS1299_RDATAC);
    send_command(ADS1299_START);

    return true;
}

bool ads1299_data_ready()
{
    return digitalRead(ADS_PIN_DRDY) == LOW;
}

ADS1299_Frame ads1299_read_frame()
{
    ADS1299_Frame frame = {};

    // Wait for DRDY
    for (uint32_t i = 0; !ads1299_data_ready(); i++) 
    {
        delayMicroseconds(100);
        if (i >= 10000) 
        {  // ~1 second timeout
            frame.valid = false;
            return frame;
        }
    }

    // Read the frame
    uint8_t rx[ADS1299_FRAME_SIZE] = {};

    digitalWrite(ADS_PIN_CS, LOW);
    for (int i = 0; i < ADS1299_FRAME_SIZE; i++) 
    {
        rx[i] = spi_transfer_byte(0x00);
    }
    digitalWrite(ADS_PIN_CS, HIGH);

    // Parse status
    frame.status = ((uint32_t)rx[0] << 16) | ((uint32_t)rx[1] << 8) | (uint32_t)rx[2];

    // Parse channels
    frame.num_channels = num_channels;
    for (int ch = 0; ch < 8; ch++) 
    {
        int off = 3 + ch * 3;
        frame.channel[ch] = (ch < num_channels) ? convert_24_to_32(rx[off], rx[off + 1], rx[off + 2]) : 0;
    }

    frame.valid = true;
    return frame;
}

uint8_t ads1299_read_register(uint8_t addr)
{
    return read_register(addr);
}