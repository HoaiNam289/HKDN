import axios from 'axios';
import api from './api';

/** Ket qua xac thuc tra ve tu backend (khop voi VerificationResponse.java). */
export type VerificationStatus =
  | 'VALID'
  | 'UNVERIFIED'
  | 'REVOKED'
  | 'PENDING'
  | 'EXPIRED'
  | 'NOT_FOUND'
  | 'INVALID';

/**
 * CONFIRMED: ma bam co tren chuoi; REVOKED: co tren chuoi nhung da bi thu hoi;
 * MISMATCH: khong co tren chuoi; UNAVAILABLE: chua ket noi Blockchain.
 */
export type BlockchainStatus = 'CONFIRMED' | 'REVOKED' | 'MISMATCH' | 'UNAVAILABLE';

export interface VerificationResult {
  status: VerificationStatus;
  signatureValid: boolean;
  hashValid: boolean;
  code: string | null;
  title: string | null;
  recipientName: string | null;
  issuerName: string | null;
  issuedAt: string | null;
  expiresAt: string | null;
  message: string;
  contentHash: string | null;
  blockchainTxHash: string | null;
  /** Ket qua doi chieu Blockchain; null khi chung chi chua den buoc doi chieu. */
  blockchainStatus: BlockchainStatus | null;
  /** Thoi diem thu hoi (chi co khi status = REVOKED). */
  revokedAt: string | null;
  /** Ly do thu hoi do don vi cap ghi (chi co khi status = REVOKED). */
  revocationReason: string | null;
  /** Giao dich ghi chung chi len Blockchain (chi co khi da xac nhan). */
  blockchainBlockNumber: number | null;
  blockchainNetwork: string | null;
  blockchainConfirmedAt: string | null;
}

/** Ket qua xac thuc file hoc lieu (khop voi MaterialVerificationResponse.java). */
export type MaterialVerificationStatus =
  | 'VALID'
  | 'UNVERIFIED'
  | 'UNSIGNED'
  | 'PENDING'
  | 'ARCHIVED'
  | 'NOT_FOUND'
  | 'INVALID';

export interface MaterialVerificationResult {
  status: MaterialVerificationStatus;
  signatureValid: boolean;
  /** File la phien ban moi nhat cua hoc lieu. */
  latestVersion: boolean;
  title: string | null;
  author: string | null;
  subject: string | null;
  versionNumber: number | null;
  currentVersion: number | null;
  fileName: string | null;
  /** Nguoi duyet va ky so phien ban nay. */
  signedBy: string | null;
  signedAt: string | null;
  contentHash: string | null;
  blockchainStatus: string | null;
  blockchainTxHash: string | null;
  blockchainBlockNumber: number | null;
  blockchainConfirmedAt: string | null;
  blockchainNetwork: string | null;
  message: string;
}

export interface VerificationLog {
  id: string;
  /** Ma chung chi, hoac ten hoc lieu khi method = MATERIAL. */
  certificateCode: string | null;
  method: 'CODE' | 'PDF' | 'MATERIAL' | null;
  result: VerificationStatus | MaterialVerificationStatus | null;
  ipAddress: string | null;
  verifiedAt: string;
}

export interface VerificationLogPage {
  items: VerificationLog[];
  total: number;
  page: number;
  size: number;
}

/** Xac thuc bang ma chung chi (cong khai, khong can dang nhap). */
export const verifyByCode = async (code: string): Promise<VerificationResult> => {
  const { data } = await api.get<VerificationResult>(
    `/public/verify/certificates/${encodeURIComponent(code.trim())}`,
  );
  return data;
};

/** Xac thuc bang file PDF chung chi (cong khai, khong can dang nhap). */
export const verifyByPdf = async (file: File): Promise<VerificationResult> => {
  const form = new FormData();
  form.append('file', file);
  const { data } = await api.post<VerificationResult>('/public/verify/pdf', form);
  return data;
};

/** Xac thuc file hoc lieu so (cong khai, khong can dang nhap). */
export const verifyMaterial = async (file: File): Promise<MaterialVerificationResult> => {
  const form = new FormData();
  form.append('file', file);
  const { data } = await api.post<MaterialVerificationResult>('/public/verify/material', form);
  return data;
};

/** Bo loc lich su xac thuc; de trong = khong loc. Ngay dang yyyy-MM-dd. */
export interface VerificationLogFilter {
  method?: 'CODE' | 'PDF' | 'MATERIAL' | '';
  result?: string;
  q?: string;
  from?: string;
  to?: string;
}

