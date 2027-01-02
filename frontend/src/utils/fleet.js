export const LIVE_TELEMETRY_TTL_MS = 15000;
export const BAY_BY_VEHICLE = { 'EV-01': 'BAY-01' };

export const HERO_MEDIA_SRC = '/assets/ev-depot-hero.png';

export const VEHICLE_FINISHES = [
  {
    id: 'volt-teal',
    code: '01',
    name: 'Volt Teal',
    dot: '#22c19e',
    stage: '#071413',
    glow: 'rgba(34, 193, 158, 0.24)',
    src: '/assets/cars/car-crimson.webp',
    filter: 'hue-rotate(175deg) saturate(0.76) brightness(1.24) contrast(1.06)',
  },
  {
    id: 'petrol-slate',
    code: '02',
    name: 'Petrol Slate',
    dot: '#2b8aa8',
    stage: '#08131a',
    glow: 'rgba(43, 138, 168, 0.24)',
    src: '/assets/cars/car-crimson.webp',
    filter: 'hue-rotate(192deg) saturate(0.70) brightness(1.26) contrast(1.06)',
  },
  {
    id: 'obsidian-carbon',
    code: '03',
    name: 'Obsidian Carbon',
    dot: '#5c6e75',
    stage: '#0c1114',
    glow: 'rgba(148, 172, 182, 0.18)',
    src: '/assets/cars/car-carbon.webp',
    filter: 'saturate(0.62) brightness(1.08) contrast(1.06)',
  },
  {
    id: 'mineral-silver',
    code: '04',
    name: 'Mineral Silver',
    dot: '#cbd3d6',
    stage: '#11171b',
    glow: 'rgba(214, 226, 232, 0.22)',
    src: '/assets/cars/car-bone.webp',
    filter: 'saturate(0.24) brightness(0.95) contrast(1.04)',
  },
  {
    id: 'arctic-steel',
    code: '05',
    name: 'Arctic Steel',
    dot: '#4f8cb5',
    stage: '#09131b',
    glow: 'rgba(79, 140, 181, 0.22)',
    src: '/assets/cars/car-crimson.webp',
    filter: 'hue-rotate(214deg) saturate(0.56) brightness(1.24) contrast(1.05)',
  },
];

export function getVehicleFinish(vehicleId, fallbackIndex = 0) {
  const match = String(vehicleId || '').match(/(\d+)$/);
  const numericIndex = match ? Math.max(0, parseInt(match[1], 10) - 1) : fallbackIndex;
  return VEHICLE_FINISHES[numericIndex % VEHICLE_FINISHES.length];
}

/**
 * Formats SOC consistently everywhere in the app (1 decimal place, e.g. 58.0%).
 * Returns null if the value is missing or non-finite.
 */
export function formatSocNumber(value) {
  const num = Number(value);
  if (value === null || value === undefined || !Number.isFinite(num)) return null;
  return num.toFixed(1);
}

export function formatSoc(value) {
  const formatted = formatSocNumber(value);
  return formatted === null ? '—' : `${formatted}%`;
}

export function formatPowerKw(value) {
  const num = Number(value);
  if (value === null || value === undefined || !Number.isFinite(num)) return '—';
  return `${num.toFixed(2)} kW`;
}

export function formatTemperatureC(value) {
  const num = Number(value);
  if (value === null || value === undefined || !Number.isFinite(num)) return '—';
  return `${num.toFixed(1)} °C`;
}

export function formatVoltageV(value) {
  const num = Number(value);
  if (value === null || value === undefined || !Number.isFinite(num)) return '—';
  return `${num.toFixed(1)} V`;
}

export function formatCurrentA(value) {
  const num = Number(value);
  if (value === null || value === undefined || !Number.isFinite(num)) return '—';
  return `${num.toFixed(1)} A`;
}

export function formatTimestamp(value) {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp)
    ? new Date(timestamp).toLocaleString()
    : 'timestamp unavailable';
}

export function formatRelativeTime(value) {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return 'No timestamp';
  const diffSec = Math.max(0, Math.round((Date.now() - timestamp) / 1000));
  if (diffSec < 5) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  return formatTimestamp(value);
}

export function formatDepartureLabel(departureSlot) {
  const mins = Number(departureSlot) * 15;
  if (!Number.isFinite(mins)) return '—';
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hours === 0) return `${rem}m`;
  if (rem === 0) return `${hours}h`;
  return `${hours}h ${rem}m`;
}

export function formatIndexPair(index, total) {
  const pad = n => String(Math.max(0, n)).padStart(2, '0');
  return `${pad(index + 1)} / ${pad(total)}`;
}

