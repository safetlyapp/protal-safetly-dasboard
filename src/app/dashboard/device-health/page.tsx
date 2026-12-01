'use client';

import Link from 'next/link';
import { ArrowRight, MapPin, Shield, Video } from 'lucide-react';
import { DeviceHealthCard } from '@/components/device-health-card';
import { MonitoringDeviceBar } from '@/components/monitoring-device-bar';
import {
  MonitoringAuthGate,
  UnpairedChildState,
  useMonitoring,
} from '@/components/monitoring-provider';

export default function DeviceHealthPage() {
  const { selected, selectedSlot } = useMonitoring();

  const childParam = selectedSlot
    ? `?child=${encodeURIComponent(selectedSlot.child.id)}`
    : '';

  const shortcuts = [
    {
      title: 'Live Location',
      description:
        'View GPS coordinates, accuracy, speed, and trigger an instant ping.',
      href: `/dashboard/location${childParam}`,
      icon: MapPin,
      tone: 'bg-sky-50 text-sky-600',
    },
    {
      title: 'Protection Rules',
      description:
        'Manage remote lock, camera hardware restriction, GPS interval & actions.',
      href: `/dashboard/protection-rules${childParam}`,
      icon: Shield,
      tone: 'bg-purple-50 text-[#7e3f98]',
    },
    {
      title: 'Live Camera & Audio',
      description:
        'Stream front or back camera and microphone directly over encrypted WebRTC.',
      href: `/dashboard/live-camera${childParam}`,
      icon: Video,
      tone: 'bg-orange-50 text-[#f16521]',
    },
  ];

  return (
    <MonitoringAuthGate>
      <div className="mx-auto max-w-7xl space-y-5">
        <MonitoringDeviceBar />

        {selectedSlot && !selected ? (
          <UnpairedChildState
            childName={selectedSlot.child.username}
            featureName="device health & telemetry"
          />
        ) : (
          <DeviceHealthCard device={selected?.device} />
        )}

        <div className="grid gap-4 md:grid-cols-3">
          {shortcuts.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-orange-200 hover:shadow-sm"
              >
                <div>
                  <span
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${item.tone}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-3 text-base font-semibold text-slate-900">
                    {item.title}
                    {selectedSlot ? ` · ${selectedSlot.child.username}` : ''}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    {item.description}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#f16521] transition-transform group-hover:translate-x-0.5">
                  Open {item.title} <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </MonitoringAuthGate>
  );
}