/** Thong ke luot xac thuc (khop voi VerificationSummary.java). */
export interface VerificationSummary {
  total: number;
  today: number;
  last7Days: number;
  valid: number;
  byResult: Record<string, number>;
  byMethod: Record<string, number>;
}

/** Bo cac truong rong de khong gui len URL. */
const filterParams = (filter: VerificationLogFilter = {}) =>
  Object.fromEntries(Object.entries(filter).filter(([, value]) => value !== undefined && value !== ''));

/** Lich su xac thuc (chi Admin va Can bo dao tao), co the loc. */
export const getVerificationHistory = async (
  page = 0,
  size = 20,
  filter: VerificationLogFilter = {},
): Promise<VerificationLogPage> => {
  const { data } = await api.get<VerificationLogPage>('/issuer/verifications', {
    params: { page, size, ...filterParams(filter) },
  });
  return data;
};

/** Thong ke so luot xac thuc cho cac the tren dau trang lich su. */
export const getVerificationSummary = async (): Promise<VerificationSummary> => {
  const { data } = await api.get<VerificationSummary>('/issuer/verifications/summary');
  return data;
};

/** Tai file CSV lich su xac thuc (cung bo loc voi bang) va luu ve may. */
export const downloadVerificationCsv = async (filter: VerificationLogFilter = {}): Promise<void> => {
  const { data } = await api.get<Blob>('/issuer/verifications/export', {
    params: filterParams(filter),
    responseType: 'blob',
    timeout: 60000,
  });
  const url = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = url;
  link.download = `lich-su-xac-thuc-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

/**
 * Lay anh ma QR (PNG) cua chung chi theo ma chung chi (can dang nhap Admin / Can bo dao tao).
 * Tra ve null neu chung chi chua co tren he thong.
 */
export const getCertificateQrByCode = async (
  code: string,
  signal?: AbortSignal,
): Promise<Blob | null> => {
  try {
    const { data: certificate } = await api.get<{ id: string }>(
      `/certificates/code/${encodeURIComponent(code)}`,
      { signal },
    );
    const { data } = await api.get<Blob>(`/certificates/${encodeURIComponent(certificate.id)}/qr`, {
      responseType: 'blob',
      signal,
    });
    return data;
  } catch (error) {
    const status = (error as { response?: { status?: number } }).response?.status;
    if (status === 404) return null;
    throw error;
  }
};

/** Khoa ky so cong khai cua he thong (khop voi SigningKeyResponse.java). */
export interface SigningKeyInfo {
  configured: boolean;
  keyId: string;
  algorithm: string;
  keySize: number | null;
  fingerprint: string | null;
  publicKeyPem: string | null;
}

/** Lay thong tin khoa ky so cong khai (khong can dang nhap). */
export const getSigningKey = async (): Promise<SigningKeyInfo> => {
  const { data } = await api.get<SigningKeyInfo>('/public/signing-key');
  return data;
};

const CONNECTION_ERROR = 'Không kết nối được máy chủ xác thực. Vui lòng thử lại sau.';

/**
 * Thong bao loi cho nguoi dung khi xac thuc that bai. Loi 429 (xac thuc qua nhieu lan
 * trong thoi gian ngan) cho biet can cho bao lau.
 */
export const verificationErrorMessage = (error: unknown): string => {
  if (axios.isAxiosError(error) && error.response?.status === 429) {
    const seconds = Number(error.response.headers?.['retry-after'] ?? error.response.data?.retryAfterSeconds);
    const wait = Number.isFinite(seconds) && seconds > 0 ? `${seconds} giây` : 'ít phút';
    return `Bạn đã xác thực quá nhiều lần trong thời gian ngắn. Vui lòng thử lại sau ${wait}.`;
  }
  return CONNECTION_ERROR;
};

/** Thong ke xac thuc cua mot chung chi (khop voi CertificateVerificationStats.java). */
export interface CertificateVerificationStats {
  code: string;
  total: number;
  valid: number;
  lastVerifiedAt: string | null;
  recent: VerificationLog[];
}

/** So lan chung chi duoc tra cuu va cac luot gan nhat (chi Admin va Can bo dao tao). */
export const getCertificateVerificationStats = async (
  code: string,
  signal?: AbortSignal,
): Promise<CertificateVerificationStats> => {
  const { data } = await api.get<CertificateVerificationStats>(
    `/issuer/verifications/certificates/${encodeURIComponent(code)}`,
    { signal },
  );
  return data;
};