export function telemetryForVehicle(vehicle, telemetry = []) {
  if (!vehicle) return null;
  const bayId = vehicle.bay_id || BAY_BY_VEHICLE[vehicle.id];
  return (
    telemetry.find((reading) => {
      const readingVehicle = reading.vehicle_id;
      const readingBay = reading.bay_id || reading.device_id;
      const matchesVehicle = !readingVehicle || readingVehicle === vehicle.id;
      if (bayId) {
        return matchesVehicle && (reading.bay_id === bayId || reading.device_id === bayId);
      }
      return readingVehicle === vehicle.id && Boolean(readingBay);
    }) || null
  );
}

export function isMqttTelemetry(reading, mqtt) {
  const bayId = reading?.bay_id || reading?.device_id;
  return Boolean(
    reading?.topic &&
      bayId &&
      mqtt?.topic_prefix &&
      reading.topic === `${mqtt.topic_prefix}/${bayId}/telemetry`,
  );
}

export function isFreshMqttReading(reading, mqtt) {
  if (!mqtt?.connected || !isMqttTelemetry(reading, mqtt)) return false;
  const received = Date.parse(reading.received_at);
  const age = Date.now() - received;
  return Number.isFinite(received) && age >= 0 && age <= LIVE_TELEMETRY_TTL_MS;
}

export function getTelemetryMode(reading, mqtt, expectedBayId) {
  if (!reading) return expectedBayId ? 'OFFLINE' : 'DEMO';
  if (isMqttTelemetry(reading, mqtt)) return isFreshMqttReading(reading, mqtt) ? 'LIVE' : 'OFFLINE';
  if (reading.topic === 'http/manual' || /demo|simulat/i.test(String(reading.source || ''))) {
    return 'DEMO';
  }
  return expectedBayId ? 'OFFLINE' : 'DEMO';
}

export function telemetrySourceLabel(source) {
  const value = String(source || 'unspecified source');
  return /simulat|wokwi|demo/i.test(value) ? `SIMULATED · ${value}` : `SOURCE · ${value}`;
}

export function getVehicleSnapshot(vehicle, telemetry = [], mqtt = {}, result = null) {
  const reading = telemetryForVehicle(vehicle, telemetry);
  const expectedBayId = vehicle.bay_id || BAY_BY_VEHICLE[vehicle.id] || null;
  const bayId = reading?.bay_id || reading?.device_id || expectedBayId;
  const mode = getTelemetryMode(reading, mqtt, expectedBayId);
  const hasReportedBattery =
    reading?.battery_pct !== null &&
    reading?.battery_pct !== undefined &&
    Number.isFinite(Number(reading.battery_pct));
  const batteryPct = hasReportedBattery ? Number(reading.battery_pct) : Number(vehicle.battery_pct);
  const targetPct = Number(vehicle.target_pct);
  const gapPct = Math.max(0, targetPct - batteryPct);

  const isCharging =
    typeof reading?.charging_enabled === 'boolean'
      ? reading.charging_enabled
      : false;
  const bayStatusRaw = reading?.bay_status ? String(reading.bay_status).replaceAll('_', ' ') : null;

  const readiness = result?.vehicle_readiness?.find(item => item.vehicle_id === vehicle.id) || null;
  const scheduledSlots = (result?.schedule || [])
    .map((slot) => {
      const allocation = (slot.allocations || []).find(item => item.vehicle_id === vehicle.id);
      if (!allocation) return null;
      return {
        slot: slot.slot,
        time: slot.time,
        power_kw: allocation.power_kw,
        total_power_kw: slot.total_power_kw,
      };
    })
    .filter(Boolean);
  const isScheduled = scheduledSlots.length > 0;

  let availability;
  if (reading?.overload_active) {
    availability = 'Throttled';
  } else if (bayStatusRaw && /fault|error|stop|offline/i.test(bayStatusRaw)) {
    availability = 'Restricted';
  } else if (isCharging) {
    availability = 'Connected';
  } else if (gapPct === 0) {
    availability = 'Ready';
  } else if (vehicle.departure_slot <= 16 && gapPct >= 20) {
    availability = 'Priority needed';
  } else {
    availability = 'Available';
  }

  let chargingLabel;
  if (reading) {
    if (typeof reading.charging_enabled === 'boolean') {
      chargingLabel = reading.charging_enabled ? 'Charging' : 'Not charging';
    } else {
      chargingLabel = 'State unavailable';
    }
    if (bayStatusRaw) chargingLabel += ` · ${bayStatusRaw}`;
  } else if (expectedBayId) {
    chargingLabel = 'Awaiting bay telemetry';
  } else if (result) {
    chargingLabel = isScheduled ? 'Scheduled in plan' : 'Not scheduled';
  } else {
    chargingLabel = 'Standby';
  }

  const urgency =
    vehicle.departure_slot <= 16 && gapPct >= 20
      ? 'Needs charging soon'
      : gapPct === 0
        ? 'Target reached'
        : 'Charging can be planned';

  const isAvailableFilter =
    !isCharging &&
    !/fault|error|stop|offline/i.test(bayStatusRaw || '') &&
    !reading?.overload_active;

  return {
    vehicle,
    reading,
    bayId,
    expectedBayId,
    mode,
    batteryPct,
    targetPct,
    gapPct,
    isCharging,
    isScheduled,
    isAvailableFilter,
    availability,
    chargingLabel,
    bayStatusRaw,
    urgency,
    readiness,
    scheduledSlots,
    hasReportedBattery,
    dataOriginLabel: reading
      ? mode === 'LIVE'
        ? 'LIVE'
        : mode === 'DEMO'
          ? 'DEMO'
          : 'LAST KNOWN'
      : expectedBayId
        ? 'OFFLINE'
        : 'DEMO',
  };
}

