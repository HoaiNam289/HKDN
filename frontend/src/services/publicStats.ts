import api from './api'

export interface PublicStats {
  certificates: number
  verifications: number
  materials: number
  users: number
}

export const getPublicStats = async (): Promise<PublicStats> => {
  const { data } = await api.get<PublicStats>('/public/stats', { timeout: 5000 })
  return data
}
