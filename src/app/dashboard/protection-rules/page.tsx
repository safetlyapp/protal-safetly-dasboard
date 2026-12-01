'use client';

import { useEffect, useState } from 'react';
import { BellRing, Lock, Navigation, Shield } from 'lucide-react';
import { MonitoringDeviceBar } from '@/components/monitoring-device-bar';
import {
  MonitoringAuthGate,
  UnpairedChildState,
  useMonitoring,
} from '@/components/monitoring-provider';

export default function ProtectionRulesPage() {
  const {
    selected,
    selectedSlot,
    savingPolicy,
    policyFeedback,
    setPolicyFeedback,
    savePolicy,
    sendAction,
  } = useMonitoring();

  const selectedPolicyGps = selected?.device.policy.gpsIntervalSec;
  const [gpsInput, setGpsInput] = useState('30');

  useEffect(() => {
    if (typeof selectedPolicyGps === 'number') {
      setGpsInput(String(selectedPolicyGps));
    }
  }, [selected?.device.id, selectedPolicyGps]);

  function applyGpsInterval() {
    if (!selected) return;
    const parsed = Math.round(Number(gpsInput));
    if (!Number.isFinite(parsed) || parsed < 5 || parsed > 86400) {
      setPolicyFeedback({
        kind: 'error',
        text: 'GPS interval must be between 5 and 86400 seconds.',
      });
      return;
    }
    setGpsInput(String(parsed));
    void savePolicy({ gpsIntervalSec: parsed });
  }

  return (
    <MonitoringAuthGate>
      <div className="mx-auto max-w-7xl space-y-5">
        <MonitoringDeviceBar />

        {selectedSlot && !selected ? (
          <UnpairedChildState
            childName={selectedSlot.child.username}
            featureName="protection rules & quick actions"
          />
        ) : (
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Persistent Protection Rules */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6 lg:col-span-7">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-[#7e3f98]">
                  <Shield className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Protection Rules
                    {selected ? ` · ${selected.child.username}` : ''}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {savingPolicy
                      ? 'Saving policy...'
                      : 'Scoped strictly to this child device and enforced by Device Owner'}
                  </p>
                </div>
              </div>

              {selected ? (
                <div className="mt-4 space-y-3">
                  <div className="flex items-center justify-between rounded-xl border border-slate-200/70 bg-slate-50/60 px-4 py-3.5">
                    <div>
                      <p className="text-sm font-medium text-slate-900">
                        Lock device
                      </p>
                      <p className="text-xs text-slate-500">
                        Keep screen locked remotely
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-label="Lock device"
                      aria-checked={selected.device.policy.isLocked}
                      disabled={savingPolicy}
                      onClick={() =>
                        void savePolicy({
                          isLocked: !selected.device.policy.isLocked,
                        })
                      }
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors disabled:opacity-50 ${
                        selected.device.policy.isLocked
                          ? 'bg-[#f16521]'
                          : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                          selected.device.policy.isLocked
                            ? 'translate-x-5'
                            : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-slate-200/70 bg-slate-50/60 px-4 py-3.5">
                    <div>
                      <p className="text-sm font-medium text-slate-900">
                        Disable camera
                      </p>
                      <p className="text-xs text-slate-500">
                        Block camera hardware on child phone
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-label="Disable camera"
                      aria-checked={selected.device.policy.cameraDisabled}
                      disabled={savingPolicy}
                      onClick={() =>
                        void savePolicy({
                          cameraDisabled: !selected.device.policy.cameraDisabled,
                        })
                      }
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors disabled:opacity-50 ${
                        selected.device.policy.cameraDisabled
                          ? 'bg-[#f16521]'
                          : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                          selected.device.policy.cameraDisabled
                            ? 'translate-x-5'
                            : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <form
                    noValidate
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/70 bg-slate-50/60 px-4 py-3.5 text-sm"
                    onSubmit={(event) => {
                      event.preventDefault();
                      applyGpsInterval();
                    }}
                  >
                    <div>
                      <span className="block font-medium text-slate-900">
                        GPS sync interval
                      </span>
                      <span className="block text-xs text-slate-500">
                        5 to 86400 seconds between updates
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        aria-label="GPS sync interval in seconds"
                        className="h-9 w-20 rounded-lg border border-slate-200 bg-white px-2.5 text-center text-sm font-semibold text-slate-900 outline-none focus:border-[#f16521]"
                        type="number"
                        min={5}
                        max={86400}
                        value={gpsInput}
                        onChange={(event) => {
                          setGpsInput(event.target.value);
                          if (policyFeedback?.kind === 'error') {
                            setPolicyFeedback(null);
                          }
                        }}
                      />
                      <span className="text-xs text-slate-500">sec</span>
                      <button
                        type="submit"
                        disabled={
                          savingPolicy ||
                          gpsInput.trim() ===
                            String(selected.device.policy.gpsIntervalSec)
                        }
                        className="h-9 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:border-[#f16521] hover:text-[#f16521] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Apply
                      </button>
                    </div>
                  </form>

                  {policyFeedback ? (
                    <p
                      className={`rounded-lg px-3 py-2 text-xs font-medium ${
                        policyFeedback.kind === 'error'
                          ? 'border border-red-200 bg-red-50 text-red-700'
                          : 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {policyFeedback.text}
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className="mt-4 text-sm text-slate-500">
                  Register a child device to manage rules.
                </p>
              )}
            </section>

            {/* Instant Quick Actions */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6 lg:col-span-5">
              <div className="border-b border-slate-100 pb-4">
                <h2 className="text-base font-semibold text-slate-900">
                  Instant Quick Actions
                  {selected ? ` · ${selected.child.username}` : ''}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Delivered directly to {selected?.child.username ?? 'selected child'} over
                  Socket.IO with instant acknowledgment.
                </p>
              </div>

              <div className="mt-4 space-y-3">
                <button
                  type="button"
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-left transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={!selected?.device.isOnline}
                  onClick={() => sendAction('LOCATE_NOW')}
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
                      <Navigation className="h-4 w-4" />
                    </span>
                    <div>
                      <span className="block text-sm font-semibold text-slate-900">
                        Locate now
                      </span>
                      <span className="block text-xs text-slate-500">
                        Request an immediate telemetry &amp; GPS sync
                      </span>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-left transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={!selected?.device.isOnline}
                  onClick={() => sendAction('RING_PHONE')}
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                      <BellRing className="h-4 w-4" />
                    </span>
                    <div>
                      <span className="block text-sm font-semibold text-slate-900">
                        Ring phone
                      </span>
                      <span className="block text-xs text-slate-500">
                        Trigger an alert chime to locate a nearby phone
                      </span>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  className="flex w-full items-center justify-between rounded-xl bg-slate-900 px-4 py-3.5 text-left text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={!selected?.device.isOnline}
                  onClick={() => sendAction('LOCK_NOW')}
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white">
                      <Lock className="h-4 w-4" />
                    </span>
                    <div>
                      <span className="block text-sm font-semibold">Lock now</span>
                      <span className="block text-xs text-slate-300">
                        Immediately lock the child device screen
                      </span>
                    </div>
                  </div>
                </button>
              </div>
            </section>
          </div>
        )}
      </div>
    </MonitoringAuthGate>
  );
}
