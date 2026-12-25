import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  FileText,
  FileUp,
  Layers,
  Link as LinkIcon,
  Loader2,
  PenLine,
  X,
} from 'lucide-react';
import Button from '../common/Button';
import StatusBadge from '../common/StatusBadge';
import {
  verificationErrorMessage,
  verifyMaterial,
  type MaterialVerificationResult,
  type MaterialVerificationStatus,
} from '../../services/verification';

type BadgeStatus = 'success' | 'warning' | 'danger' | 'info' | 'default';

/** Nhan hien thi cho tung ket qua xac thuc hoc lieu. */
const MATERIAL_VIEW: Record<MaterialVerificationStatus, { label: string; badge: BadgeStatus; detail: string }> = {
  VALID: {
    label: 'Học liệu xác thực',
    badge: 'success',
    detail: 'File trùng khớp với học liệu đã được duyệt và ký số. Nội dung chưa bị chỉnh sửa.',
  },
  UNVERIFIED: {
    label: 'Không xác thực được',
    badge: 'danger',
    detail: 'Tìm thấy học liệu nhưng chữ ký số không khớp. Không nên sử dụng file này.',
  },
  UNSIGNED: {
    label: 'Chưa được ký số',
    badge: 'warning',
    detail: 'File thuộc học liệu đã duyệt nhưng phiên bản này chưa được ký số.',
  },
  PENDING: {
    label: 'Chưa được duyệt',
    badge: 'warning',
    detail: 'File có trên hệ thống nhưng học liệu chưa được duyệt nên chưa có chữ ký số.',
  },
  ARCHIVED: {
    label: 'Đã ngừng sử dụng',
    badge: 'default',
    detail: 'Học liệu này đã được lưu trữ và không còn được phát hành.',
  },
  NOT_FOUND: {
    label: 'Không tìm thấy',
    badge: 'default',
    detail: 'Không có học liệu nào trùng khớp. File có thể đã bị chỉnh sửa hoặc không do hệ thống phát hành.',
  },
  INVALID: {
    label: 'File không hợp lệ',
    badge: 'danger',
    detail: 'Không đọc được file. Vui lòng chọn lại file học liệu.',
  },
};

/** Ket qua doi chieu Blockchain cua phien ban hoc lieu. */
const CHAIN_VIEW: Record<string, { label: string; badge: BadgeStatus }> = {
  CONFIRMED: { label: 'Khớp dữ liệu on-chain', badge: 'success' },
  REVOKED: { label: 'Đã thu hồi on-chain', badge: 'danger' },
  MISMATCH: { label: 'Không có trên Blockchain', badge: 'danger' },
  UNAVAILABLE: { label: 'Chưa đối chiếu được', badge: 'default' },
};

/** Khi chu ky dung nhung Blockchain khong xac nhan, ket qua UNVERIFIED mang ly do nay. */
const CHAIN_UNVERIFIED_VIEW: Record<string, { label: string; detail: string }> = {
  REVOKED: {
    label: 'Phiên bản đã bị thu hồi',
    detail: 'Chữ ký số đúng nhưng phiên bản học liệu này đã bị thu hồi trên Blockchain. Không nên sử dụng file này.',
  },
  MISMATCH: {
    label: 'Không có trên Blockchain',
    detail: 'Chữ ký số đúng nhưng mã băm của file chưa được ghi trên Blockchain, nên chưa thể xác nhận đầy đủ.',
  },
};

const formatDateTime = (value: string | null): string =>
  value ? new Date(value).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '—';

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

