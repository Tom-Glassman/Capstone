#include <Arduino.h>
#include "ads1299.h"

void setup()
{
    Serial.begin(115200);
    delay(1000);
    Serial.println("\n=== ADS1299-6 SPI Test ===");

    if (ads1299_init())
        Serial.println("ADS1299-6 found");
    else
        Serial.println("ADS1299-6 not found");
}

void loop()
{
    delay(5000);
    Serial.printf("ID: 0x%02X\n", ads1299_get_id());
}
