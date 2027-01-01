# VoltOps — integrated local prototype

**Mission-aware Agentic EV Fleet Charging & Energy Management**

This project combines the fleet-manager dashboard, charging-schedule simulation, local Ollama explanations, and the virtual ESP32/PlatformIO subsystem shown in the supplied Wokwi screenshot.

## Project structure

```text
VoltOps_Integrated_Project/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   └── main.py
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── main.jsx
│   │   └── style.css
│   ├── index.html
│   └── package.json
└── esp32_blink/
    ├── platformio.ini
    ├── wokwi.toml
    ├── diagram.json
    ├── include/
    │   ├── attributes.h
    │   ├── config.h
    │   ├── config.hpp
    │   ├── edge_ai.h
    │   ├── mqtt_network.h
    │   ├── optimization.h
    │   ├── peripherals.h
    │   ├── rpc.h
    │   ├── sensors.h
    │   ├── State.h
    │   └── telemetry.h
    ├── lib/
    ├── src/
    │   ├── attributes.cpp
    │   ├── config.cpp
    │   ├── edge_ai.cpp
    │   ├── main.cpp
    │   ├── network.cpp
    │   ├── optimization.cpp
    │   ├── peripherals.cpp
    │   ├── rpc.cpp
    │   ├── sensors.cpp
    │   ├── State.cpp
    │   └── telemetry.cpp
    └── test/
        ├── diagram.json
        └── README.md
```

## 1. Run the VoltOps backend (Windows PowerShell)

Open a terminal in this project's `backend` folder (not a similarly named checkout):

```powershell
Set-Location .\backend
.\.venv312\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8001
```

If `.venv312` does not exist, create it from Python 3.12 and install the listed backend requirements:

```powershell
py -3.12 -m venv .venv312
.\.venv312\Scripts\python.exe -m pip install -r requirements.txt
```

Useful backend URLs:

- http://127.0.0.1:8001/api/health
- http://127.0.0.1:8001/api/demo
- http://127.0.0.1:8001/api/telemetry/latest
- http://127.0.0.1:8001/api/telemetry/simulate (POST; demo data only)
- http://127.0.0.1:8001/api/mqtt/status
- http://127.0.0.1:8001/docs

The API remains available if the public MQTT broker is unreachable; telemetry can also be posted through HTTP for local tests.

## 2. Run the React dashboard

Open a second terminal in this project's `frontend` folder:

```powershell
npm install
npm run dev
```

Open the Vite URL, normally http://localhost:5173. Vite forwards `/api` requests to `http://127.0.0.1:8001`; set `VITE_API_PROXY_TARGET` if the backend uses another local URL. For a separately hosted API, set `VITE_API_BASE_URL` to its base URL when building.

## 3. Run the virtual ESP32 device

Open `esp32_blink` as a PlatformIO project in VS Code. Install the free PlatformIO IDE extension and Wokwi extension if they are not already installed.

Build the firmware:

```powershell
pio run
```

Then start the Wokwi simulation using **Wokwi: Start Simulator**. If VS Code is opened at the VoltOps parent folder rather than `esp32_blink`, use **Wokwi: Select Config File** and select `esp32_blink/wokwi.toml`.

Wokwi reads `diagram.json` from the same project directory as `wokwi.toml`. The duplicate under `test/` is included to mirror the reference folder organisation.

### Virtual inputs

- Battery SoC potentiometer: changes simulated vehicle battery percentage.
- Requested power potentiometer: changes the bay's requested charging power (0–7 kW).
- DHT22: changes the simulated temperature; try increasing it to observe thermal derating.
- Green START button: enables the virtual bay.
- Red STOP button: disables the virtual bay and sets the stop state.
- Red/yellow/green LEDs: indicate fault/limit, waiting/throttled, and available/charging states.
- Relay module: simulated enable indicator only; switched contacts are left unconnected.

## 4. MQTT connection between Wokwi and VoltOps

The ESP32 publishes telemetry every five seconds to:

