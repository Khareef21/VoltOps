#pragma once

#include <Arduino.h>
#include "sensors.h"
#include "optimization.h"

String buildTelemetryJson(const SensorReadings& readings,
                          const OptimizationDecision& decision);
