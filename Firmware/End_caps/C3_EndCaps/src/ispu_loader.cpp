#include "ispu_loader.h"
#include "ispu_conf.h"
#include "imu_sensor.h"
#include <Arduino.h>
#include <string.h>

// DOUT register base address on ISPU page (0x80)
// DOUT_00 = 0x10, DOUT_01 = 0x12, DOUT_02 = 0x14, ...
// DOUT_N = 0x10 + (N * 2)

bool ispu_load() {
    const struct mems_conf_op *ops = ispu_conf_confs[0].list;
    uint32_t len = ispu_conf_confs[0].len;

    Serial.println("ISPU load starting...");

    for (uint32_t i = 0; i < len; i++) {
        switch (ops[i].type) {
            case MEMS_CONF_OP_TYPE_WRITE:
                i2c_write_reg(ops[i].address, ops[i].data);
                break;
            case MEMS_CONF_OP_TYPE_DELAY:
                delay(ops[i].data);
                break;
            case MEMS_CONF_OP_TYPE_POLL_SET:
                while ((i2c_read_reg(ops[i].address) & ops[i].data) != ops[i].data) {
                    delay(1);
                }
                break;
            case MEMS_CONF_OP_TYPE_POLL_RESET:
                while ((i2c_read_reg(ops[i].address) & ops[i].data) != 0) {
                    delay(1);
                }
                break;
        }
    }

    Serial.printf("ISPU load complete. %d operations executed.\n", len);
    return true;
}

IspuOutput ispu_read_output() {
    uint8_t buf[16];

    i2c_write_reg(0x01, 0x80);
    i2c_read_bytes(0x10, buf, 16);  // DOUT_00 through DOUT_06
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

IspuPhase ispu_read_phase() {
    uint8_t buf[4];

    i2c_write_reg(0x01, 0x80);
    // DOUT_08 = 0x10 + (8 * 2) = 0x20
    i2c_read_bytes(0x20, buf, 4);   // DOUT_08 (phase) + DOUT_09 (rep_count)
    i2c_write_reg(0x01, 0x00);

    IspuPhase ph;
    ph.phase     = (uint8_t)buf[0];
    ph.rep_count = (uint16_t)(buf[2] | (buf[3] << 8));

    return ph;
}

IspuRepMeta ispu_read_rep_meta() {
    uint8_t buf[20];

    i2c_write_reg(0x01, 0x80);
    // DOUT_10 = 0x10 + (10 * 2) = 0x24
    i2c_read_bytes(0x24, buf, 20);  // DOUT_10 through DOUT_14
    i2c_write_reg(0x01, 0x00);

    IspuRepMeta meta;
    meta.tick_rep_start = (uint32_t)(buf[0]  | (buf[1]  << 8) | (buf[2]  << 16) | (buf[3]  << 24));
    meta.tick_pause     = (uint32_t)(buf[4]  | (buf[5]  << 8) | (buf[6]  << 16) | (buf[7]  << 24));
    meta.tick_ascent    = (uint32_t)(buf[8]  | (buf[9]  << 8) | (buf[10] << 16) | (buf[11] << 24));
    meta.tick_rep_end   = (uint32_t)(buf[12] | (buf[13] << 8) | (buf[14] << 16) | (buf[15] << 24));

    uint16_t flag = (uint16_t)(buf[16] | (buf[17] << 8));
    meta.rep_complete = (flag == 1);

    // Read rep_count from DOUT_09
    i2c_write_reg(0x01, 0x80);
    uint8_t rc[2];
    i2c_read_bytes(0x22, rc, 2);    // DOUT_09
    i2c_write_reg(0x01, 0x00);

    meta.rep_count = (uint16_t)(rc[0] | (rc[1] << 8));

    // Auto-clear the flag if set
    if (meta.rep_complete) {
        ispu_clear_rep_flag();
    }

    return meta;
}

void ispu_clear_rep_flag() {
    i2c_write_reg(0x01, 0x80);
    // DOUT_14 = 0x10 + (14 * 2) = 0x2C
    i2c_write_reg(0x2C, 0x00);
    i2c_write_reg(0x2D, 0x00);
    i2c_write_reg(0x01, 0x00);
}