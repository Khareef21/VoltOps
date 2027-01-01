#pragma once

struct SensorReadings {
    float batteryPct;
    float requestedPowerKw;
    float temperatureC;
    float humidityPct;
    float voltageV;
    float requestedCurrentA;
};

void sensorsBegin();
SensorReadings readSensors();
