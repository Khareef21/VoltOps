#include "edge_ai.h"

OptimizationDecision runEdgeChecks(const SensorReadings& readings) {
    // Edge-side rule checks run immediately on the ESP32 simulation.
    // Fleet-wide optimisation and multi-agent coordination live in the backend.
    return calculateLocalDecision(readings);
}
