import { useEffect, useState } from 'react'
import { Bell } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import {
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
  type ApiNotification,
} from '../../services/notifications'
import { useAuth } from '../../auth/AuthContext'

const formatDate = (value: string) => new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short',
  timeStyle: 'short',
}).format(new Date(value))

export default function NotificationBell() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [items, setItems] = useState<ApiNotification[]>([])
  const [unread, setUnread] = useState(0)

  useEffect(() => {
    if (!user) return
    void getUnreadNotificationCount().then(setUnread).catch(() => undefined)
  }, [user])

  const load = async () => {
    setLoading(true)
    try {
      const [page, count] = await Promise.all([getNotifications(), getUnreadNotificationCount()])
      setItems(page.content)
      setUnread(count)
    } finally {
      setLoading(false)
    }
  }

  const toggle = () => {
    const next = !open
    setOpen(next)
    if (next) void load()
  }

  const read = async (item: ApiNotification) => {
    if (!item.read) {
      await markNotificationRead(item.id)
      setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, read: true } : entry))
      setUnread((current) => Math.max(0, current - 1))
    }
    setOpen(false)
    if (item.link) navigate(item.link)
  }

  const readAll = async () => {
    await markAllNotificationsRead()
    setItems((current) => current.map((item) => ({ ...item, read: true })))
    setUnread(0)
  }

  return (
    <div className="relative">
      <button type="button" onClick={toggle} className="relative p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer flex items-center justify-center" aria-label="Thong bao" aria-expanded={open}>
        <Bell className="w-4 h-4 text-slate-600" />
        {unread > 0 && <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 bg-blue-600 text-white text-[10px] leading-4 font-bold rounded-full ring-2 ring-white">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && <div className="absolute right-0 top-11 z-30 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <p className="text-sm font-semibold text-slate-900">Thong bao</p>
          <button type="button" onClick={() => void readAll()} className="text-xs font-medium text-blue-600 hover:text-blue-800">Doc tat ca</button>
        </div>
        <div className="max-h-96 overflow-y-auto">
          {loading ? <p className="px-4 py-8 text-center text-sm text-slate-500">Dang tai...</p> : items.length === 0 ? <p className="px-4 py-8 text-center text-sm text-slate-500">Chua co thong bao.</p> : items.map((item) => <button key={item.id} type="button" onClick={() => void read(item)} className={`w-full border-b border-slate-50 px-4 py-3 text-left hover:bg-slate-50 ${item.read ? 'bg-white' : 'bg-blue-50/60'}`}>
            <p className="text-sm font-semibold text-slate-900">{item.title}</p>
            <p className="mt-1 text-xs leading-5 text-slate-600">{item.message}</p>
            <p className="mt-1 text-[11px] text-slate-400">{formatDate(item.createdAt)}</p>
          </button>)}
        </div>
      </div>}
    </div>
  )
}
