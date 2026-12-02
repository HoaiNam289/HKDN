import api from './api'

export type ApiPage<T> = {
  content: T[]
  number: number
  size: number
  totalElements: number
  totalPages: number
  first: boolean
  last: boolean
}

export type ApiCertificate = {
  id: string
  code: string
  title: string
  description?: string | null
  recipientName: string
  recipientEmail?: string | null
  issuerName: string
  status: string
  contentHash?: string | null
  blockchainTxHash?: string | null
  issuedAt?: string | null
  expiresAt?: string | null
  createdAt?: string
}

export type CertificateCreatePayload = {
  code: string
  title: string
  description?: string
  recipientName: string
  recipientEmail?: string
  issuerName: string
  expiresAt?: string
}

export const listCertificates = async (params: { q?: string; status?: string; page?: number; size?: number } = {}) => {
  const { data } = await api.get<ApiPage<ApiCertificate>>('/certificates', { params })
  return data
}

export const listMyCertificates = async (page = 0, size = 20) => {
  const { data } = await api.get<ApiPage<ApiCertificate>>('/certificates/my', { params: { page, size } })
  return data
}

export const createCertificate = async (payload: CertificateCreatePayload) => {
  const { data } = await api.post<ApiCertificate>('/certificates', payload)
  return data
}

export const issueCertificate = async (id: string) => {
  const { data } = await api.post<ApiCertificate>(`/certificates/${id}/issue`)
  return data
}

export const revokeCertificate = async (id: string, reason: string) => {
  const { data } = await api.post<ApiCertificate>(`/certificates/${id}/revoke`, { reason })
  return data
}

export const downloadCertificate = async (id: string) => {
  const { data } = await api.get<Blob>(`/certificates/${id}/pdf`, { responseType: 'blob' })
  return data
}

export function toUiCertificate(certificate: ApiCertificate) {
  return {
    id: certificate.id,
    title: certificate.title,
    certificateCode: certificate.code,
    code: certificate.code,
    issuerName: certificate.issuerName,
    holderName: certificate.recipientName,
    recipientName: certificate.recipientName,
    holderEmail: certificate.recipientEmail ?? undefined,
    recipientEmail: certificate.recipientEmail ?? undefined,
    description: certificate.description ?? undefined,
    issueDate: certificate.issuedAt ?? certificate.createdAt ?? new Date().toISOString(),
    expiryDate: certificate.expiresAt ?? undefined,
    status: certificate.status.toLowerCase() === 'issued' ? 'verified' : certificate.status.toLowerCase() === 'pending_blockchain' || certificate.status.toLowerCase() === 'draft' ? 'pending' : certificate.status.toLowerCase(),
    txHash: certificate.blockchainTxHash ?? undefined,
    blockchainHash: certificate.contentHash ?? undefined,
  }
}
