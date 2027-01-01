# VoltOps Virtual EV Charger Bay (`esp32_blink`)

This PlatformIO project implements the modular ESP32 firmware shown in the reference screenshot, adapted for VoltOps fleet charging and load-management requirements.

## Modules

- `sensors.cpp`: reads two virtual potentiometers and a DHT22.
- `edge_ai.cpp`: runs immediate local rule checks (not a trained ML model).
- `optimization.cpp`: clamps requested bay power to configured local/remote limits and thermal derating.
- `network.cpp`: connects to Wokwi guest Wi-Fi and MQTT.
- `telemetry.cpp`: publishes battery, requested/allowed power, temperature and bay state as JSON.
- `rpc.cpp`: receives START, STOP, RESET and SET_POWER_LIMIT commands.
- `peripherals.cpp`: handles the virtual start/stop buttons, status LEDs and relay indicator.
- `State.cpp`: stores the current virtual bay state.
- `attributes.cpp`: exposes firmware metadata.
- `config.cpp`: builds MQTT topics and device client ID.

## Build and simulate

Open this `esp32_blink` folder as a PlatformIO project in VS Code, then run:

```powershell
pio run
```

After a successful build, use the Wokwi VS Code extension: **Wokwi: Start Simulator**. The Wokwi configuration is in this folder's `wokwi.toml`, and the circuit is in `diagram.json`.

Wokwi simulates the ESP32 and sensors. The two potentiometers control simulated battery state-of-charge and requested charger power. The DHT22 provides a simulated temperature. Press START to enable the virtual bay and STOP to disable it.

## MQTT link to VoltOps backend

The firmware publishes every 5 seconds to:

`voltops/demo/voltops-team/BAY-01/telemetry`

It subscribes for commands at:

`voltops/demo/voltops-team/BAY-01/command`

The backend uses the same default topic prefix. You can change `MQTT_TOPIC_PREFIX` in `include/config.h` and `VOLTOPS_MQTT_PREFIX` in the backend environment together.

The demo uses the public, unauthenticated HiveMQ test broker on port 1883. Messages are not private and may be visible to other broker users. Use synthetic demo data only; do not send personal, confidential or real operational data. Public broker availability is not guaranteed.

## Safety and scope

This is a Wokwi software simulation. The relay's switched contacts are deliberately left unconnected. This firmware is not an EVSE controller and must not be connected to mains electricity, a battery pack or a real EV charger. All voltage/current values in telemetry are simulated/derived display values, not electrical measurements.
