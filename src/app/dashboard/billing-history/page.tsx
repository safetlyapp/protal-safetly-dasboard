'use client';

import { useEffect, useState } from 'react';
import { Receipt } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type Payment = {
  orderId: string;
  transactionId: string;
  packageName: string;
  originalAmount: number | null;
  discountAmount: number | null;
  submittedAmount: number;
  verifiedAmount: number | null;
  status: string;
  paidAt: string;
};

export default function BillingHistoryPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const raw = window.localStorage.getItem('Seftly-account');
    if (!raw) {
      setLoading(false);
      return;
    }
    const account = JSON.parse(raw) as { role?: string; identifier?: string };
    const token = window.localStorage.getItem('Seftly-token') ?? '';
    fetch(
      `/api/dashboard?role=${account.role}&identifier=${encodeURIComponent(account.identifier ?? '')}`,
      { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' }
    )
      .then((response) => response.json())
      .then((data) => setPayments(data.paymentHistory ?? []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Card className="border-slate-200/80 shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
          <CardTitle className="flex items-center gap-2.5 text-lg">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-[#f16521]">
              <Receipt className="h-5 w-5" />
            </span>
            Payment Records
          </CardTitle>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
            {payments.length} payment{payments.length === 1 ? '' : 's'}
          </span>
        </CardHeader>
        <CardContent className="pt-5">
          {loading ? (
            <p className="py-10 text-center text-sm text-slate-500">
              Loading payment history…
            </p>
          ) : payments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 py-12 text-center">
              <p className="text-sm font-medium text-slate-700">No payment records found.</p>
              <p className="mt-1 text-xs text-slate-500">
                Completed subscription orders will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {payments.map((payment) => (
                <div
                  key={payment.orderId}
                  className="grid gap-4 rounded-xl border border-slate-200/80 bg-white p-4 transition hover:border-slate-300 md:grid-cols-[1.3fr_1fr_1fr_auto] md:items-center"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {payment.packageName}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Order: {payment.orderId}
                    </p>
                    <p className="text-xs text-slate-400">
                      {payment.paidAt
                        ? new Date(payment.paidAt).toLocaleString()
                        : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Original / Discount</p>
                    <p className="mt-0.5 font-medium text-slate-800">
                      ৳{(payment.originalAmount ?? payment.submittedAmount).toFixed(2)} / ৳
                      {(payment.discountAmount ?? 0).toFixed(2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Charged</p>
                    <p className="mt-0.5 font-semibold text-slate-900">
                      ৳{(payment.verifiedAmount ?? payment.submittedAmount).toFixed(2)}
                    </p>
                    <p className="text-xs text-slate-400">
                      TRX: {payment.transactionId}
                    </p>
                  </div>
                  <Badge
                    variant="outline"
                    className={`capitalize ${
                      payment.status === 'approved'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    {payment.status.replaceAll('_', ' ')}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
