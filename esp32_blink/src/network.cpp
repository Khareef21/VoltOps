#include <WiFi.h>
#include <PubSubClient.h>
#include "config.h"
#include "config.hpp"
#include "mqtt_network.h"
#include "rpc.h"

namespace {
WiFiClient wifiClient;
PubSubClient mqttClient(wifiClient);
unsigned long lastWifiAttempt = 0;
unsigned long lastMqttAttempt = 0;
}

void networkBegin() {
    WiFi.mode(WIFI_STA);
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
    mqttClient.setServer(MQTT_HOST, MQTT_PORT);
    mqttClient.setCallback(handleRpcMessage);
    mqttClient.setKeepAlive(45);
    mqttClient.setBufferSize(1024);
    lastWifiAttempt = millis();
    Serial.printf("[WiFi] Connecting to %s...\n", WIFI_SSID);
}

void networkLoop() {
    const unsigned long now = millis();
    if (WiFi.status() != WL_CONNECTED) {
        if (now - lastWifiAttempt >= WIFI_RETRY_MS) {
            lastWifiAttempt = now;
            Serial.println("[WiFi] Reconnecting...");
            WiFi.disconnect();
            WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
        }
        return;
    }

    if (!mqttClient.connected() && now - lastMqttAttempt >= MQTT_RETRY_MS) {
        lastMqttAttempt = now;
        String clientId = deviceClientId();
        Serial.printf("[MQTT] Connecting to %s...\n", MQTT_HOST);
        if (mqttClient.connect(clientId.c_str())) {
            Serial.println("[MQTT] Connected.");
            mqttClient.subscribe(commandTopic().c_str());
            Serial.printf("[MQTT] Subscribed: %s\n", commandTopic().c_str());
        } else {
            Serial.printf("[MQTT] Connect failed, state=%d\n", mqttClient.state());
        }
    }
    mqttClient.loop();
}

bool mqttConnected() {
    return mqttClient.connected();
}

bool publishTelemetry(const String& jsonPayload) {
    if (!mqttClient.connected()) return false;
    const String topic = telemetryTopic();
    return mqttClient.publish(topic.c_str(), jsonPayload.c_str(), false);
}