/** Xac thuc file hoc lieu so: tai file len, he thong so ma bam va chu ky so. */
const MaterialVerifyPanel: React.FC = () => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<MaterialVerificationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0] ?? null;
    setFile(picked);
    setResult(null);
    setError('');
  };

  const clearFile = () => {
    setFile(null);
    setResult(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!file) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      setResult(await verifyMaterial(file));
    } catch (error) {
      setError(verificationErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  const baseView = result ? MATERIAL_VIEW[result.status] ?? MATERIAL_VIEW.INVALID : null;
  // UNVERIFIED co the do chu ky sai hoac do Blockchain (thu hoi / khong co ban ghi): hien dung ly do.
  const chainReason =
    result?.status === 'UNVERIFIED' && result.blockchainStatus
      ? CHAIN_UNVERIFIED_VIEW[result.blockchainStatus]
      : undefined;
  const view = baseView && chainReason ? { ...baseView, ...chainReason } : baseView;
  const chain = result?.blockchainStatus ? CHAIN_VIEW[result.blockchainStatus] : undefined;

  return (
    <div className="space-y-5">
      <form onSubmit={handleSubmit} className="space-y-4">
        <input ref={inputRef} type="file" accept=".pdf" className="hidden" onChange={handleFileChange} />

        {!file ? (
          <div
            role="button"
            tabIndex={0}
            onClick={() => inputRef.current?.click()}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') inputRef.current?.click();
            }}
            className="border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-2xl p-8 text-center cursor-pointer transition-all duration-200 bg-slate-50/40 hover:bg-blue-50/30 flex flex-col items-center justify-center gap-3"
          >
            <div className="w-14 h-14 rounded-full bg-blue-100/70 text-blue-600 flex items-center justify-center">
              <BookOpen className="w-7 h-7 stroke-[1.8]" />
            </div>
            <div>
              <p className="text-base font-semibold text-slate-800">Chọn file học liệu để xác thực</p>
              <p className="text-xs text-slate-400 mt-1">
                File PDF tải từ thư viện học liệu số. Hệ thống so mã băm SHA-256 và chữ ký số.
              </p>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">{file.name}</p>
                <p className="text-xs text-slate-500 mt-0.5">{formatFileSize(file.size)}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={clearFile}
              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
              aria-label="Xóa file đã chọn"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={!file || loading}
          icon={<FileUp className="w-4 h-4" />}
          className="w-full sm:w-auto"
        >
          Xác thực học liệu
        </Button>
      </form>

      {loading && (
        <div className="rounded-2xl border border-slate-200 p-6 text-center flex flex-col items-center gap-2">
          <Loader2 className="w-7 h-7 text-blue-600 animate-spin" />
          <p className="text-sm text-slate-600">Đang kiểm tra mã băm và chữ ký số...</p>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <p className="text-sm font-medium">{error}</p>
        </div>
      )}

      {result && view && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-900">Kết quả xác thực học liệu</h3>
            <StatusBadge status={view.badge} dot>
              {view.label}
            </StatusBadge>
          </div>
          <p className="text-sm text-slate-600">{view.detail}</p>

          {result.title && (
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                <dt className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
                  <BookOpen className="w-3.5 h-3.5" /> Học liệu
                </dt>
                <dd className="font-semibold text-slate-900">{result.title}</dd>
                {(result.author || result.subject) && (
                  <dd className="text-xs text-slate-500 mt-0.5">
                    {[result.author, result.subject].filter(Boolean).join(' · ')}
                  </dd>
                )}
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                <dt className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
                  <Layers className="w-3.5 h-3.5" /> Phiên bản
                </dt>
                <dd className="font-semibold text-slate-900">
                  Phiên bản {result.versionNumber}
                  {result.latestVersion ? ' (mới nhất)' : ` / mới nhất là ${result.currentVersion}`}
                </dd>
                {!result.latestVersion && (
                  <dd className="text-xs text-amber-700 mt-0.5">Đã có phiên bản mới hơn, nên tải bản mới nhất.</dd>
                )}
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                <dt className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
                  <PenLine className="w-3.5 h-3.5" /> Người duyệt và ký số
                </dt>
                <dd className="font-semibold text-slate-900">{result.signedBy ?? '—'}</dd>
                <dd className="text-xs text-slate-500 mt-0.5">{formatDateTime(result.signedAt)}</dd>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                <dt className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Chữ ký số
                </dt>
                <dd>
                  <StatusBadge status={result.signatureValid ? 'success' : 'default'}>
                    {result.signatureValid ? 'Hợp lệ (RSA-PSS / SHA-256)' : 'Không có hoặc không hợp lệ'}
                  </StatusBadge>
                </dd>
              </div>
            </dl>
          )}

          {chain && (
            <div className="rounded-xl border border-slate-200 p-3 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                  <LinkIcon className="w-3.5 h-3.5" /> Blockchain
                </span>
                <StatusBadge status={chain.badge} dot>
                  {chain.label}
                </StatusBadge>
              </div>
              {(result.blockchainBlockNumber != null || result.blockchainNetwork || result.blockchainConfirmedAt) && (
                <p className="text-slate-600">
                  {result.blockchainBlockNumber != null && <>Block #{result.blockchainBlockNumber} · </>}
                  {result.blockchainNetwork && <>{result.blockchainNetwork} · </>}
                  Xác nhận lúc {formatDateTime(result.blockchainConfirmedAt)}
                </p>
              )}
              {result.blockchainTxHash && (
                <p className="font-mono text-[11px] text-slate-600 bg-slate-50 px-2 py-1 rounded border border-slate-200 break-all">
                  {result.blockchainTxHash}
                </p>
              )}
            </div>
          )}

          {result.contentHash && (
            <div className="text-xs">
              <p className="text-slate-500 mb-1">Mã băm SHA-256 của file:</p>
              <p className="font-mono text-[11px] text-slate-600 bg-slate-50 px-2 py-1 rounded border border-slate-200 break-all">
                {result.contentHash}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default MaterialVerifyPanel;
