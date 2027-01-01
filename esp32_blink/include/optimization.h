#pragma once
#include <stdint.h>

#include "sensors.h"

struct OptimizationDecision {
    float allowedPowerKw;
    float estimatedCurrentA;
    uint8_t throttlePercent;
    bool overloadActive;
    bool thermalWarning;
    const char* bayStatus;
    const char* reason;
};

OptimizationDecision calculateLocalDecision(const SensorReadings& readings);
