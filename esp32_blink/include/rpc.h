#pragma once

#include <Arduino.h>

void handleRpcMessage(char* topic, byte* payload, unsigned int length);