export function filterVehicleSnapshots(snapshots, query, statusFilter) {
  const normalizedQuery = String(query || '').trim().toLowerCase();
  return snapshots.filter((snap) => {
    if (statusFilter === 'live' && snap.mode !== 'LIVE') return false;
    if (statusFilter === 'demo' && snap.mode !== 'DEMO') return false;
    if (statusFilter === 'charging' && !snap.isCharging) return false;
    if (statusFilter === 'available' && !snap.isAvailableFilter) return false;

    if (!normalizedQuery) return true;
    const haystack = [
      snap.vehicle.id,
      snap.bayId || '',
      snap.mode,
      snap.chargingLabel,
      snap.availability,
      snap.urgency,
      snap.reading?.source || '',
      snap.reading?.bay_status || '',
      `priority ${snap.vehicle.priority}`,
      `p${snap.vehicle.priority}`,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });
}

export function getTelemetryEntries(reading) {
  if (!reading) return [];
  const entries = [
    { key: 'battery_pct', label: 'Battery SOC', value: formatSoc(reading.battery_pct) },
    { key: 'power_kw', label: 'Charging power', value: formatPowerKw(reading.power_kw) },
    { key: 'requested_power_kw', label: 'Requested power', value: formatPowerKw(reading.requested_power_kw) },
    { key: 'allowed_power_kw', label: 'Allowed power', value: formatPowerKw(reading.allowed_power_kw) },
    { key: 'voltage_v', label: 'Voltage', value: formatVoltageV(reading.voltage_v) },
    { key: 'current_a', label: 'Current', value: formatCurrentA(reading.current_a) },
    { key: 'temperature_c', label: 'Temperature', value: formatTemperatureC(reading.temperature_c) },
    {
      key: 'throttle_percent',
      label: 'Throttle limit',
      value: reading.throttle_percent !== null && reading.throttle_percent !== undefined
        ? `${reading.throttle_percent}%`
        : '—',
    },
    {
      key: 'overload_active',
      label: 'Overload active',
      value: typeof reading.overload_active === 'boolean' ? (reading.overload_active ? 'Yes' : 'No') : '—',
    },
    {
      key: 'charging_enabled',
      label: 'Charging enabled',
      value: typeof reading.charging_enabled === 'boolean' ? (reading.charging_enabled ? 'Enabled' : 'Disabled') : '—',
    },
    {
      key: 'bay_status',
      label: 'Bay status',
      value: reading.bay_status ? String(reading.bay_status).replaceAll('_', ' ') : '—',
    },
    { key: 'device_id', label: 'Device ID', value: reading.device_id || '—' },
    { key: 'bay_id', label: 'Bay ID', value: reading.bay_id || '—' },
    { key: 'vehicle_id', label: 'Vehicle ID', value: reading.vehicle_id || '—' },
    { key: 'source', label: 'Telemetry source', value: reading.source || '—' },
    { key: 'topic', label: 'Transport topic', value: reading.topic || '—' },
    {
      key: 'timestamp_ms',
      label: 'Device timestamp',
      value: reading.timestamp_ms !== null && reading.timestamp_ms !== undefined
        ? String(reading.timestamp_ms)
        : '—',
    },
    { key: 'received_at', label: 'Last received', value: formatTimestamp(reading.received_at) },
  ];
  return entries.filter((entry) => entry.key in reading && reading[entry.key] !== undefined);
}

export function getCriticalVehicles(snapshots) {
  return snapshots
    .filter((snap) => {
      const lowSoc = snap.batteryPct < 45;
      const urgentGap = snap.vehicle.departure_slot <= 24 && snap.gapPct >= 20;
      const throttled = Boolean(snap.reading?.overload_active);
      const offlineLinked = Boolean(snap.expectedBayId && snap.mode === 'OFFLINE');
      const unready = Boolean(snap.readiness && !snap.readiness.ready);
      return lowSoc || urgentGap || throttled || offlineLinked || unready;
    })
    .sort((a, b) => {
      const score = (s) =>
        (s.reading?.overload_active ? 40 : 0) +
        (s.readiness && !s.readiness.ready ? 35 : 0) +
        (s.batteryPct < 40 ? 25 : 0) +
        (s.vehicle.departure_slot <= 24 ? 15 : 0) +
        s.vehicle.priority * 3;
      return score(b) - score(a);
    });
}

export function getFleetEnergyStats(snapshots, telemetry = [], result = null) {
  const avgSoc = snapshots.length
    ? snapshots.reduce((sum, s) => sum + s.batteryPct, 0) / snapshots.length
    : null;
  const totalLivePowerKw = telemetry.reduce((sum, reading) => {
    const p = Number(reading?.power_kw);
    return Number.isFinite(p) ? sum + p : sum;
  }, 0);
  const totalRequiredKwh = result?.vehicle_readiness
    ? result.vehicle_readiness.reduce((sum, item) => sum + Number(item.required_kwh || 0), 0)
    : snapshots.reduce((sum, s) => {
        const cap = Number(s.vehicle.capacity_kwh || 60);
        return sum + Math.max(0, ((s.targetPct - s.batteryPct) / 100) * cap);
      }, 0);
  const totalScheduledKwh = result?.vehicle_readiness
    ? result.vehicle_readiness.reduce((sum, item) => sum + Number(item.scheduled_kwh || 0), 0)
    : null;
  return {
    avgSoc,
    totalLivePowerKw,
    totalRequiredKwh,
    totalScheduledKwh,
  };
}

export function deriveFleetAlerts(snapshots, scenario, mqtt, result) {
  const alerts = [];

  for (const snap of snapshots) {
    // Low SOC alerts (based on real reported or scenario SOC)
    if (snap.batteryPct < 40) {
      alerts.push({
        id: `low-soc-${snap.vehicle.id}`,
        category: 'low_soc',
        severity: 'warning',
        title: `Low SOC · ${snap.vehicle.id}`,
        detail: `Current battery is ${formatSoc(snap.batteryPct)} with a ${formatSoc(snap.targetPct)} target and departure in ${formatDepartureLabel(snap.vehicle.departure_slot)}.`,
        vehicleId: snap.vehicle.id,
        meta: `${snap.dataOriginLabel} reading`,
      });
    }

    // Overheating / thermal notices (strictly flags observed high readings or thermal status without inventing safety limits)
    const temp = Number(snap.reading?.temperature_c);
    const hasThermalStatus = /thermal|heat|temp|derat/i.test(
      `${snap.reading?.bay_status || ''} ${snap.reading?.edge_reason || ''}`,
    );
    if (snap.reading && (hasThermalStatus || (Number.isFinite(temp) && temp >= 30))) {
      alerts.push({
        id: `thermal-${snap.vehicle.id}`,
        category: 'overheating',
        severity: hasThermalStatus ? 'critical' : 'warning',
        title: hasThermalStatus
          ? `Thermal condition · ${snap.bayId || snap.vehicle.id}`
          : `Elevated reading · ${snap.bayId || snap.vehicle.id}`,
        detail: `Observed temperature is ${formatTemperatureC(temp)}. Approved battery temperature limits are configured server-side; verify site thresholds before actuation.`,
        vehicleId: snap.vehicle.id,
        meta: `${snap.dataOriginLabel} · ${snap.bayId || 'No bay'}`,
      });
    }

    // Charging overload / fault alerts
    if (snap.reading?.overload_active) {
      alerts.push({
        id: `overload-${snap.vehicle.id}`,
        category: 'charging',
        severity: 'critical',
        title: `Charging throttled · ${snap.bayId || snap.vehicle.id}`,
        detail: `Requested ${formatPowerKw(snap.reading.requested_power_kw)}, allowed ${formatPowerKw(snap.reading.allowed_power_kw)} (${snap.reading.throttle_percent ?? 0}% throttle).`,
        vehicleId: snap.vehicle.id,
        meta: `${snap.dataOriginLabel} · Bay ${snap.bayId || '—'}`,
      });
    } else if (snap.bayStatusRaw && /fault|error|stop/i.test(snap.bayStatusRaw)) {
      alerts.push({
        id: `bay-fault-${snap.vehicle.id}`,
        category: 'charging',
        severity: 'critical',
        title: `Charging bay fault · ${snap.bayId || snap.vehicle.id}`,
        detail: `Reported bay status is ${snap.bayStatusRaw}. Inspect the bay before resuming charging.`,
        vehicleId: snap.vehicle.id,
        meta: `${snap.dataOriginLabel} · Bay ${snap.bayId || '—'}`,
      });
    }

    // Incomplete schedule readiness
    if (snap.readiness && !snap.readiness.ready) {
      alerts.push({
        id: `readiness-${snap.vehicle.id}`,
        category: 'charging',
        severity: 'warning',
        title: `Departure target at risk · ${snap.vehicle.id}`,
        detail: `Only ${snap.readiness.scheduled_kwh}/${snap.readiness.required_kwh} kWh scheduled before slot ${snap.readiness.departure_slot} (${snap.readiness.unscheduled_power_steps} unscheduled step(s)).`,
        vehicleId: snap.vehicle.id,
        meta: 'Scheduler check',
      });
    }

    // Offline linked bay notification
    if (snap.expectedBayId && !snap.reading) {
      alerts.push({
        id: `offline-${snap.vehicle.id}`,
        category: 'system',
        severity: 'info',
        title: `No telemetry from ${snap.expectedBayId}`,
        detail: `${snap.vehicle.id} is linked to ${snap.expectedBayId}, but no live MQTT or demo HTTP reading has been received yet.`,
        vehicleId: snap.vehicle.id,
        meta: 'Telemetry link',
      });
    }
  }

  if (scenario?.failed_chargers > 0) {
    alerts.unshift({
      id: 'charger-outage',
      category: 'charging',
      severity: 'critical',
      title: 'Charging station unavailable',
      detail: `${scenario.failed_chargers} of ${scenario.charger_count} charging station(s) are marked unavailable in the active scenario. Re-run Plan to reallocate vehicles.`,
      vehicleId: null,
      meta: 'Depot hardware',
    });
  }

  if (!mqtt?.connected) {
    alerts.push({
      id: 'mqtt-standby',
      category: 'system',
      severity: 'info',
      title: 'MQTT telemetry bridge offline',
      detail: mqtt?.error || 'Live ESP32 MQTT streaming is currently unavailable. HTTP simulated telemetry endpoints remain active.',
      vehicleId: null,
      meta: 'System notification',
    });
  }

  return alerts;
}

/* ============================================================================
   Plain-English Fleet Manager Helpers (Uber-simple terminology)
   ============================================================================ */

export const VEHICLE_CHART_COLORS = {
  'EV-01': '#2F63FF',
  'EV-02': '#111111',
  'EV-03': '#5B6778',
  'EV-04': '#16A34A',
  'EV-05': '#D97706',
};

const FALLBACK_PALETTE = ['#2F63FF', '#111111', '#5B6778', '#16A34A', '#D97706', '#0284C7'];

export function getVehicleChartColor(vehicleId, index = 0) {
  return VEHICLE_CHART_COLORS[vehicleId] || FALLBACK_PALETTE[index % FALLBACK_PALETTE.length];
}

export function formatGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning, Manager!';
  if (hour < 17) return 'Good afternoon, Manager!';
  return 'Good evening, Manager!';
}

