'use client';

import { usePathname } from 'next/navigation';
import Header from '@/components/header';
import Footer from '@/components/footer';
import FacebookCustomerChat from '@/components/facebook-customer-chat';
import ScrollToTop from '@/components/scroll-to-top';

/**
 * Renders the public marketing header/footer on public routes while letting
 * authenticated `/dashboard/*` views own their dedicated app sidebar shell.
 */
export default function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isDashboard = pathname?.startsWith('/dashboard') ?? false;

  if (isDashboard) {
    return <main className="min-h-screen flex-1">{children}</main>;
  }

  return (
    <>
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
      <FacebookCustomerChat />
      <ScrollToTop />
    </>
  );
}
