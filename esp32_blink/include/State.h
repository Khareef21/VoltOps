#pragma once

#include <Arduino.h>

struct RuntimeState {
    bool chargingEnabled = false;
    bool emergencyStop = false;
    bool remoteLimitActive = false;
    float remotePowerLimitKw = 7.0f;
    unsigned long lastTelemetryMs = 0;
};

RuntimeState& appState();