/**
 * Formats a 15-minute slot relative to a planning window start (default 6:00 AM)
 * so non-technical managers see friendly clock times alongside the duration.
 */
export function formatClockFromSlot(slot, baseMinutes = 6 * 60) {
  const num = Number(slot);
  if (!Number.isFinite(num)) return '—';
  const total = (baseMinutes + Math.round(num * 15)) % (24 * 60);
  const hours24 = Math.floor(total / 60);
  const mins = total % 60;
  const suffix = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${String(mins).padStart(2, '0')} ${suffix}`;
}

export function getPlainPriority(priority) {
  const p = Number(priority);
  if (p >= 5) return 'Highest';
  if (p === 4) return 'High';
  if (p === 3) return 'Normal';
  if (p === 2) return 'Flexible';
  return 'Low';
}

export function getRequiredEnergyKwh(snapshot) {
  if (snapshot.readiness) return Number(snapshot.readiness.required_kwh || 0);
  const cap = Number(snapshot.vehicle.capacity_kwh || 60);
  return Math.max(0, ((snapshot.targetPct - snapshot.batteryPct) / 100) * cap);
}

/**
 * Maps real snapshot state into one of five clear manager-friendly statuses:
 * Ready, Charging, Waiting, Urgent, Needs attention.
 */
export function getPlainStatus(snapshot) {
  const gap = snapshot.gapPct;
  const departureSlot = Number(snapshot.vehicle.departure_slot || 48);
  const hasIncompletePlan = Boolean(snapshot.readiness && !snapshot.readiness.ready);
  const isOverloaded = Boolean(snapshot.reading?.overload_active);
  const isBayFault = Boolean(snapshot.bayStatusRaw && /fault|error|stop/i.test(snapshot.bayStatusRaw));

  if (isBayFault || isOverloaded || hasIncompletePlan) {
    return {
      id: 'needs-attention',
      label: 'Needs attention',
      tone: 'danger',
      detail: isBayFault
        ? 'Charger issue reported. Please inspect.'
        : isOverloaded
          ? 'Charging speed reduced due to power limit.'
          : 'Not enough time or power to reach target.',
    };
  }
  if (snapshot.batteryPct < 40 || (departureSlot <= 16 && gap >= 15) || (snapshot.vehicle.priority >= 5 && gap >= 25)) {
    return {
      id: 'urgent',
      label: 'Urgent',
      tone: 'danger',
      detail: 'Urgent charging required before departure.',
    };
  }
  if (snapshot.isCharging) {
    return {
      id: 'charging',
      label: 'Charging',
      tone: 'info',
      detail: 'Currently charging.',
    };
  }
  if (gap <= 0 || (snapshot.readiness?.ready && snapshot.batteryPct >= snapshot.targetPct - 5)) {
    return {
      id: 'ready',
      label: 'Ready',
      tone: 'success',
      detail: 'Ready for departure.',
    };
  }
  if (snapshot.batteryPct >= 70 && gap <= 15) {
    return {
      id: 'ready',
      label: 'Ready',
      tone: 'success',
      detail: 'Battery is healthy for upcoming trips.',
    };
  }
  if (snapshot.isScheduled) {
    return {
      id: 'charging',
      label: 'Charging planned',
      tone: 'info',
      detail: 'Scheduled in your charging plan.',
    };
  }
  return {
    id: 'waiting',
    label: 'Waiting',
    tone: 'warning',
    detail: 'Charging needed before departure.',
  };
}

export function getBatteryBandCounts(snapshots) {
  const bands = [
    { id: 'high', label: 'Above 70%', count: 0, color: '#2F63FF' },
    { id: 'mid', label: '50–70%', count: 0, color: '#111111' },
    { id: 'low', label: '30–49%', count: 0, color: '#D97706' },
    { id: 'critical', label: 'Under 30%', count: 0, color: '#DC2626' },
  ];
  for (const s of snapshots) {
    if (s.batteryPct > 70) bands[0].count += 1;
    else if (s.batteryPct >= 50) bands[1].count += 1;
    else if (s.batteryPct >= 30) bands[2].count += 1;
    else bands[3].count += 1;
  }
  return bands;
}

export function getReadinessSegments(snapshots) {
  const buckets = {
    ready: { id: 'ready', label: 'Ready', count: 0, color: '#16A34A' },
    charging: { id: 'charging', label: 'Charging / Planned', count: 0, color: '#2F63FF' },
    waiting: { id: 'waiting', label: 'Waiting', count: 0, color: '#D97706' },
    urgent: { id: 'urgent', label: 'Needs attention', count: 0, color: '#DC2626' },
  };
  for (const s of snapshots) {
    const st = getPlainStatus(s);
    if (st.id === 'ready') buckets.ready.count += 1;
    else if (st.id === 'charging') buckets.charging.count += 1;
    else if (st.id === 'waiting') buckets.waiting.count += 1;
    else buckets.urgent.count += 1;
  }
  return Object.values(buckets);
}

/**
 * Buckets 15-minute schedule slots into readable hourly columns
 * for Electricity Demand and Charging Distribution charts.
 */
export function computePowerBuckets(result, scenario, bucketSlots = 4) {
  const horizon = Number(scenario?.horizon_slots || 48);
  const slotMap = new Map();
  for (const slotObj of result?.schedule || []) {
    slotMap.set(Number(slotObj.slot), slotObj);
  }
  const bucketCount = Math.max(1, Math.ceil(horizon / bucketSlots));
  const buckets = [];
  for (let b = 0; b < bucketCount; b += 1) {
    const startSlot = b * bucketSlots;
    const endSlot = Math.min(horizon, startSlot + bucketSlots);
    let peakKw = 0;
    const vehiclePeakKw = {};
    for (let s = startSlot; s < endSlot; s += 1) {
      const slotObj = slotMap.get(s);
      if (!slotObj) continue;
      if (Number(slotObj.total_power_kw) > peakKw) {
        peakKw = Number(slotObj.total_power_kw);
      }
      for (const alloc of slotObj.allocations || []) {
        const kw = Number(alloc.power_kw || 0);
        if (kw > (vehiclePeakKw[alloc.vehicle_id] || 0)) {
          vehiclePeakKw[alloc.vehicle_id] = kw;
        }
      }
    }
    const avgKw = (() => {
      let sum = 0;
      let count = 0;
      for (let s = startSlot; s < endSlot; s += 1) {
        sum += Number(slotMap.get(s)?.total_power_kw || 0);
        count += 1;
      }
      return count ? Math.round((sum / count) * 100) / 100 : 0;
    })();
    buckets.push({
      id: `b-${b}`,
      startSlot,
      endSlot,
      label: formatClockFromSlot(startSlot).replace(':00 ', ' '),
      fullRange: `${formatClockFromSlot(startSlot)} – ${formatClockFromSlot(endSlot)}`,
      peakKw: Math.round(peakKw * 100) / 100,
      avgKw,
      vehicleKw: vehiclePeakKw,
    });
  }
  return buckets;
}

export function computeEnergyInsights(result, scenario, snapshots) {
  const insights = [];
  if (!scenario) return insights;

  const limitKw = Number(scenario.site_limit_kw || 0);
  const availableChargers = Math.max(0, Number(scenario.charger_count || 0) - Number(scenario.failed_chargers || 0));

  if (result?.metrics) {
    const peakKw = Number(result.metrics.peak_kw || 0);
    const headroom = Math.max(0, limitKw - peakKw);
    const usagePct = limitKw > 0 ? Math.round((peakKw / limitKw) * 100) : 0;

    if (peakKw <= limitKw) {
      insights.push({
        id: 'within-limit',
        tone: 'success',
        title: 'Within depot power limit',
        text: `Your highest expected electricity usage is ${peakKw} kW (${usagePct}% of your ${limitKw} kW depot limit), leaving ${headroom.toFixed(1)} kW of spare capacity.`,
      });
    } else {
      insights.push({
        id: 'over-limit',
        tone: 'danger',
        title: 'Approaching power capacity',
        text: `Expected demand of ${peakKw} kW exceeds your ${limitKw} kW depot limit. Update your charging plan or raise the power limit.`,
      });
    }

    if (result.feasible) {
      insights.push({
        id: 'all-ready',
        tone: 'success',
        title: 'All vehicles reach their target on time',
        text: `${result.metrics.ready_vehicles} of ${result.metrics.total_vehicles} vehicles meet their battery goal before departure using ${availableChargers} available station${availableChargers === 1 ? '' : 's'}.`,
      });
    } else {
      const missed = result.metrics.total_vehicles - result.metrics.ready_vehicles;
      insights.push({
        id: 'limited-capacity',
        tone: 'warning',
        title: `${missed} vehicle${missed === 1 ? '' : 's'} need more time or power`,
        text: 'Your depot has limited available power or stations during this window. Try extending departure deadlines or restoring an offline charger.',
      });
    }
  } else {
    insights.push({
      id: 'no-plan',
      tone: 'info',
      title: 'Generate a charging plan to see depot usage',
      text: 'VoltOps will spread charging across quieter time slots so vehicles stay ready without overloading your building.',
    });
  }

  const flexibleCount = snapshots.filter((s) => Number(s.vehicle.departure_slot) >= 32).length;
  if (flexibleCount > 0) {
    insights.push({
      id: 'flexible',
      tone: 'info',
      title: `${flexibleCount} vehicle${flexibleCount === 1 ? ' has a' : 's have'} flexible departure time${flexibleCount === 1 ? '' : 's'}`,
      text: 'Their charging can be shifted into later, lower-demand time slots so urgent vehicles charge first.',
    });
  }

  if (Number(scenario.failed_chargers || 0) > 0) {
    insights.push({
      id: 'charger-down',
      tone: 'warning',
      title: `${scenario.failed_chargers} charging station${scenario.failed_chargers === 1 ? ' is' : 's are'} unavailable`,
      text: `The fleet is currently sharing ${availableChargers} working station${availableChargers === 1 ? '' : 's'}. Update the charging plan whenever hardware changes.`,
    });
  }

  return insights;
}

export function buildManagerAlerts(snapshots, scenario, mqtt, result) {
  const alerts = [];

  if (Number(scenario?.failed_chargers || 0) > 0) {
    alerts.push({
      id: 'charger-unavailable',
      severity: 'critical',
      title: 'Charging station unavailable',
      explanation: `${scenario.failed_chargers} of ${scenario.charger_count} charging stations cannot be used right now. Remaining vehicles are sharing fewer bays.`,
      affectedVehicles: snapshots.filter((s) => s.gapPct > 0).map((s) => s.vehicle.id),
      recommendation: 'Update your charging plan to redistribute vehicles across working stations.',
      action: 'plan',
      actionLabel: 'Review Updated Plan',
    });
  }

  if (scenario && Number(scenario.site_limit_kw) < 14) {
    alerts.push({
      id: 'reduced-power',
      severity: 'warning',
      title: 'Depot power capacity reduced',
      explanation: `Available building power is currently capped at ${scenario.site_limit_kw} kW, below the standard 14 kW demo limit. Charging may take longer.`,
      affectedVehicles: snapshots.filter((s) => s.gapPct > 0).map((s) => s.vehicle.id),
      recommendation: 'Review your charging plan to confirm priority vehicles still depart on time.',
      action: 'plan',
      actionLabel: 'Review Updated Plan',
    });
  }

  const urgentDepartures = snapshots.filter((s) => Number(s.vehicle.departure_slot) <= 16 && s.gapPct >= 15);
  if (urgentDepartures.length > 0) {
    alerts.push({
      id: 'departure-changed',
      severity: 'critical',
      title: 'Urgent departure time detected',
      explanation: `${urgentDepartures.map((s) => s.vehicle.id).join(', ')} depart${urgentDepartures.length === 1 ? 's' : ''} soon (${formatClockFromSlot(urgentDepartures[0].vehicle.departure_slot)}) and still need${urgentDepartures.length === 1 ? 's' : ''} charging.`,
      affectedVehicles: urgentDepartures.map((s) => s.vehicle.id),
      recommendation: 'Prioritise these vehicles immediately in your charging plan.',
      action: 'plan',
      actionLabel: 'Review Updated Plan',
    });
  }

  for (const snap of snapshots) {
    if (snap.readiness && !snap.readiness.ready) {
      alerts.push({
        id: `missed-target-${snap.vehicle.id}`,
        severity: 'critical',
        title: `${snap.vehicle.id} will miss its target`,
        explanation: `Only ${snap.readiness.scheduled_kwh} of ${snap.readiness.required_kwh} kWh can be delivered before ${formatClockFromSlot(snap.readiness.departure_slot)} under current limits.`,
        affectedVehicles: [snap.vehicle.id],
        recommendation: 'Raise the depot power limit, extend departure time, or adjust the battery target.',
        action: 'vehicle',
        actionLabel: 'View Affected Vehicle',
        targetVehicleId: snap.vehicle.id,
      });
    } else if (snap.batteryPct < 40) {
      alerts.push({
        id: `urgent-charge-${snap.vehicle.id}`,
        severity: 'warning',
        title: `${snap.vehicle.id} requires urgent charging`,
        explanation: `Battery level is ${formatSoc(snap.batteryPct)} with a ${formatSoc(snap.targetPct)} target before departure at ${formatClockFromSlot(snap.vehicle.departure_slot)}.`,
        affectedVehicles: [snap.vehicle.id],
        recommendation: 'Give this vehicle an early charging slot.',
        action: 'vehicle',
        actionLabel: 'View Affected Vehicle',
        targetVehicleId: snap.vehicle.id,
      });
    }

    if (snap.reading?.overload_active) {
      alerts.push({
        id: `throttled-${snap.vehicle.id}`,
        severity: 'warning',
        title: `Smart power limit active on ${snap.bayId || snap.vehicle.id}`,
        explanation: `Charging speed was lowered to ${formatPowerKw(snap.reading.allowed_power_kw)} (from ${formatPowerKw(snap.reading.requested_power_kw)} requested) to stay within the simulated bay limit.`,
        affectedVehicles: [snap.vehicle.id],
        recommendation: 'Inspect the vehicle details to review simulated bay readings.',
        action: 'vehicle',
        actionLabel: 'View Affected Vehicle',
        targetVehicleId: snap.vehicle.id,
      });
    }
  }

  if (!result) {
    alerts.push({
      id: 'needs-plan',
      severity: 'info',
      title: 'Charging schedule needs creating',
      explanation: 'No active charging plan has been generated yet for the current fleet settings.',
      affectedVehicles: snapshots.filter((s) => s.gapPct > 0).map((s) => s.vehicle.id),
      recommendation: 'Generate a smart charging plan so VoltOps can assign power safely.',
      action: 'plan',
      actionLabel: 'Create Charging Plan',
    });
  }

  if (!mqtt?.connected) {
    alerts.push({
      id: 'sim-mode',
      severity: 'info',
      title: 'Running in simulated depot mode',
      explanation: 'Live charger hardware is not connected in this prototype. Plans and demo alerts use simulated fleet data.',
      affectedVehicles: [],
      recommendation: 'Use the demo controls below to test unexpected fleet events safely.',
      action: 'help',
      actionLabel: 'Learn More',
    });
  }

  return alerts;
}


