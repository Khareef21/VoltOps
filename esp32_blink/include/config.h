#pragma once
#include <stdint.h>

// VoltOps virtual charger bay configuration.
// All outputs in this project are for Wokwi simulation only.

#define VOLTOPS_DEVICE_ID "BAY-01"
#define VOLTOPS_VEHICLE_ID "EV-01"
#define VOLTOPS_FIRMWARE_VERSION "0.1.0"

// Wokwi's public guest Wi-Fi and a public test MQTT broker are used only for
// synthetic demo telemetry. Do not send private or real operational data.
#define WIFI_SSID "Wokwi-GUEST"
#define WIFI_PASSWORD ""
#define MQTT_HOST "broker.hivemq.com"
#define MQTT_PORT 1883
#define MQTT_TOPIC_PREFIX "voltops/demo/voltops-team"

// Wokwi ESP32 DevKit V1 pins.
constexpr uint8_t PIN_BATTERY_POT = 34;  // Potentiometer 1: simulated battery SoC
constexpr uint8_t PIN_POWER_POT = 35;    // Potentiometer 2: requested charger power
constexpr uint8_t PIN_DHT = 4;           // DHT22 temperature input
constexpr uint8_t PIN_BUTTON_START = 25;
constexpr uint8_t PIN_BUTTON_STOP = 26;
constexpr uint8_t PIN_LED_RED = 18;
constexpr uint8_t PIN_LED_YELLOW = 19;
constexpr uint8_t PIN_LED_GREEN = 21;
constexpr uint8_t PIN_RELAY = 23;        // Virtual relay indicator only

constexpr float NOMINAL_VOLTAGE_V = 230.0f;  // Simulated reference value, not measured
constexpr float MAX_BAY_POWER_KW = 7.0f;
constexpr float MAX_BAY_CURRENT_A = 32.0f;
constexpr float TEMPERATURE_LIMIT_C = 55.0f;
constexpr float TEMPERATURE_DERATE_START_C = 45.0f;
constexpr uint32_t TELEMETRY_INTERVAL_MS = 5000;
constexpr uint32_t WIFI_RETRY_MS = 10000;
constexpr uint32_t MQTT_RETRY_MS = 5000;
