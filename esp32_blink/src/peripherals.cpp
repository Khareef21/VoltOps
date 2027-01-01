#include <Arduino.h>
#include <string.h>
#include "config.h"
#include "State.h"
#include "peripherals.h"

namespace {
unsigned long lastStartChange = 0;
unsigned long lastStopChange = 0;
bool lastStartLevel = HIGH;
bool lastStopLevel = HIGH;
constexpr unsigned long DEBOUNCE_MS = 45;
}

void peripheralsBegin() {
    pinMode(PIN_BUTTON_START, INPUT_PULLUP);
    pinMode(PIN_BUTTON_STOP, INPUT_PULLUP);
    pinMode(PIN_LED_RED, OUTPUT);
    pinMode(PIN_LED_YELLOW, OUTPUT);
    pinMode(PIN_LED_GREEN, OUTPUT);
    pinMode(PIN_RELAY, OUTPUT);
    digitalWrite(PIN_RELAY, LOW);
    digitalWrite(PIN_LED_RED, LOW);
    digitalWrite(PIN_LED_YELLOW, LOW);
    digitalWrite(PIN_LED_GREEN, HIGH);
}

void readUserButtons() {
    const unsigned long now = millis();
    const bool startLevel = digitalRead(PIN_BUTTON_START);
    const bool stopLevel = digitalRead(PIN_BUTTON_STOP);

    if (startLevel != lastStartLevel && now - lastStartChange > DEBOUNCE_MS) {
        lastStartChange = now;
        lastStartLevel = startLevel;
        if (startLevel == LOW) {
            appState().chargingEnabled = true;
            appState().emergencyStop = false;
            Serial.println("[LOCAL] Start requested from virtual button.");
        }
    }
    if (stopLevel != lastStopLevel && now - lastStopChange > DEBOUNCE_MS) {
        lastStopChange = now;
        lastStopLevel = stopLevel;
        if (stopLevel == LOW) {
            appState().chargingEnabled = false;
            appState().emergencyStop = true;
            Serial.println("[LOCAL] Stop requested from virtual button.");
        }
    }
}

void updateIndicators(const OptimizationDecision& decision) {
    const bool relayOn = decision.allowedPowerKw > 0.05f;
    digitalWrite(PIN_RELAY, relayOn ? HIGH : LOW);

    const bool isOverheat = strcmp(decision.bayStatus, "OVERHEAT") == 0;
    const bool isStopped = strcmp(decision.bayStatus, "STOPPED") == 0;
    const bool isWaiting = strcmp(decision.bayStatus, "WAITING") == 0;
    const bool isThrottled = strcmp(decision.bayStatus, "THROTTLED") == 0;
    const bool isAvailable = strcmp(decision.bayStatus, "AVAILABLE") == 0;
    const bool isCharging = strcmp(decision.bayStatus, "CHARGING") == 0;

    digitalWrite(PIN_LED_RED, (isOverheat || isStopped || decision.overloadActive) ? HIGH : LOW);
    digitalWrite(PIN_LED_YELLOW, (isWaiting || isThrottled) ? HIGH : LOW);
    digitalWrite(PIN_LED_GREEN, (isAvailable || isCharging) ? HIGH : LOW);
}
