#include <WiFi.h>
#include "config.h"
#include "config.hpp"

String telemetryTopic() {
    return String(MQTT_TOPIC_PREFIX) + "/" + VOLTOPS_DEVICE_ID + "/telemetry";
}

String commandTopic() {
    return String(MQTT_TOPIC_PREFIX) + "/" + VOLTOPS_DEVICE_ID + "/command";
}

String deviceClientId() {
    String mac = WiFi.macAddress();
    mac.replace(":", "");
    return String("voltops-") + mac;
}

void printConfiguration() {
    Serial.println("--- VoltOps virtual charger configuration ---");
    Serial.printf("Device: %s | Vehicle: %s\n", VOLTOPS_DEVICE_ID, VOLTOPS_VEHICLE_ID);
    Serial.printf("Telemetry topic: %s\n", telemetryTopic().c_str());
    Serial.printf("Command topic: %s\n", commandTopic().c_str());
    Serial.println("All sensor and power values are simulated for the demo.");
}
