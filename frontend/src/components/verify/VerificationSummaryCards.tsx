import React from 'react';
import { CalendarDays, CheckCircle2, ShieldCheck, TrendingUp } from 'lucide-react';
import type { VerificationSummary } from '../../services/verification';

interface Props {
  summary: VerificationSummary | null;
  loading: boolean;
}

const formatNumber = (value: number) => value.toLocaleString('vi-VN');

/** Bon the thong ke tren dau trang Lich su xac thuc. */
const VerificationSummaryCards: React.FC<Props> = ({ summary, loading }) => {
  const total = summary?.total ?? 0;
  const validRate = total > 0 ? Math.round(((summary?.valid ?? 0) / total) * 100) : 0;
  const byMethod = summary?.byMethod ?? {};
  const show = (value: number | undefined) => (loading && !summary ? '…' : formatNumber(value ?? 0));

  const cards = [
    {
      label: 'Tổng lượt xác thực',
      value: show(summary?.total),
      note: `Mã/QR ${formatNumber(byMethod.CODE ?? 0)} · PDF ${formatNumber(byMethod.PDF ?? 0)} · Học liệu ${formatNumber(byMethod.MATERIAL ?? 0)}`,
      icon: ShieldCheck,
      tone: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Hôm nay',
      value: show(summary?.today),
      note: 'Tính từ 0h (giờ Việt Nam)',
      icon: CalendarDays,
      tone: 'bg-violet-50 text-violet-600',
    },
    {
      label: '7 ngày qua',
      value: show(summary?.last7Days),
      note: 'Gồm cả hôm nay',
      icon: TrendingUp,
      tone: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Tỷ lệ hợp lệ',
      value: loading && !summary ? '…' : `${validRate}%`,
      note: `${formatNumber(summary?.valid ?? 0)} lượt hợp lệ`,
      icon: CheckCircle2,
      tone: 'bg-emerald-50 text-emerald-600',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map(({ label, value, note, icon: Icon, tone }) => (
        <div key={label} className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 flex items-start gap-3">
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${tone}`}>
            <Icon className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">{label}</p>
            <p className="text-2xl font-bold text-slate-900 leading-tight mt-0.5">{value}</p>
            <p className="text-xs text-slate-400 mt-1 truncate" title={note}>{note}</p>
          </div>
        </div>
      ))}
    </div>
  );
};

export default VerificationSummaryCards;
