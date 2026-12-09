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

/** CONFIRMED: ma bam co tren chuoi; MISMATCH: khong co tren chuoi; UNAVAILABLE: chua ket noi Blockchain. */
export type BlockchainStatus = 'CONFIRMED' | 'MISMATCH' | 'UNAVAILABLE';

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
}

export interface VerificationLog {
  id: string;
  certificateCode: string | null;
  method: 'CODE' | 'PDF' | null;
  result: VerificationStatus | null;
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

/** Lich su xac thuc (chi Admin va Can bo dao tao). */
export const getVerificationHistory = async (
  page = 0,
  size = 20,
): Promise<VerificationLogPage> => {
  const { data } = await api.get<VerificationLogPage>('/issuer/verifications', {
    params: { page, size },
  });
  return data;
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
