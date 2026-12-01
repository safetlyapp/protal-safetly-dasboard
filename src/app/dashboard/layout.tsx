import type { Metadata } from 'next';
import DashboardShell from '@/components/dashboard-shell';
import { MonitoringProvider } from '@/components/monitoring-provider';

export const metadata: Metadata = {
  title: 'Dashboard',
  description: 'Seftly account dashboard.',
  robots: { index: false, follow: false },
};

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <MonitoringProvider>
      <DashboardShell>{children}</DashboardShell>
    </MonitoringProvider>
  );
}
