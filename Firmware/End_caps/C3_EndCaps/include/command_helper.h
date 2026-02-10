#ifndef COMMAND_HELPER_H
#define COMMAND_HELPER_H

#include <cstdint>

enum class Command : uint8_t 
{
    CONN_TEST = 0,
    PING      = 3,
    RUN       = 10,
    STOP      = 11,
    UNKNOWN   = 255
};

struct ParsedCommand 
{
    Command cmd;
    uint8_t device;
    bool targets_me;  // true if this cap should respond
};

// Parse raw command byte into structured command
ParsedCommand parse_command(uint8_t raw);

// Check if a device code targets this bar cap
bool is_targeted(uint8_t device_code);

#endif // COMMAND_HELPER_H