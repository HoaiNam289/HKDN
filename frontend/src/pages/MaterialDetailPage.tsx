import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Layers,
  RefreshCw,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import {
  materialService,
  type MaterialDetailResponse,
  type MaterialVersionResponse,
} from '../services/materialService';
import {
  verifyMaterial,
  type MaterialVerificationResult,
} from '../services/verification';
import Button from '../components/common/Button';
import StatusBadge from '../components/common/StatusBadge';
import { useAuth } from '../auth/AuthContext';

const formatFileSize = (bytes?: number): string => {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
};

const formatDateTime = (dateStr?: string | null): string => {
  if (!dateStr) return '—';
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(dateStr));
  } catch {
    return dateStr;
  }
};

export const MaterialDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const libraryPath = location.state?.from === '/student/materials' ? '/student/materials' : '/materials';
  const { hasRole } = useAuth();

  const [material, setMaterial] = useState<MaterialDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [retryingBlockchain, setRetryingBlockchain] = useState(false);
  const [integrityResult, setIntegrityResult] =
    useState<MaterialVerificationResult | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    materialService
      .getDetail(id)
      .then((data) => {
        if (active) {
          setMaterial(data);
          setIntegrityResult(null);
          setError('');
        }
      })
      .catch(() => {
        if (active) {
          setMaterial(null);
          setError('Không thể tải thông tin chi tiết học liệu.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const handleDownloadLatest = async () => {
    if (!material?.latestVersion) return;
    setError('');
    setDownloading(true);
    try {
      await materialService.downloadLatest(
        material.id,
        material.latestVersion.originalFilename
      );
    } catch {
      setError('Không thể tải tệp học liệu.');
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadVersion = async (ver: MaterialVersionResponse) => {
    setError('');
    try {
      await materialService.downloadVersion(ver.id, ver.originalFilename);
    } catch {
      setError(`Không thể tải phiên bản v${ver.versionNumber}.`);
    }
  };

  const handleCheckIntegrity = async () => {
    if (!material?.latestVersion) return;
    setError('');
    setVerifying(true);
    try {
      const file = await materialService.fetchLatestFile(
        material.id,
        material.latestVersion.originalFilename
      );
      const result = await verifyMaterial(file);
      setIntegrityResult(result);
    } catch {
      setError('Không thể kiểm tra chữ ký số của học liệu.');
    } finally {
      setVerifying(false);
    }
  };

  const handleRetryBlockchain = async () => {
    if (!material?.latestVersion) return;
    setError('');
    setRetryingBlockchain(true);
    try {
      await materialService.retryBlockchain(material.latestVersion.id);
      setMaterial(await materialService.getDetail(material.id));
    } catch {
      setError('Không thể xử lý lại giao dịch Blockchain.');
    } finally {
      setRetryingBlockchain(false);
    }
  };

  if (loading || (material && material.id !== id)) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12 text-center text-sm text-slate-500">
        Đang tải thông tin học liệu...
      </div>
    );
  }

  if (!material) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12 space-y-4">
        <Button
          variant="secondary"
          size="sm"
          icon={<ArrowLeft className="w-4 h-4" />}
          onClick={() => navigate(libraryPath)}
        >
          Quay lại
        </Button>
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error || 'Không tìm thấy học liệu.'}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex items-center justify-between gap-4">
        <Button
          variant="secondary"
          size="sm"
          icon={<ArrowLeft className="w-4 h-4" />}
          onClick={() => navigate(libraryPath)}
        >
          Quay lại thư viện
        </Button>

        <StatusBadge
          status={
            material.reviewStatus === 'APPROVED'
              ? 'success'
              : material.reviewStatus === 'REJECTED'
                ? 'danger'
                : 'warning'
          }
          dot
        >
          {material.reviewStatus === 'APPROVED'
            ? 'Đã duyệt'
            : material.reviewStatus === 'REJECTED'
              ? 'Bị từ chối'
              : 'Chờ duyệt'}
        </StatusBadge>
      </div>

      {/* Main Info Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              {(material.subjectName || material.subject) && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
                  <BookOpen className="w-3.5 h-3.5" />
                  {material.subjectName || material.subject}
                </span>
              )}
              {material.materialTypeName && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                  <Layers className="w-3.5 h-3.5" />
                  {material.materialTypeName}
                </span>
              )}
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono bg-slate-100 text-slate-700">
                {material.latestVersion
                  ? `Phiên bản v${material.latestVersion.versionNumber}`
                  : 'Chưa có tệp'}
              </span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900">
              {material.title}
            </h1>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            {material.latestVersion && (
              <>
                <Button
                  variant="secondary"
                  size="md"
                  icon={<ShieldCheck className="w-4 h-4" />}
                  isLoading={verifying}
                  onClick={() => void handleCheckIntegrity()}
                >
                  Kiểm tra toàn vẹn
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  icon={<Download className="w-4 h-4" />}
                  isLoading={downloading}
                  onClick={() => void handleDownloadLatest()}
                >
                  Tải tệp PDF
                </Button>
                {(hasRole('ADMIN') || hasRole('ISSUER')) &&
                  material.latestVersion.blockchainStatus &&
                  material.latestVersion.blockchainStatus !== 'CONFIRMED' && (
                    <Button
                      variant="secondary"
                      size="md"
                      icon={<RefreshCw className="w-4 h-4" />}
                      isLoading={retryingBlockchain}
                      onClick={() => void handleRetryBlockchain()}
                    >
                      Thử ghi lại Blockchain
                    </Button>
                  )}
              </>
            )}
          </div>
        </div>

        {integrityResult && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-xs space-y-1 ${
              integrityResult.status === 'VALID' &&
              integrityResult.signatureValid
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : integrityResult.status === 'UNSIGNED' ||
                    integrityResult.status === 'PENDING'
                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                  : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            <p className="font-semibold text-sm">
              {integrityResult.status === 'VALID' &&
              integrityResult.signatureValid
                ? 'Xác thực toàn vẹn thành công (Chữ ký số RSA hợp lệ)'
                : `Trạng thái xác thực: ${integrityResult.status}`}
            </p>
            <p>{integrityResult.message}</p>
            {integrityResult.signedBy && (
              <p>
                Người ký duyệt: <strong>{integrityResult.signedBy}</strong>
                {integrityResult.signedAt &&
                  ` · Lúc ${formatDateTime(integrityResult.signedAt)}`}
              </p>
            )}
            {integrityResult.contentHash && (
              <p className="font-mono break-all">
                SHA-256: {integrityResult.contentHash}
              </p>
            )}
            {integrityResult.blockchainStatus && (
              <p>Blockchain: <strong>{integrityResult.blockchainStatus}</strong>{integrityResult.blockchainTxHash ? ` · ${integrityResult.blockchainTxHash}` : ''}{integrityResult.blockchainConfirmedAt ? ` · ${formatDateTime(integrityResult.blockchainConfirmedAt)}` : ''}</p>
            )}
          </div>
        )}

        {material.latestVersion && (
          <div className="mt-4 rounded-lg border border-indigo-100 bg-indigo-50/60 px-4 py-3 text-xs text-slate-700">
            <p className="font-semibold text-indigo-900">Blockchain hoc lieu</p>
            <p className="mt-1">Trang thai: <strong>{material.latestVersion.blockchainStatus || 'CHUA GHI NHAN'}</strong>{material.latestVersion.blockchainNetwork ? ` · ${material.latestVersion.blockchainNetwork}` : ''}</p>
            {material.latestVersion.blockchainTxHash && <p className="mt-1 break-all font-mono">TxHash: {material.latestVersion.blockchainTxHash}</p>}
            {material.latestVersion.blockchainConfirmedAt && <p className="mt-1">Xac nhan: {formatDateTime(material.latestVersion.blockchainConfirmedAt)}{material.latestVersion.blockchainBlockNumber ? ` · Block ${material.latestVersion.blockchainBlockNumber}` : ''}</p>}
            {material.latestVersion.blockchainError && <p className="mt-1 text-red-700">{material.latestVersion.blockchainError}</p>}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 text-sm">
          <div className="flex items-center gap-2 text-slate-600">
            <UserIcon className="w-4 h-4 text-slate-400" />
            <span>
              Tác giả:{' '}
              <strong className="text-slate-900">
                {material.author || material.ownerName || '—'}
              </strong>
            </span>
          </div>
          <div className="flex items-center gap-2 text-slate-600">
            <Calendar className="w-4 h-4 text-slate-400" />
            <span>
              Ngày đăng:{' '}
              <strong className="text-slate-900">
                {formatDateTime(material.createdAt)}
              </strong>
            </span>
          </div>
          <div className="flex items-center gap-2 text-slate-600">
            {material.latestVersion?.signatureId ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span className="text-emerald-700 font-medium">
                  Đã ký số xác thực
                </span>
              </>
            ) : (
              <>
                <Clock className="w-4 h-4 text-amber-500" />
                <span className="text-amber-700 font-medium">
                  Chưa ký số RSA
                </span>
              </>
            )}
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100">
          <h2 className="text-sm font-semibold text-slate-900 mb-2">
            Mô tả tài liệu
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
            {material.description || 'Không có mô tả chi tiết.'}
          </p>
        </div>
      </div>

      {/* Version History Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
          <FileText className="w-5 h-5 text-blue-600" />
          <h2 className="font-semibold text-slate-900">
            Lịch sử phiên bản ({material.versions.length})
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-6 py-3">Phiên bản</th>
                <th className="px-6 py-3">Tên tệp</th>
                <th className="px-6 py-3">Dung lượng</th>
                <th className="px-6 py-3">Mã băm SHA-256</th>
                <th className="px-6 py-3">Ngày tải</th>
                <th className="px-6 py-3">Blockchain</th>
                <th className="px-6 py-3 text-right">Tải về</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {material.versions.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-6 py-10 text-center text-slate-500"
                  >
                    Chưa có phiên bản tệp nào.
                  </td>
                </tr>
              ) : (
                material.versions.map((ver) => (
                  <tr key={ver.id} className="hover:bg-slate-50">
                    <td className="px-6 py-4 font-mono font-semibold text-slate-900">
                      v{ver.versionNumber}
                    </td>
                    <td className="px-6 py-4 text-slate-700">
                      {ver.originalFilename}
                    </td>
                    <td className="px-6 py-4 text-slate-600">
                      {formatFileSize(ver.fileSize)}
                    </td>
                    <td
                      className="px-6 py-4 font-mono text-xs text-slate-500 max-w-[200px] truncate"
                      title={ver.contentHash}
                    >
                      {ver.contentHash}
                    </td>
                    <td className="px-6 py-4 text-slate-600 text-xs">
                      {formatDateTime(ver.createdAt)}
                    </td>
                    <td className="px-6 py-4 text-xs">
                      <span className={ver.blockchainStatus === 'CONFIRMED' ? 'font-semibold text-emerald-700' : 'text-slate-500'}>{ver.blockchainStatus || 'Chua ghi nhan'}</span>
                      {ver.blockchainTxHash && <div className="mt-1 max-w-[150px] truncate font-mono text-[10px] text-slate-400" title={ver.blockchainTxHash}>{ver.blockchainTxHash}</div>}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={<Download className="w-4 h-4" />}
                        onClick={() => void handleDownloadVersion(ver)}
                      >
                        Tải
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default MaterialDetailPage;
