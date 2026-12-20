import React, { useEffect, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import {
  getCertificateVerificationStats,
  type CertificateVerificationStats,
} from '../../services/verification';

const METHOD_LABEL: Record<string, string> = { CODE: 'Mã / QR', PDF: 'Upload PDF' };

const RESULT_LABEL: Record<string, { label: string; tone: string }> = {
  VALID: { label: 'Hợp lệ', tone: 'text-emerald-700' },
  UNVERIFIED: { label: 'Không xác thực được', tone: 'text-red-700' },
  REVOKED: { label: 'Đã thu hồi', tone: 'text-red-700' },
  EXPIRED: { label: 'Đã hết hạn', tone: 'text-amber-700' },
  PENDING: { label: 'Chưa phát hành', tone: 'text-amber-700' },
  NOT_FOUND: { label: 'Không tìm thấy', tone: 'text-slate-600' },
  INVALID: { label: 'Dữ liệu lỗi', tone: 'text-red-700' },
};

const formatDateTime = (value: string | null) =>
  value ? new Date(value).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '—';

type StatsState =
  | { kind: 'loading' }
  | { kind: 'ready'; stats: CertificateVerificationStats }
  | { kind: 'error' };

/**
 * Thong ke xac thuc cua mot chung chi: so lan duoc tra cuu, so lan hop le, lan gan nhat
 * va 5 luot gan nhat. Hien trong chi tiet chung chi cho Admin / Can bo dao tao.
 */
const CertificateVerificationStatsCard: React.FC<{ code: string }> = ({ code }) => {
  const [state, setState] = useState<StatsState>({ kind: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    getCertificateVerificationStats(code, controller.signal)
      .then((stats) => setState({ kind: 'ready', stats }))
      .catch(() => {
        if (!controller.signal.aborted) setState({ kind: 'error' });
      });
    return () => controller.abort();
  }, [code]);

  return (
    <div className="mt-5 pt-4 border-t border-slate-200">
      <div className="flex items-center gap-2 mb-3">
        <BarChart3 className="w-4 h-4 text-blue-600" />
        <h4 className="text-sm font-semibold text-slate-900">Lượt xác thực chứng chỉ này</h4>
      </div>

      {state.kind === 'loading' && <p role="status" className="text-xs text-slate-500">Đang tải thống kê…</p>}
      {state.kind === 'error' && <p className="text-xs text-slate-500">Không tải được thống kê xác thực.</p>}

      {state.kind === 'ready' && state.stats.total === 0 && (
        <p className="text-xs text-slate-500">Chưa có ai tra cứu chứng chỉ này.</p>
      )}

      {state.kind === 'ready' && state.stats.total > 0 && (
        <div className="space-y-3">
          <dl className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-white border border-slate-200 p-2">
              <dt className="text-[11px] text-slate-500">Tổng lượt</dt>
              <dd className="text-lg font-bold text-slate-900">{state.stats.total.toLocaleString('vi-VN')}</dd>
            </div>
            <div className="rounded-lg bg-white border border-slate-200 p-2">
              <dt className="text-[11px] text-slate-500">Hợp lệ</dt>
              <dd className="text-lg font-bold text-emerald-700">{state.stats.valid.toLocaleString('vi-VN')}</dd>
            </div>
            <div className="rounded-lg bg-white border border-slate-200 p-2">
              <dt className="text-[11px] text-slate-500">Gần nhất</dt>
              <dd className="text-xs font-semibold text-slate-900 mt-1">{formatDateTime(state.stats.lastVerifiedAt)}</dd>
            </div>
          </dl>

          <ul className="divide-y divide-slate-100 rounded-lg bg-white border border-slate-200 text-xs">
            {state.stats.recent.map((item) => {
              const result = item.result ? RESULT_LABEL[item.result] : undefined;
              return (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <span className="text-slate-600">{formatDateTime(item.verifiedAt)}</span>
                  <span className="text-slate-500">{item.method ? METHOD_LABEL[item.method] ?? item.method : '—'}</span>
                  <span className={`font-semibold ${result?.tone ?? 'text-slate-600'}`}>
                    {result?.label ?? item.result ?? '—'}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
};

export default CertificateVerificationStatsCard;
