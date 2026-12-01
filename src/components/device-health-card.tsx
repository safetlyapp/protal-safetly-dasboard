'use client';

import {
  Activity,
  Battery,
  BatteryCharging,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { MonitoringDevice } from '@/lib/monitoring-api';

function formatMb(mb: number): string {
  if (!Number.isFinite(mb) || mb <= 0) return '0 MB';
  return mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${Math.round(mb)} MB`;
}

function formatRinger(mode: 'NORMAL' | 'VIBRATE' | 'SILENT'): string {
  return mode === 'SILENT' ? 'Silent' : mode === 'VIBRATE' ? 'Vibrate' : 'Normal';
}

export function DeviceHealthCard({ device }: { device: MonitoringDevice | undefined }) {
  if (!device) return null;
  const t = device.telemetry;
  const batteryLevel = t ? Math.max(0, Math.min(100, Math.round(t.batteryLevel))) : null;
  const batteryBarColor =
    batteryLevel === null
      ? 'bg-slate-300'
      : batteryLevel <= 20
        ? 'bg-red-500'
        : batteryLevel <= 50
          ? 'bg-amber-500'
          : 'bg-emerald-500';

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-[#f16521]">
            <Smartphone className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Device Health &amp; Network
            </h2>
            <p className="text-xs text-slate-500">
              {device.lastSeen
                ? `Last synced ${new Date(device.lastSeen).toLocaleTimeString()}`
                : 'Waiting for telemetry sync'}
            </p>
          </div>
        </div>

        {t ? (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              t.isDeviceOwner
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80'
                : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/80'
            }`}
          >
            {t.isDeviceOwner ? (
              <ShieldCheck className="h-3.5 w-3.5" />
            ) : (
              <ShieldAlert className="h-3.5 w-3.5" />
            )}
            {t.isDeviceOwner ? 'Device Owner' : 'Standard Admin'}
          </span>
        ) : null}
      </div>

      {!t ? (
        <p className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center text-sm text-slate-500">
          Waiting for initial telemetry sync from {device.deviceName}...
        </p>
      ) : (
        <div className="mt-4 grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {/* Device Info */}
          <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              <Smartphone className="h-3.5 w-3.5 text-slate-500" />
              Device
            </div>
            <p className="mt-2 break-words text-sm font-semibold text-slate-900">
              {t.deviceName}
            </p>
            <dl className="mt-2.5 space-y-1 text-xs text-slate-600">
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-slate-400">Hardware</dt>
                <dd className="text-right font-medium text-slate-700">
                  {t.manufacturer} {t.deviceModel}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-slate-400">OS</dt>
                <dd className="text-right font-medium text-slate-700">
                  Android {t.osVersion}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-slate-400">IMEI</dt>
                <dd className="text-right font-mono font-medium text-slate-700">
                  {t.imei ?? (t.isDeviceOwner ? 'Unavailable' : 'Requires Device Owner')}
                </dd>
              </div>
            </dl>
          </div>

          {/* Battery & Power */}
          <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              {t.isCharging ? (
                <BatteryCharging className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Battery className="h-3.5 w-3.5 text-slate-500" />
              )}
              Battery &amp; Power
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="text-lg font-bold text-slate-900">{t.batteryLevel}%</span>
              <span className="text-xs font-medium text-slate-600">
                {t.isCharging ? `Charging (${t.chargingType})` : 'On Battery'}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className={`h-full rounded-full transition-all ${batteryBarColor}`}
                style={{ width: `${batteryLevel ?? 0}%` }}
              />
            </div>
            <div className="mt-2.5 flex items-baseline justify-between gap-2 text-xs text-slate-600">
              <span className="text-slate-400">Temperature</span>
              <span className="font-medium text-slate-700">
                {t.batteryTemp.toFixed(1)} °C
              </span>
            </div>
          </div>

          {/* Network */}
          <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              {t.networkType === 'OFFLINE' ? (
                <WifiOff className="h-3.5 w-3.5 text-slate-500" />
              ) : (
                <Wifi className="h-3.5 w-3.5 text-sky-600" />
              )}
              Network
            </div>
            <p className="mt-2 text-sm font-semibold text-slate-900">
              {t.networkType}
              {t.wifiSsid ? ` · ${t.wifiSsid}` : t.carrierName ? ` · ${t.carrierName}` : ''}
            </p>
            <dl className="mt-2.5 space-y-1 text-xs text-slate-600">
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-slate-400">Local IP</dt>
                <dd className="font-mono font-medium text-slate-700">
                  {t.localIp ?? '—'}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-slate-400">Public IP</dt>
                <dd className="font-mono font-medium text-slate-700">
                  {t.publicIp ?? '—'}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-slate-400">Operator</dt>
                <dd className="text-right font-medium text-slate-700">
                  {t.carrierName ?? '—'}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-slate-400">Phone No.</dt>
                <dd className="text-right font-mono font-medium text-slate-700">
                  {t.phoneNumber ?? 'Unavailable'}
                </dd>
              </div>
              {t.simSlots && t.simSlots.length > 0 ? (
                <div className="border-t border-slate-200/70 pt-1.5">
                  <dt className="text-slate-400">SIM Slots</dt>
                  <dd className="mt-1 space-y-0.5 text-[11px] font-medium text-slate-700">
                    {t.simSlots.map((slot) => (
                      <div key={slot.slotIndex} className="flex justify-between gap-2">
                        <span>
                          SIM {slot.slotIndex}: {slot.carrierName ?? 'Unknown'}
                        </span>
                        <span className="font-mono text-slate-600">
                          {slot.phoneNumber ?? 'No number'}
                        </span>
                      </div>
                    ))}
                  </dd>
                </div>
              ) : null}
            </dl>
          </div>

          {/* Live State */}
          <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              <Activity className="h-3.5 w-3.5 text-purple-600" />
              Live State
            </div>
            <dl className="mt-2 space-y-1.5 text-xs text-slate-600">
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-slate-400">Ringer / Screen</dt>
                <dd className="font-semibold text-slate-900">
                  {formatRinger(t.ringerMode)} · {t.isScreenOn ? 'Screen On' : 'Screen Off'}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-slate-400">GPS</dt>
                <dd className="font-medium text-slate-700">
                  {t.isGpsEnabled ? 'Enabled' : 'Disabled'}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-slate-400">Foreground App</dt>
                <dd className="max-w-[160px] break-all text-right font-medium text-slate-700">
                  {t.foregroundApp ?? 'Unavailable'}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2 border-t border-slate-200/70 pt-1.5">
                <dt className="text-slate-400">Storage / RAM</dt>
                <dd className="font-medium text-slate-700">
                  {formatMb(t.freeStorageMb)} · {formatMb(t.freeRamMb)}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}
