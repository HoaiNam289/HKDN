import { useEffect, useRef, useState } from 'react';
import { Award, Building, Calendar, Check, Copy, Download, Eye, Filter, Hash, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import Modal from '../../components/common/Modal';
import StatusBadge, { type StatusBadgeProps } from '../../components/common/StatusBadge';
import {
  getCertificateDocument,
  getMyCertificates,
  type StudentCertificate,
  type StudentCertificateStatus,
} from '../../services/studentCertificates';

const statusLabels: Record<StudentCertificateStatus, { label: string; badge: StatusBadgeProps['status'] }> = {
  DRAFT: { label: 'Bản nháp', badge: 'default' },
  PENDING_BLOCKCHAIN: { label: 'Chờ ghi blockchain', badge: 'warning' },
  ISSUED: { label: 'Đã cấp', badge: 'success' },
  REVOKED: { label: 'Đã thu hồi', badge: 'danger' },
  FAILED: { label: 'Phát hành thất bại', badge: 'danger' },
};

function CertificateBadge({ status }: { status: StudentCertificateStatus }) {
  const view = statusLabels[status];
  return <StatusBadge status={view?.badge ?? 'default'} dot>{view?.label ?? 'Chưa rõ trạng thái'}</StatusBadge>;
}

const dateFormat = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit', month: '2-digit', year: 'numeric',
});

function formatDate(value: string | null) {
  if (!value) return 'Chưa có ngày cấp';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : dateFormat.format(date);
}

function CopyValue({ value, label }: { value: string; label: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setState('copied');
    } catch {
      setState('failed');
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="break-all font-mono text-sm text-slate-900">{value}</span>
      <button type="button" aria-label={label} title={label} onClick={copy}
        className="rounded p-1 text-slate-500 hover:text-blue-700">
        {state === 'copied' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      </button>
      {state === 'failed' && <span role="status" className="text-xs">Hãy chọn và sao chép mã thủ công.</span>}
    </div>
  );
}

function DownloadPdf({ certificate, showLabel = false }: { certificate: StudentCertificate; showLabel?: boolean }) {
  const activeRequest = useRef<AbortController | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'failed'>('idle');
  useEffect(() => () => activeRequest.current?.abort(), []);

  const download = async () => {
    if (activeRequest.current) return;
    const controller = new AbortController();
    activeRequest.current = controller;
    setState('loading');
    try {
      const file = await getCertificateDocument(certificate.id, 'pdf', controller.signal);
      if (controller.signal.aborted) return;
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = certificate.code + '.pdf';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setState('idle');
    } catch {
      if (!controller.signal.aborted) setState('failed');
    } finally {
      activeRequest.current = null;
    }
  };

  return (
    <div>
      <button type="button" title="Tải chứng chỉ PDF" aria-label={'Tải PDF ' + certificate.code}
        disabled={state === 'loading'} onClick={download}
        className="inline-flex items-center gap-2 rounded-lg p-2 text-slate-600 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50">
        <Download className="h-4 w-4" />{showLabel && 'Tải chứng chỉ PDF'}
      </button>
      {state === 'failed' && <span role="alert" className="block text-xs text-red-700">Tải PDF thất bại. Hãy thử lại.</span>}
    </div>
  );
}

function CertificateQr({ id }: { id: string }) {
  const [src, setSrc] = useState<string | null>();
  useEffect(() => {
    const controller = new AbortController();
    let url: string | undefined;
    getCertificateDocument(id, 'qr', controller.signal)
      .then((file) => {
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(file);
        setSrc(url);
      })
      .catch(() => { if (!controller.signal.aborted) setSrc(null); });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [id]);

  if (src) return <img src={src} alt="Mã QR xác thực chứng chỉ" className="h-32 w-32" />;
  return <p role="status" className="text-sm text-slate-500">{src === null ? 'Không tải được mã QR.' : 'Đang tải mã QR…'}</p>;
}

function CertificateDetails({ certificate }: { certificate: StudentCertificate }) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-bold text-slate-900">{certificate.title}</h3>
        <CertificateBadge status={certificate.status} />
      </div>
      {certificate.description && <p className="text-slate-600">{certificate.description}</p>}
      <dl className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
        <div><dt className="text-xs text-slate-500">Mã chứng chỉ</dt>
          <dd><CopyValue value={certificate.code} label="Sao chép mã chứng chỉ" /></dd></div>
        <div><dt className="text-xs text-slate-500">Người nhận</dt>
          <dd>{certificate.recipientName}{certificate.recipientEmail && <span className="block text-xs">{certificate.recipientEmail}</span>}</dd></div>
        <div><dt className="text-xs text-slate-500">Đơn vị cấp</dt><dd>{certificate.issuerName}</dd></div>
        <div><dt className="text-xs text-slate-500">Ngày cấp</dt><dd>{formatDate(certificate.issuedAt)}</dd></div>
        {certificate.expiresAt && <div><dt className="text-xs text-slate-500">Ngày hết hạn</dt><dd>{formatDate(certificate.expiresAt)}</dd></div>}
        <div><dt className="text-xs text-slate-500">Chữ ký số</dt><dd>{certificate.signatureId ? 'Đã ký' : 'Chưa có chữ ký'}</dd></div>
        <div className="sm:col-span-2"><dt className="text-xs text-slate-500">Giao dịch blockchain</dt>
          <dd>{certificate.blockchainTxHash
            ? <CopyValue value={certificate.blockchainTxHash} label="Sao chép mã giao dịch" />
            : 'Chưa có mã giao dịch'}</dd></div>
        {certificate.revocationReason && <div className="sm:col-span-2"><dt className="text-xs text-slate-500">Lý do thu hồi</dt><dd>{certificate.revocationReason}</dd></div>}
      </dl>
      <div className="flex flex-wrap items-center gap-4">
        <CertificateQr id={certificate.id} />
        <div className="space-y-2">
          <Link to={'/verify?code=' + encodeURIComponent(certificate.code)} className="text-sm font-semibold text-blue-700 hover:underline">Xác thực chứng chỉ</Link>
          <DownloadPdf certificate={certificate} showLabel />
        </div>
      </div>
    </div>
  );
}

