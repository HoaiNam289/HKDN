import api from './api'
import type { ApiPage } from './certificates'

export type ApiMaterialVersion = {
  id: string
  versionNumber: number
  originalFilename: string
  contentType: string
  fileSize: number
  contentHash: string
  signatureId?: string | null
  createdAt: string
}

export type ApiMaterial = {
  id: string
  title: string
  description?: string | null
  subject?: string | null
  status: string
  currentVersion: number
  createdAt: string
  owner?: { fullName?: string; email?: string }
}

export const listMaterials = async (params: { q?: string; page?: number; size?: number } = {}) => {
  const { data } = await api.get<ApiPage<ApiMaterial>>('/materials', { params })
  return data
}

export const createMaterial = async (payload: { title: string; description?: string; subject?: string }) => {
  const { data } = await api.post<ApiMaterial>('/materials', payload)
  return data
}

export const uploadMaterialVersion = async (id: string, file: File) => {
  const form = new FormData()
  form.append('file', file)
  const { data } = await api.post<ApiMaterialVersion>(`/materials/${id}/versions`, form)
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
