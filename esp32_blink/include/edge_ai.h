#pragma once

#include "optimization.h"

// Lightweight local rules at the edge. This is deterministic safety/limit
// logic, not a trained AI model. The multi-agent reasoning runs in VoltOps.
OptimizationDecision runEdgeChecks(const SensorReadings& readings);
