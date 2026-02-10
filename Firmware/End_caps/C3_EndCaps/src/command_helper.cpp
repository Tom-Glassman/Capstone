#include "command_helper.h"
#include "config.h"

bool is_targeted(uint8_t device_code) 
{
    if (device_code == DEV_WHOLE_SYS) return true;
    if (device_code == DEV_BOTH_CAPS) return true;
    if (CAP_ID == 1 && device_code == DEV_CAP1) return true;
    if (CAP_ID == 2 && device_code == DEV_CAP2) return true;
    return false;
}

ParsedCommand parse_command(uint8_t raw) 
{
    ParsedCommand parsed;
    uint8_t cmd_bits = raw & CMD_MASK;
    parsed.device = (raw & DEVICE_MASK) >> DEVICE_SHIFT;
    parsed.targets_me = is_targeted(parsed.device);

    switch (cmd_bits) 
    {
        case CMD_CONN_TEST: parsed.cmd = Command::CONN_TEST; break;
        case CMD_PING:      parsed.cmd = Command::PING;      break;
        case CMD_RUN:       parsed.cmd = Command::RUN;       break;
        case CMD_STOP:      parsed.cmd = Command::STOP;      break;
        default:            parsed.cmd = Command::UNKNOWN;    break;
    }

    return parsed;
}