`voltops/demo/voltops-team/BAY-01/telemetry`

The backend subscribes to:

`voltops/demo/voltops-team/+/telemetry`

The device subscribes to commands at:

`voltops/demo/voltops-team/BAY-01/command`

The demo uses the public HiveMQ test broker (`broker.hivemq.com:1883`) with no authentication. It is convenient for a zero-subscription student demo, but it is a shared, unencrypted test service. Send synthetic readings only; do not send private information or real fleet data. Public broker uptime is not guaranteed.

If the team changes the MQTT prefix, update both:

- `esp32_blink/include/config.h` → `MQTT_TOPIC_PREFIX`
- Backend environment variable `VOLTOPS_MQTT_PREFIX`

The default values already match.

## 5. What the ESP32 sends

Example fields include `bay_id`, `vehicle_id`, `battery_pct`, `requested_power_kw`, `allowed_power_kw`, `voltage_v`, `current_a`, `power_kw`, `temperature_c`, `bay_status`, `throttle_percent`, `overload_active`, `charging_enabled`, and `timestamp_ms`.

The voltage and current values are simulated/derived display values. The two potentiometers are virtual inputs; they are not physical EV battery or mains measurements.

## 6. Local AI (optional)

Install/run Ollama separately and download a local model:

```powershell
ollama pull qwen2.5:3b
```

The backend reads `OLLAMA_BASE_URL` (default `http://127.0.0.1:11434`) and `OLLAMA_MODEL` (default `qwen2.5:3b`). Set them in the backend terminal before starting Uvicorn if you want to override the defaults:

```powershell
$env:OLLAMA_BASE_URL = "http://127.0.0.1:11434"
$env:OLLAMA_MODEL = "qwen2.5:3b"
```

The explanation endpoint requests schema-constrained JSON and validates the response. Unsupported numeric claims, malformed JSON, and extra fields are rejected in favor of a deterministic fallback. The API returns observed readings and configured limits in separate fields; AI recommendations are informational and never actuate a relay.

Safety thresholds are deliberately unset by default. Configure a value only from approved manufacturer or site documentation; the backend does not infer a value from simulated firmware or a dashboard scenario. Optional backend environment variables are:

```powershell
$env:VOLTOPS_BATTERY_TEMPERATURE_MAX_C = "<approved Celsius limit>"
$env:VOLTOPS_CHARGING_POWER_MAX_KW = "<approved charger power limit>"
$env:VOLTOPS_VOLTAGE_MAX_V = "<approved voltage limit>"
$env:VOLTOPS_SITE_POWER_MAX_KW = "<approved site power limit>"
```

An unset threshold is returned in `limits_not_configured` and explicitly listed in `limitations`; do not replace an unset value with a guess. Run the focused backend tests with:

```powershell
cd backend
.\.venv312\Scripts\python.exe -m unittest discover -s tests -v
```

No paid AI API is used.

## 7. Important scope and safety notes

- This is a software and Wokwi simulation prototype, not an EVSE controller.
- Do not connect the simulated relay to mains, batteries, or a real EV charger. The relay contacts in the Wokwi diagram are deliberately not connected to any load.
- `edge_ai.cpp` contains simple rule-based edge checks; it is not a trained edge-AI model.
- The Python scheduler is a transparent least-loaded-slot heuristic, not a proven globally optimal solver.
- LangGraph multi-agent orchestration is a planned next layer; the current backend exposes the scheduling and local-model explanation endpoints.
- Report real evaluation results only after running controlled scenarios.

## Suggested demo flow

1. Start FastAPI and the React dashboard.
2. Build and start the Wokwi simulation.
3. Turn the potentiometers and change the DHT22 temperature.
4. Press START and observe MQTT telemetry appear in the dashboard.
5. Generate a charging plan for the simulated fleet.
6. Simulate a charger outage or urgent departure and compare the revised plan.
7. Explain the peak-demand and departure-readiness trade-off to the judges.
