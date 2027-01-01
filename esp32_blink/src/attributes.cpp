#include "config.h"
#include "attributes.h"

const char* firmwareVersion() {
    return VOLTOPS_FIRMWARE_VERSION;
}

const char* deviceRole() {
    return "VIRTUAL_EV_CHARGER_BAY";
}
