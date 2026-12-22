import api from './api'

export type ApiNotification = {
  id: string
  type: string
  title: string
  message: string
  link: string | null
  read: boolean
  createdAt: string
}

export type NotificationPage = {
  content: ApiNotification[]
  totalElements: number
}

export const getNotifications = async (page = 0, size = 8) => {
  const { data } = await api.get<NotificationPage>('/notifications', { params: { page, size } })
  return data
}

export const getUnreadNotificationCount = async () => {
  const { data } = await api.get<{ count: number }>('/notifications/unread-count')
  return data.count
}

export const markNotificationRead = async (id: string) => {
  await api.post(`/notifications/${id}/read`)
}

export const markAllNotificationsRead = async () => {
  await api.post('/notifications/read-all')
}
