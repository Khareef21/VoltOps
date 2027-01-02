export const STATUS_META = {
  urgent: {
    key: 'urgent',
    label: 'Urgent',
    color: '#ef4444',
    softBg: 'rgba(239, 68, 68, 0.14)',
  },
  short: {
    key: 'short',
    label: 'Short of target',
    color: '#f59e0b',
    softBg: 'rgba(245, 158, 11, 0.14)',
  },
  planned: {
    key: 'planned',
    label: 'Charging planned',
    color: '#3b82f6',
    softBg: 'rgba(59, 130, 246, 0.14)',
  },
  ready: {
    key: 'ready',
    label: 'Ready',
    color: '#22c55e',
    softBg: 'rgba(34, 197, 94, 0.14)',
  },
};

export const LANDING_VEHICLES = [
  {
    indexLabel: '01',
    id: 'EV-01',
    statusKey: 'urgent',
    status: 'Urgent',
    batteryPct: 35,
    targetPct: 70,
    departs: '12:00 PM',
    context: 'Urgent charging required before departure.',
  },
  {
    indexLabel: '02',
    id: 'EV-03',
    statusKey: 'planned',
    status: 'Charging planned',
    batteryPct: 60,
    targetPct: 75,
    departs: '2:00 PM',
    context: 'Scheduled in your charging plan.',
  },
  {
    indexLabel: '03',
    id: 'EV-05',
    statusKey: 'planned',
    status: 'Charging planned',
    batteryPct: 45,
    targetPct: 80,
    departs: '3:00 PM',
    context: 'Scheduled in your charging plan.',
  },
  {
    indexLabel: '04',
    id: 'EV-02',
    statusKey: 'planned',
    status: 'Charging planned',
    batteryPct: 55,
    targetPct: 80,
    departs: '4:00 PM',
    context: 'Scheduled in your charging plan.',
  },
  {
    indexLabel: '05',
    id: 'EV-04',
    statusKey: 'short',
    status: 'Short of target',
    batteryPct: 75,
    targetPct: 90,
    departs: '6:00 PM',
    context: 'Below target. Add a charging slot before departure.',
  },
  {
    indexLabel: '06',
    id: 'EV-06',
    statusKey: 'ready',
    status: 'Ready',
    batteryPct: 94,
    targetPct: 90,
    departs: '7:00 PM',
    context: 'Target reached. Ready for departure.',
  },
];

export const LANDING_FEATURES = [
  {
    num: '01',
    title: 'Plan',
    description: 'Sequence departures against site capacity so urgent vehicles charge first.',
  },
  {
    num: '02',
    title: 'Charge',
    description: 'Share depot power automatically across every active bay without tripping limits.',
  },
  {
    num: '03',
    title: 'Depart',
    description: 'Confirm target battery levels early and release every vehicle on schedule.',
  },
];
