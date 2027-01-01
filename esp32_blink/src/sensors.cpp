#include <Arduino.h>
#include <math.h>
#include <DHTesp.h>
#include "config.h"
#include "sensors.h"

namespace {
DHTesp dht;
}

void sensorsBegin() {
    // Wokwi potentiometer values are configured on a 0..1023 scale.
    analogReadResolution(10);
    dht.setup(PIN_DHT, DHTesp::DHT22);
}

SensorReadings readSensors() {
    const int batteryRaw = analogRead(PIN_BATTERY_POT);
    const int powerRaw = analogRead(PIN_POWER_POT);

    SensorReadings result{};
    result.batteryPct = constrain((batteryRaw / 1023.0f) * 100.0f, 0.0f, 100.0f);
    result.requestedPowerKw = constrain((powerRaw / 1023.0f) * MAX_BAY_POWER_KW, 0.0f, MAX_BAY_POWER_KW);

    static float cachedTemperatureC = 25.0f;
    static float cachedHumidityPct = 45.0f;
    static unsigned long lastDhtReadMs = 0;
    if (millis() - lastDhtReadMs >= 2000 || lastDhtReadMs == 0) {
        TempAndHumidity env = dht.getTempAndHumidity();
        if (!isnan(env.temperature)) cachedTemperatureC = env.temperature;
        if (!isnan(env.humidity)) cachedHumidityPct = env.humidity;
        lastDhtReadMs = millis();
    }
    result.temperatureC = cachedTemperatureC;
    result.humidityPct = cachedHumidityPct;

    // These are derived simulation values, not measurements of mains power.
    result.voltageV = NOMINAL_VOLTAGE_V;
    result.requestedCurrentA = (result.requestedPowerKw * 1000.0f) / NOMINAL_VOLTAGE_V;
    return result;
}
