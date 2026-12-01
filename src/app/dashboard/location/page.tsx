'use client';

import { ExternalLink, MapPin, Navigation } from 'lucide-react';
import { MonitoringDeviceBar } from '@/components/monitoring-device-bar';
import {
  MonitoringAuthGate,
  UnpairedChildState,
  useMonitoring,
} from '@/components/monitoring-provider';

export default function LiveLocationPage() {
  const {
    childSlots,
    selected,
    selectedSlot,
    setSelectedChildId,
    locationsByDevice,
    activeLocation,
    sendAction,
  } = useMonitoring();

  const mapsUrl = activeLocation
    ? `https://www.google.com/maps?q=${activeLocation.latitude},${activeLocation.longitude}`
    : null;
  const osmEmbedUrl = activeLocation
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${activeLocation.longitude - 0.008},${activeLocation.latitude - 0.008},${activeLocation.longitude + 0.008},${activeLocation.latitude + 0.008}&layer=mapnik&marker=${activeLocation.latitude},${activeLocation.longitude}`
    : null;

  return (
    <MonitoringAuthGate>
      <div className="mx-auto max-w-7xl space-y-5">
        <MonitoringDeviceBar />

        {childSlots.length > 1 ? (
          <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              All Children Latest Locations
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {childSlots.map((slot) => {
                const loc = slot.device
                  ? locationsByDevice[slot.device.id]
                  : undefined;
                const isSelected = slot.child.id === selectedSlot?.child.id;
                return (
                  <button
                    key={slot.child.id}
                    type="button"
                    onClick={() => setSelectedChildId(slot.child.id)}
                    className={`rounded-xl border p-3 text-left transition ${
                      isSelected
                        ? 'border-[#f16521] bg-orange-50/60'
                        : 'border-slate-200 bg-slate-50/60 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {slot.child.username}
                      </span>
                      <span className="text-[11px] font-medium text-slate-500">
                        {slot.device?.isOnline
                          ? 'Online'
                          : slot.device
                            ? 'Offline'
                            : 'Not paired'}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-xs text-slate-600">
                      {loc
                        ? `${loc.latitude.toFixed(5)}, ${loc.longitude.toFixed(5)}`
                        : slot.device
                          ? 'Waiting for GPS ping'
                          : 'No device linked'}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}

        {selectedSlot && !selected ? (
          <UnpairedChildState
            childName={selectedSlot.child.username}
            featureName="live location"
          />
        ) : (
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                  <MapPin className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    GPS Location Tracker
                    {selected ? ` · ${selected.child.username}` : ''}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {activeLocation
                      ? `Updated ${new Date(activeLocation.recordedAt).toLocaleString()}`
                      : 'Waiting for GPS telemetry from child device'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {mapsUrl ? (
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    Open in Google Maps <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ) : null}
                <button
                  type="button"
                  disabled={!selected?.device.isOnline}
                  onClick={() => sendAction('LOCATE_NOW')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#f16521] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#d95012] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Navigation className="h-3.5 w-3.5" />
                  Locate now
                </button>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              {activeLocation ? (
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Coordinates
                    </p>
                    <p className="mt-1 font-mono text-sm font-semibold text-slate-900">
                      {activeLocation.latitude.toFixed(5)},{' '}
                      {activeLocation.longitude.toFixed(5)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Accuracy
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {activeLocation.accuracy !== null
                        ? `±${Math.round(activeLocation.accuracy)} m`
                        : '—'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Speed
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {activeLocation.speed !== null
                        ? `${(activeLocation.speed * 3.6).toFixed(1)} km/h`
                        : 'Stationary'}
                    </p>
                  </div>
                </div>
              ) : null}

              {osmEmbedUrl ? (
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <iframe
                    title="Child live location map"
                    src={osmEmbedUrl}
                    className="h-96 w-full border-0"
                    loading="lazy"
                  />
                </div>
              ) : (
                <div className="flex min-h-80 flex-col items-center justify-center rounded-xl border border-dashed border-sky-200 bg-gradient-to-br from-sky-50 via-white to-indigo-50/60 p-8 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-sky-600 shadow-xs ring-1 ring-sky-100">
                    <MapPin className="h-6 w-6" />
                  </span>
                  <p className="mt-3 text-base font-semibold text-slate-800">
                    {selected?.child.username ?? 'No device selected'} · Map Surface
                  </p>
                  <p className="mt-1 max-w-md text-xs text-slate-500">
                    Click &quot;Locate now&quot; above to request an immediate GPS fix
                    from {selected?.child.username ?? 'the child device'}, or wait for
                    the next scheduled telemetry interval (
                    {selected?.device.policy.gpsIntervalSec ?? 30}s).
                  </p>
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </MonitoringAuthGate>
  );
}
