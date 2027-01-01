#include <algorithm>
#include "config.h"
#include "State.h"
#include "optimization.h"

OptimizationDecision calculateLocalDecision(const SensorReadings& readings) {
    RuntimeState& state = appState();
    OptimizationDecision decision{};
    decision.allowedPowerKw = 0.0f;
    decision.estimatedCurrentA = 0.0f;
    decision.throttlePercent = 0;
    decision.overloadActive = false;
    decision.thermalWarning = readings.temperatureC >= TEMPERATURE_DERATE_START_C;
    decision.bayStatus = "AVAILABLE";
    decision.reason = "Waiting for a start command";

    if (state.emergencyStop || readings.temperatureC >= TEMPERATURE_LIMIT_C) {
        decision.bayStatus = readings.temperatureC >= TEMPERATURE_LIMIT_C ? "OVERHEAT" : "STOPPED";
        decision.reason = readings.temperatureC >= TEMPERATURE_LIMIT_C
            ? "Temperature limit reached; output disabled"
            : "Emergency stop is active";
        decision.overloadActive = readings.requestedPowerKw > 0.1f;
        return decision;
    }

    if (!state.chargingEnabled) {
        return decision;
    }

    float localLimit = MAX_BAY_POWER_KW;
    if (state.remoteLimitActive) {
        localLimit = min(localLimit, state.remotePowerLimitKw);
    }

    // Thermal derating begins before the stop threshold.
    if (readings.temperatureC > TEMPERATURE_DERATE_START_C) {
        const float thermalFactor = constrain(
            (TEMPERATURE_LIMIT_C - readings.temperatureC) /
            (TEMPERATURE_LIMIT_C - TEMPERATURE_DERATE_START_C), 0.0f, 1.0f);
        localLimit *= thermalFactor;
    }

    decision.allowedPowerKw = min(readings.requestedPowerKw, localLimit);
    decision.allowedPowerKw = max(0.0f, decision.allowedPowerKw);
    decision.estimatedCurrentA = decision.allowedPowerKw * 1000.0f / NOMINAL_VOLTAGE_V;
    decision.overloadActive = decision.allowedPowerKw + 0.05f < readings.requestedPowerKw;

    if (readings.requestedPowerKw > 0.05f) {
        decision.throttlePercent = static_cast<uint8_t>(constrain(
            (decision.allowedPowerKw / readings.requestedPowerKw) * 100.0f, 0.0f, 100.0f));
    }

    if (decision.allowedPowerKw <= 0.05f) {
        decision.bayStatus = "WAITING";
        decision.reason = "No power allocated to this bay";
    } else if (decision.overloadActive || decision.thermalWarning) {
        decision.bayStatus = "THROTTLED";
        decision.reason = "Requested power reduced to respect local limits";
    } else {
        decision.bayStatus = "CHARGING";
        decision.reason = "Charging enabled within local limits";
    }
    return decision;
}
