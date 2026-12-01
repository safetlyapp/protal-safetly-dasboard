'use client';

import { Radio, Smartphone } from 'lucide-react';
import { useMonitoring } from '@/components/monitoring-provider';

export function MonitoringDeviceBar({
  onDeviceSwitch,
}: {
  onDeviceSwitch?: () => void;
}) {
  const { childSlots, selectedSlot, setSelectedChildId, message } =
    useMonitoring();

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
            <Radio className="h-4 w-4 text-[#f16521]" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Family Children &amp; Devices
            </h2>
            <p className="text-xs text-slate-500">{message}</p>
          </div>
        </div>

        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
          {childSlots.length} child{childSlots.length === 1 ? '' : 'ren'}
        </span>
      </div>

      {childSlots.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-2.5">
          {childSlots.map((slot) => {
            const isSelected = slot.child.id === selectedSlot?.child.id;
            const isPaired = slot.device !== null;
            const isOnline = slot.device?.isOnline ?? false;
            const battery =
              slot.device?.telemetry?.batteryLevel ?? slot.device?.batteryLevel;

            return (
              <button
                key={slot.child.id}
                type="button"
                onClick={() => {
                  if (slot.child.id !== selectedSlot?.child.id) {
                    onDeviceSwitch?.();
                  }
                  setSelectedChildId(slot.child.id);
                }}
                className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
                  isSelected
                    ? 'border-[#f16521] bg-orange-50/70 ring-1 ring-[#f16521]/20'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    isSelected
                      ? 'bg-[#f16521] text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <Smartphone className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold text-slate-900">
                      {slot.child.username}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        isOnline
                          ? 'bg-emerald-50 text-emerald-700'
                          : isPaired
                            ? 'bg-slate-100 text-slate-500'
                            : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isOnline
                            ? 'bg-emerald-500'
                            : isPaired
                              ? 'bg-slate-400'
                              : 'bg-amber-500'
                        }`}
                      />
                      {isOnline ? 'Online' : isPaired ? 'Offline' : 'Not paired'}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    {slot.device
                      ? `${slot.device.deviceName}${typeof battery === 'number' ? ` · ${battery}% battery` : ''}`
                      : 'Waiting for child app sign-in'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <p className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-4 text-center text-sm text-slate-500">
          No child accounts linked to this parent yet.
        </p>
      )}
    </section>
  );
}
