#include <Arduino.h>
#include "config.h"
#include "config.hpp"
#include "sensors.h"
#include "optimization.h"
#include "edge_ai.h"
#include "peripherals.h"
#include "telemetry.h"
#include "mqtt_network.h"
#include "State.h"

void setup() {
    Serial.begin(115200);
    delay(250);
    Serial.println();
    Serial.println("====================================");
    Serial.println(" VoltOps Virtual EV Charger Bay");
    Serial.println("====================================");
    printConfiguration();
    peripheralsBegin();
    sensorsBegin();
    networkBegin();
}

void loop() {
    readUserButtons();
    networkLoop();

    const SensorReadings readings = readSensors();
    const OptimizationDecision decision = runEdgeChecks(readings);
    updateIndicators(decision);

    const unsigned long now = millis();
    if (now - appState().lastTelemetryMs >= TELEMETRY_INTERVAL_MS) {
        appState().lastTelemetryMs = now;
        const String payload = buildTelemetryJson(readings, decision);
        Serial.printf("[VOLTops] Bay=%s | Battery=%.1f%% | Requested=%.2fkW | Allowed=%.2fkW | Temp=%.1fC | Status=%s | MQTT=%s\n",
                      VOLTOPS_DEVICE_ID, readings.batteryPct, readings.requestedPowerKw,
                      decision.allowedPowerKw, readings.temperatureC, decision.bayStatus,
                      mqttConnected() ? "connected" : "offline");
        Serial.printf("[MQTT JSON] %s\n", payload.c_str());
        if (publishTelemetry(payload)) {
            Serial.println("[MQTT] Telemetry published.");
        }
    }
    delay(30);
}
