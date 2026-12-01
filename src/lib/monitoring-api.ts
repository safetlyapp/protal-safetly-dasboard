export type MonitoringPolicy = {
  isLocked: boolean;
  cameraDisabled: boolean;
  blockedApps: string[];
  gpsIntervalSec: number;
};

export type SimSlotInfo = {
  slotIndex: number;
  carrierName: string | null;
  phoneNumber: string | null;
};

export type DeviceTelemetry = {
  deviceName: string;
  manufacturer: string;
  deviceModel: string;
  osVersion: string;
  localIp: string | null;
  publicIp: string | null;
  networkType: 'WIFI' | 'CELLULAR' | 'OFFLINE';
  wifiSsid: string | null;
  carrierName: string | null;
  imei?: string | null;
  phoneNumber?: string | null;
  simSlots?: SimSlotInfo[] | null;
  batteryLevel: number;
  isCharging: boolean;
  chargingType: 'AC' | 'USB' | 'WIRELESS' | 'NONE';
  batteryTemp: number;
  ringerMode: 'NORMAL' | 'VIBRATE' | 'SILENT';
  isScreenOn: boolean;
  foregroundApp: string | null;
  isGpsEnabled: boolean;
  freeStorageMb: number;
  freeRamMb: number;
  isDeviceOwner: boolean;
};

export type MonitoringDevice = {
  id: string;
  childId: string;
  deviceName: string;
  policy: MonitoringPolicy;
  telemetry?: DeviceTelemetry | null;
  batteryLevel?: number | null;
  isOnline: boolean;
  lastSeen: string | null;
  child?: { id: string; username: string; email: string };
};

export type ParentChildSummary = {
  id: string;
  username: string;
  email: string;
  expireDate: string | null;
  isPremium: boolean;
  daysRemaining: number;
};

export class UnauthorizedMonitoringError extends Error {
  constructor() { super('Session expired. Sign in again to open monitoring.'); }
}

const API_URL = (process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://localhost:4000').replace(/\/$/, '');

export async function getMonitoringDevices(token: string) {
  const response = await fetch(`${API_URL}/v1/api/devices`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
  if (response.status === 401) throw new UnauthorizedMonitoringError();
  if (!response.ok) throw new Error('Could not load connected devices.');
  return response.json() as Promise<Array<{ device: MonitoringDevice; child: NonNullable<MonitoringDevice['child']> }>>;
}

export async function getParentChildren(token: string) {
  const response = await fetch(`${API_URL}/v1/api/parent/childs`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
  if (response.status === 401) throw new UnauthorizedMonitoringError();
  if (!response.ok) return [] as ParentChildSummary[];
  const payload = (await response.json()) as { children?: ParentChildSummary[] };
  return payload.children ?? [];
}

export async function updateMonitoringPolicy(token: string, deviceId: string, policy: Partial<MonitoringPolicy>) {
  const response = await fetch(`${API_URL}/v1/api/devices/${deviceId}/policy`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(policy) });
  if (response.status === 401) throw new UnauthorizedMonitoringError();
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { message?: string | string[]; error?: string } | null;
    const detail = Array.isArray(payload?.message) ? payload.message[0] : (payload?.message ?? payload?.error);
    throw new Error(detail || 'Could not save protection rules.');
  }
  return response.json() as Promise<MonitoringDevice>;
}
