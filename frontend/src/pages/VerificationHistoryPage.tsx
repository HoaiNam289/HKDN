import { useCallback, useEffect, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Download, FileText, Hash, History, RefreshCw } from 'lucide-react';
import Button from '../components/common/Button';
import PageHeader from '../components/common/PageHeader';
import StatusBadge from '../components/common/StatusBadge';
import VerificationFilterBar from '../components/verify/VerificationFilterBar';
import VerificationSummaryCards from '../components/verify/VerificationSummaryCards';
import {
  downloadVerificationCsv,
  getVerificationHistory,
  getVerificationSummary,
  type VerificationLog,
  type VerificationLogFilter,
  type VerificationLogPage,
  type VerificationStatus,
  type VerificationSummary,
} from '../services/verification';

type BadgeStatus = 'success' | 'warning' | 'danger' | 'info' | 'default';

const PAGE_SIZE = 20;

const RESULT_VIEW: Record<VerificationStatus, { label: string; badge: BadgeStatus }> = {
  VALID: { label: 'Hợp lệ', badge: 'success' },
  UNVERIFIED: { label: 'Không xác thực được', badge: 'danger' },
  REVOKED: { label: 'Đã thu hồi', badge: 'danger' },
  PENDING: { label: 'Chưa phát hành', badge: 'warning' },
  EXPIRED: { label: 'Đã hết hạn', badge: 'warning' },
  NOT_FOUND: { label: 'Không tìm thấy', badge: 'default' },
  INVALID: { label: 'Dữ liệu lỗi', badge: 'danger' },
};

/** Ket qua rieng cua xac thuc hoc lieu (cac ket qua con lai dung chung nhan voi chung chi). */
const MATERIAL_RESULT_VIEW: Record<string, { label: string; badge: BadgeStatus }> = {
  VALID: { label: 'Xác thực', badge: 'success' },
  UNVERIFIED: { label: 'Chữ ký không hợp lệ', badge: 'danger' },
  UNSIGNED: { label: 'Chưa ký số', badge: 'warning' },
  PENDING: { label: 'Chưa được duyệt', badge: 'warning' },
  ARCHIVED: { label: 'Đã ngừng sử dụng', badge: 'default' },
};

const resultView = (item: VerificationLog) => {
  if (!item.result) return undefined;
  if (item.method === 'MATERIAL' && MATERIAL_RESULT_VIEW[item.result]) return MATERIAL_RESULT_VIEW[item.result];
  return RESULT_VIEW[item.result as VerificationStatus];
};

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });

const emptyPage: VerificationLogPage = { items: [], total: 0, page: 0, size: PAGE_SIZE };

