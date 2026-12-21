import api from './api';

export type StudentCertificateStatus = 'DRAFT' | 'PENDING_BLOCKCHAIN' | 'ISSUED' | 'REVOKED' | 'FAILED';

export interface StudentCertificate {
  id: string;
  code: string;
  title: string;
  description: string | null;
  recipientName: string;
  recipientEmail: string | null;
  issuerName: string;
  status: StudentCertificateStatus;
  issuedAt: string | null;
  expiresAt: string | null;
  signatureId: string | null;
  blockchainTxHash: string | null;
  revocationReason: string | null;
}

interface CertificatePage {
  content: StudentCertificate[];
  totalPages: number;
}

export async function getMyCertificates(signal: AbortSignal): Promise<StudentCertificate[]> {
  // The student endpoint paginates but does not filter by title, code or status.
  const items: StudentCertificate[] = [];
  let page = 0;
  let totalPages: number;
  do {
    const params = new URLSearchParams({ page: String(page), size: '100' });
    params.append('sort', 'createdAt,desc');
    params.append('sort', 'id,asc');
    const { data } = await api.get<CertificatePage>('/certificates/my', { params, signal });
    items.push(...data.content);
    totalPages = data.totalPages;
    page += 1;
  } while (page < totalPages);
  return items;
}

export async function getCertificateDocument(id: string, format: 'pdf' | 'qr', signal: AbortSignal) {
  const { data } = await api.get<Blob>(`/certificates/${encodeURIComponent(id)}/${format}`, {
    responseType: 'blob',
    signal,
  });
  return data;
}
