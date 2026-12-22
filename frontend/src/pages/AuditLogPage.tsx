import { useEffect, useState } from 'react'
import PageHeader from '../components/common/PageHeader'
import api from '../services/api'

type AuditLog = {
  id: string
  actorName: string | null
  actorEmail: string | null
  action: string
  entityType: string
  entityId: string | null
  details: string | null
  ipAddress: string | null
  createdAt: string
}

type AuditPage = {
  content: AuditLog[]
  totalElements: number
  totalPages: number
}

const formatDate = (value: string) => new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short',
  timeStyle: 'short',
}).format(new Date(value))

export default function AuditLogPage() {
  const [page, setPage] = useState<AuditPage>({ content: [], totalElements: 0, totalPages: 0 })
  const [pageNumber, setPageNumber] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get<AuditPage>('/admin/audit-logs', { params: { page: pageNumber, size: 20 } })
      .then(({ data }) => { if (active) { setPage(data); setError('') } })
      .catch(() => { if (active) setError('Khong the tai audit log.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [pageNumber])

  return <div className="space-y-6 pb-10">
    <PageHeader title="Audit log" description="Lich su hanh dong quan tri doc tu database." />
    {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      {loading ? <p className="p-8 text-sm text-slate-500">Dang tai...</p> : <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">Thoi gian</th><th className="px-4 py-3">Nguoi thuc hien</th><th className="px-4 py-3">Hanh dong</th><th className="px-4 py-3">Doi tuong</th><th className="px-4 py-3">Chi tiet</th></tr></thead>
          <tbody className="divide-y divide-slate-100">{page.content.length === 0 ? <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">Chua co ban ghi.</td></tr> : page.content.map((item) => <tr key={item.id} className="hover:bg-slate-50"><td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">{formatDate(item.createdAt)}</td><td className="px-4 py-3"><p className="font-medium text-slate-900">{item.actorName || 'He thong'}</p><p className="text-xs text-slate-500">{item.actorEmail || ''}</p></td><td className="px-4 py-3 font-medium text-blue-700">{item.action}</td><td className="px-4 py-3 text-slate-700">{item.entityType}<br /><span className="font-mono text-xs text-slate-400">{item.entityId || '-'}</span></td><td className="max-w-[360px] px-4 py-3 text-xs text-slate-600">{item.details || '-'}</td></tr>)}</tbody>
        </table>
      </div>}
      <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-500"><span>{page.totalElements} ban ghi</span><div className="flex gap-2"><button type="button" disabled={pageNumber === 0} onClick={() => setPageNumber((value) => value - 1)} className="rounded border border-slate-200 px-3 py-1 disabled:opacity-40">Truoc</button><button type="button" disabled={pageNumber + 1 >= page.totalPages} onClick={() => setPageNumber((value) => value + 1)} className="rounded border border-slate-200 px-3 py-1 disabled:opacity-40">Sau</button></div></div>
    </section>
  </div>
}
