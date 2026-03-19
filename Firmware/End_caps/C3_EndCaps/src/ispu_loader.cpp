#include "ispu_loader.h"
#include "ispu_conf.h"
#include "imu_sensor.h"
#include <Arduino.h>
#include <string.h>

bool ispu_load() {
    const struct mems_conf_op *ops = ispu_conf_confs[0].list;  // point to array
    uint32_t len = ispu_conf_confs[0].len;                     // how many entries

    Serial.println("ISPU load starting...");

    for (uint32_t i = 0; i < len; i++) {       // iterate
        switch (ops[i].type) {
            case MEMS_CONF_OP_TYPE_WRITE:
                i2c_write_reg(ops[i].address, ops[i].data);  // write over I2C
                break;
            case MEMS_CONF_OP_TYPE_DELAY:
                delay(ops[i].data);                           // wait
                break;
            case MEMS_CONF_OP_TYPE_POLL_SET:
                while ((i2c_read_reg(ops[i].address) & ops[i].data) != ops[i].data) {
                    delay(1);                                  // wait for bits to set
                }
                break;
            case MEMS_CONF_OP_TYPE_POLL_RESET:
                while ((i2c_read_reg(ops[i].address) & ops[i].data) != 0) {
                    delay(1);                                  // wait for bits to clear
                }
                break;
        }
    }

    Serial.printf("ISPU load complete. %d operations executed.\n", len);
    return true;
}

IspuOutput ispu_read_output() {
    uint8_t buf[16];
    
    // switch to ISPU output page
    i2c_write_reg(0x01, 0x80);
    
    // read 16 bytes of DOUT registers starting at 0x10
    i2c_read_bytes(0x10, buf, 16);
    
    // switch back to normal page
    i2c_write_reg(0x01, 0x00);
    
    IspuOutput out;
    out.accel_x = (int16_t)(buf[0] | (buf[1] << 8));
    out.accel_y = (int16_t)(buf[2] | (buf[3] << 8));
    out.accel_z = (int16_t)(buf[4] | (buf[5] << 8));
    out.gyro_x  = (int16_t)(buf[6] | (buf[7] << 8));
    out.gyro_y  = (int16_t)(buf[8] | (buf[9] << 8));
    out.gyro_z  = (int16_t)(buf[10] | (buf[11] << 8));
    out.tick    = (uint32_t)(buf[12] | (buf[13] << 8) | (buf[14] << 16) | (buf[15] << 24));
    
    return out;
}