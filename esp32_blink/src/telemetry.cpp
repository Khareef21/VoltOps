#include <ArduinoJson.h>
#include "config.h"
#include "attributes.h"
#include "State.h"
#include "telemetry.h"

String buildTelemetryJson(const SensorReadings& readings, const OptimizationDecision& decision) {
    JsonDocument doc;
    doc["device_id"] = VOLTOPS_DEVICE_ID;
    doc["bay_id"] = VOLTOPS_DEVICE_ID;
    doc["vehicle_id"] = VOLTOPS_VEHICLE_ID;
    doc["battery_pct"] = roundf(readings.batteryPct * 10.0f) / 10.0f;
    doc["requested_power_kw"] = roundf(readings.requestedPowerKw * 100.0f) / 100.0f;
    doc["allowed_power_kw"] = roundf(decision.allowedPowerKw * 100.0f) / 100.0f;
    doc["voltage_v"] = readings.voltageV;
    doc["current_a"] = roundf(decision.estimatedCurrentA * 100.0f) / 100.0f;
    doc["power_kw"] = roundf(decision.allowedPowerKw * 100.0f) / 100.0f;
    doc["temperature_c"] = roundf(readings.temperatureC * 10.0f) / 10.0f;
    doc["humidity_pct"] = roundf(readings.humidityPct * 10.0f) / 10.0f;
    doc["bay_status"] = decision.bayStatus;
    doc["throttle_percent"] = decision.throttlePercent;
    doc["overload_active"] = decision.overloadActive;
    doc["charging_enabled"] = appState().chargingEnabled;
    doc["edge_reason"] = decision.reason;
    doc["firmware_version"] = firmwareVersion();
    doc["device_role"] = deviceRole();
    doc["source"] = "wokwi-esp32-simulation";
    doc["timestamp_ms"] = millis();

    String output;
    serializeJson(doc, output);
    return output;
}