/** Lich su xac thuc chung chi: ai da xac thuc chung chi nao, luc nao, ket qua ra sao. */
export default function VerificationHistoryPage() {
  const [data, setData] = useState<VerificationLogPage>(emptyPage);
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState<VerificationLogFilter>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState<VerificationSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const exportCsv = async () => {
    setExporting(true);
    setError('');
    try {
      await downloadVerificationCsv(filter);
    } catch {
      setError('Không thể xuất file CSV. Vui lòng thử lại.');
    } finally {
      setExporting(false);
    }
  };

  const loadSummary = useCallback(async () => {
    setSummaryLoading(true);
    try {
      setSummary(await getVerificationSummary());
    } catch {
      // Thong ke loi thi van hien bang lich su; the hien so cu (hoac 0).
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await getVerificationHistory(page, PAGE_SIZE, filter));
    } catch {
      setError('Không thể tải lịch sử xác thực. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  }, [page, filter]);

  const applyFilter = (next: VerificationLogFilter) => {
    setPage(0);
    setFilter(next);
  };

  const filtering = Object.values(filter).some((value) => value !== undefined && value !== '');

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void loadSummary(); }, [loadSummary]);

  const totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  const from = data.total === 0 ? 0 : page * PAGE_SIZE + 1;
  const to = Math.min((page + 1) * PAGE_SIZE, data.total);

  return (
    <div className="w-full min-h-screen bg-[#F8FAFC] p-4 sm:p-6 lg:p-8 font-sans">
      <div className="max-w-7xl mx-auto space-y-6">
        <PageHeader
          title="Lịch sử xác thực"
          description="Các lần tra cứu và xác thực chứng chỉ, học liệu số trên cổng công khai"
          action={
            <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              icon={<Download className="w-4 h-4" />}
              onClick={() => void exportCsv()}
              disabled={exporting || loading || data.total === 0}
              title="Tải danh sách đang hiển thị (theo bộ lọc, tối đa 5.000 dòng)"
            >
              {exporting ? 'Đang xuất...' : 'Xuất CSV'}
            </Button>
            <Button
              variant="secondary"
              icon={<RefreshCw className="w-4 h-4" />}
              onClick={() => {
                void load();
                void loadSummary();
              }}
              disabled={loading}
            >
              Làm mới
            </Button>
            </div>
          }
        />

        <VerificationSummaryCards summary={summary} loading={summaryLoading} />

        <VerificationFilterBar value={filter} onApply={applyFilter} disabled={loading} />

        {error && (
          <div role="status" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
            <History className="w-5 h-5 text-blue-600" />
            <h2 className="font-semibold text-slate-900">
              {filtering ? 'Kết quả lọc' : 'Danh sách lượt xác thực'}
            </h2>
            <span className="text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">{data.total}</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-6 py-3">Thời gian</th>
                  <th className="px-6 py-3">Chứng chỉ / Học liệu</th>
                  <th className="px-6 py-3">Cách xác thực</th>
                  <th className="px-6 py-3">Kết quả</th>
                  <th className="px-6 py-3">Địa chỉ IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-10 text-center text-slate-500">Đang tải...</td>
                  </tr>
                ) : data.items.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-10 text-center text-slate-500">
                      {filtering ? 'Không có lượt xác thực nào khớp bộ lọc.' : 'Chưa có lượt xác thực nào.'}
                    </td>
                  </tr>
                ) : (
                  data.items.map((item) => {
                    const view = resultView(item);
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/60">
                        <td className="px-6 py-3 whitespace-nowrap text-slate-700">{formatDateTime(item.verifiedAt)}</td>
                        <td className={`px-6 py-3 text-slate-900 ${item.method === 'MATERIAL' ? '' : 'font-mono'}`}>
                          {item.certificateCode || '—'}
                        </td>
                        <td className="px-6 py-3">
                          <span className="inline-flex items-center gap-1.5 text-slate-700">
                            {item.method === 'MATERIAL' ? (
                              <><BookOpen className="w-4 h-4 text-slate-400" /> Học liệu số</>
                            ) : item.method === 'PDF' ? (
                              <><FileText className="w-4 h-4 text-slate-400" /> Upload PDF</>
                            ) : (
                              <><Hash className="w-4 h-4 text-slate-400" /> Mã / QR</>
                            )}
                          </span>
                        </td>
                        <td className="px-6 py-3">
                          <StatusBadge status={view?.badge ?? 'default'} dot>
                            {view?.label ?? item.result ?? '—'}
                          </StatusBadge>
                        </td>
                        <td className="px-6 py-3 font-mono text-xs text-slate-500">{item.ipAddress || '—'}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="px-6 py-3 border-t border-slate-100 flex items-center justify-between text-sm text-slate-600">
            <span>
              {from}–{to} / {data.total}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                icon={<ChevronLeft className="w-4 h-4" />}
                onClick={() => setPage((current) => Math.max(current - 1, 0))}
                disabled={loading || page === 0}
              >
                Trước
              </Button>
              <span className="text-xs">
                Trang {page + 1} / {totalPages}
              </span>
              <Button
                variant="ghost"
                icon={<ChevronRight className="w-4 h-4" />}
                onClick={() => setPage((current) => current + 1)}
                disabled={loading || page + 1 >= totalPages}
              >
                Sau
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export { VerificationHistoryPage };
