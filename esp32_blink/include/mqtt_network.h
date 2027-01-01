#pragma once

#include <Arduino.h>

void networkBegin();
void networkLoop();
bool mqttConnected();
bool publishTelemetry(const String& jsonPayload);
