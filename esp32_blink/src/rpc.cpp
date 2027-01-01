#include <ArduinoJson.h>
#include "State.h"
#include "rpc.h"

void handleRpcMessage(char* topic, byte* payload, unsigned int length) {
    (void)topic;
    JsonDocument doc;
    DeserializationError error = deserializeJson(doc, payload, length);
    if (error) {
        Serial.printf("[MQTT] Invalid command JSON: %s\n", error.c_str());
        return;
    }

    const char* command = doc["command"] | "";
    RuntimeState& state = appState();

    if (strcmp(command, "START") == 0) {
        state.chargingEnabled = true;
        state.emergencyStop = false;
        Serial.println("[RPC] Charging enabled by VoltOps.");
    } else if (strcmp(command, "STOP") == 0) {
        state.chargingEnabled = false;
        state.emergencyStop = true;
        Serial.println("[RPC] Charging stopped by VoltOps.");
    } else if (strcmp(command, "RESET") == 0) {
        state.emergencyStop = false;
        state.chargingEnabled = false;
        state.remoteLimitActive = false;
        state.remotePowerLimitKw = 7.0f;
        Serial.println("[RPC] Virtual bay state reset.");
    } else if (strcmp(command, "SET_POWER_LIMIT") == 0) {
        const float limit = doc["max_power_kw"] | 7.0f;
        state.remotePowerLimitKw = constrain(limit, 0.0f, 7.0f);
        state.remoteLimitActive = true;
        Serial.printf("[RPC] Remote bay power limit set to %.2f kW.\n", state.remotePowerLimitKw);
    } else {
        Serial.printf("[RPC] Unknown command: %s\n", command);
    }
}