type ListState =
  | { kind: 'loading' | 'error' }
  | { kind: 'ready'; certificates: StudentCertificate[] };

function StudentCertificateList() {
  const [list, setList] = useState<ListState>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selected, setSelected] = useState<StudentCertificate | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    getMyCertificates(controller.signal)
      .then((certificates) => {
        if (!controller.signal.aborted) setList({ kind: 'ready', certificates });
      })
      .catch(() => {
        if (!controller.signal.aborted) setList({ kind: 'error' });
      });
    return () => controller.abort();
  }, [attempt]);

  const query = searchQuery.trim().toLocaleLowerCase('vi');
  const certificates = list.kind === 'ready' ? list.certificates : [];
  const filtered = certificates.filter((certificate) =>
    (statusFilter === 'all' || certificate.status === statusFilter)
    && (certificate.title.toLocaleLowerCase('vi').includes(query) || certificate.code.toLocaleLowerCase('vi').includes(query)),
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 page-transition">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between mb-8 gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">Chứng chỉ của tôi</h1>
          <p className="text-sm text-slate-500 mt-1">Quản lý và theo dõi tất cả chứng chỉ đã nhận</p>
        </div>
        {list.kind === 'ready' && <span className="flex items-center gap-2 text-xs text-slate-500">
          <Award className="w-4 h-4 text-blue-600" /> Tổng: <strong>{certificates.length}</strong> chứng chỉ
        </span>}
      </div>

      {list.kind === 'loading' && <p role="status" className="py-12 text-center text-slate-500">Đang tải chứng chỉ…</p>}
      {list.kind === 'error' && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Không thể tải danh sách chứng chỉ.{' '}
          <button type="button" className="font-semibold underline" onClick={() => {
            setList({ kind: 'loading' });
            setAttempt((value) => value + 1);
          }}>Thử lại</button>
        </div>
      )}
      {list.kind === 'ready' && certificates.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
          <Award className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="font-medium text-slate-600">Chưa có chứng chỉ</p>
        </div>
      )}
      {certificates.length > 0 && (
        <>
          <div className="flex flex-col sm:flex-row gap-3 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input type="search" aria-label="Tìm theo tên hoặc mã chứng chỉ" placeholder="Tìm kiếm theo tên hoặc mã chứng chỉ..."
                value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
            </div>
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              <select aria-label="Trạng thái chứng chỉ" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
                className="pl-10 pr-8 py-2.5 rounded-xl border border-slate-200 bg-white text-sm cursor-pointer appearance-none min-w-[160px]">
                <option value="all">Tất cả trạng thái</option>
                {Object.entries(statusLabels).map(([value, status]) => <option key={value} value={value}>{status.label}</option>)}
              </select>
            </div>
          </div>
          {filtered.length === 0 && <p role="status" className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-600">Không tìm thấy chứng chỉ phù hợp</p>}
          <div className="grid gap-4">
            {filtered.map((certificate) => (
              <article key={certificate.id} className="group flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
                <div className="flex min-w-0 flex-1 items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><Award className="h-6 w-6" /></div>
                  <div className="min-w-0">
                    <h3 className="break-words font-bold text-slate-900">{certificate.title}</h3>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span className="flex items-center gap-1"><Building className="h-3.5 w-3.5" />{certificate.issuerName}</span>
                      <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{formatDate(certificate.issuedAt)}</span>
                      <span className="flex items-center gap-1 font-mono"><Hash className="h-3.5 w-3.5" />{certificate.code}</span>
                    </div>
                    {certificate.description && <p className="mt-2 line-clamp-2 text-xs text-slate-500">{certificate.description}</p>}
                    <div className="mt-3 flex flex-wrap gap-2 text-xs">
                      <StatusBadge status={certificate.signatureId ? 'success' : 'default'}>
                        {certificate.signatureId ? 'Đã ký' : 'Chưa có chữ ký'}
                      </StatusBadge>
                      <StatusBadge status={certificate.blockchainTxHash ? 'info' : 'default'}>
                        {certificate.blockchainTxHash ? 'Có mã giao dịch blockchain' : 'Chưa có mã giao dịch blockchain'}
                      </StatusBadge>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <CertificateBadge status={certificate.status} />
                  <button type="button" title="Xem chi tiết" aria-label={'Xem chi tiết ' + certificate.code}
                    className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-700" onClick={() => setSelected(certificate)}>
                    <Eye className="h-4 w-4" />
                  </button>
                  <DownloadPdf certificate={certificate} />
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      <Modal isOpen={!!selected} onClose={() => setSelected(null)} title="Chi tiết chứng chỉ" size="lg">
        {selected && <CertificateDetails key={selected.id} certificate={selected} />}
      </Modal>
    </div>
  );
}

export default function MyCertificates() {
  const { user } = useAuth();
  return user ? <StudentCertificateList key={user.id} /> : null;
}
