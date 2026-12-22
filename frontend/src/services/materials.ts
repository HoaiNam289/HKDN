import api from './api'
import { materialService } from './materialService'
import type { ApiPage } from './certificates'

export type MaterialStatus = 'ACTIVE' | 'ARCHIVED'
export type MaterialReviewStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

export type ApiMaterialVersion = {
  id: string
  materialId: string
  versionNumber: number
  originalFilename: string
  contentType: string
  fileSize: number
  contentHash: string
  signatureId: string | null
  uploadedById: string | null
  uploadedByName: string | null
  createdAt: string
  blockchainTxHash: string | null
  blockchainStatus: 'PENDING' | 'CONFIRMED' | 'FAILED' | 'UNAVAILABLE' | null
  blockchainConfirmedAt: string | null
  blockchainBlockNumber: number | null
  blockchainNetwork: string | null
  blockchainContractAddress: string | null
  blockchainError: string | null
}

export type ApiMaterial = {
  id: string
  title: string
  author: string | null
  description: string | null
  subject: string | null
  subjectId: string | null
  subjectName: string | null
  materialTypeId: string | null
  materialTypeName: string | null
  ownerId: string | null
  ownerName: string | null
  status: MaterialStatus
  reviewStatus: MaterialReviewStatus
  reviewedByName: string | null
  reviewedAt: string | null
  rejectReason: string | null
  currentVersion: number
  latestVersion: ApiMaterialVersion | null
  createdAt: string
  updatedAt: string
  archivedAt: string | null
}

export const listMaterials = async (params: {
  q?: string
  reviewStatus?: MaterialReviewStatus
  status?: MaterialStatus
  page?: number
  size?: number
  sort?: string[]
} = {}, signal?: AbortSignal) => {
  const { data } = await api.get<ApiPage<ApiMaterial>>('/materials', {
    params,
    paramsSerializer: { indexes: null },
    signal,
  })
  return data
}

export async function listStudentLibrary(signal: AbortSignal): Promise<ApiMaterial[]> {
  const materials: ApiMaterial[] = []
  let page = 0
  let totalPages: number
  do {
    const result = await materialService.getLibrary({ page, size: 100 }, signal)
    materials.push(...result.content)
    totalPages = result.totalPages
    page += 1
  } while (page < totalPages)
  return materials
}

export const createMaterial = async (payload: {
  title: string
  author?: string
  description?: string
  subject?: string
  subjectId?: string
  materialTypeId?: string
}) => {
  const { data } = await api.post<ApiMaterial>('/materials', payload)
  return data
}

export const uploadMaterial = async (payload: {
  title: string
  author?: string
  description?: string
  subject?: string
  subjectId?: string
  materialTypeId?: string
  file: File
}) => {
  const form = new FormData()
  form.append('title', payload.title)
  if (payload.author) form.append('author', payload.author)
  if (payload.description) form.append('description', payload.description)
  if (payload.subject) form.append('subject', payload.subject)
  if (payload.subjectId) form.append('subjectId', payload.subjectId)
  if (payload.materialTypeId) form.append('materialTypeId', payload.materialTypeId)
  form.append('file', payload.file)
  const { data } = await api.post<ApiMaterial>('/materials/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 30000,
  })
  return data
}

export const uploadMaterialVersion = async (id: string, file: File) => {
  const form = new FormData()
  form.append('file', file)
  const { data } = await api.post<ApiMaterialVersion>(`/materials/${id}/versions`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 30000,
  })
  return data
}

export const listMaterialVersions = async (id: string) => {
  const { data } = await api.get<ApiMaterialVersion[]>(`/materials/${id}/versions`)
  return data
}

export const downloadMaterialVersion = async (versionId: string) => {
  const { data } = await api.get<Blob>(`/materials/versions/${versionId}/download`, { responseType: 'blob' })
  return data
}

export const approveMaterial = async (id: string) => {
  const { data } = await api.post<ApiMaterial>(`/materials/${id}/approve`)
  return data
}

export const rejectMaterial = async (id: string, reason: string) => {
  const { data } = await api.post<ApiMaterial>(`/materials/${id}/reject`, { reason })
  return data
}

export const resubmitMaterial = async (id: string) => {
  const { data } = await api.post<ApiMaterial>(`/materials/${id}/resubmit`)
  return data
}

export const archiveMaterial = async (id: string) => {
  await api.delete(`/materials/${id}`)
}
