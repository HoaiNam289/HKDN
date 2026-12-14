import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { BookOpen, Download, FileText, Grid3X3, List, Search } from 'lucide-react'
import StatusBadge from '../../components/common/StatusBadge'
import { listStudentLibrary, type ApiMaterial } from '../../services/materials'
import { materialService } from '../../services/materialService'

const displaySubject = (item: ApiMaterial) => item.subjectName || item.subject || 'Chưa phân loại'
const formatDate = new Intl.DateTimeFormat('vi-VN')
const pageLength = 9

export default function MaterialLibrary() {
  const { pathname } = useLocation()
  const [materials, setMaterials] = useState<ApiMaterial[]>([])
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [attempt, setAttempt] = useState(0)
  const [downloadError, setDownloadError] = useState('')
  const [query, setQuery] = useState('')
  const [subject, setSubject] = useState('')
  const [materialType, setMaterialType] = useState('')
  const [signature, setSignature] = useState('')
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [perPage, setPerPage] = useState(0)
  const [page, setPage] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    listStudentLibrary(controller.signal)
      .then(items => {
        if (controller.signal.aborted) return
        setMaterials(items)
        setLoadState('ready')
      })
      .catch(() => { if (!controller.signal.aborted) setLoadState('failed') })
    return () => controller.abort()
  }, [attempt])

  const subjects = useMemo(() => [...new Set(materials.map(displaySubject))].sort(), [materials])
  const types = useMemo(() => [...new Set(materials.flatMap(item => item.materialTypeName ? [item.materialTypeName] : []))].sort(), [materials])
  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase('vi')
    return materials.filter(item => {
      const fields = [item.title, item.author, item.ownerName, displaySubject(item), item.description]
      return (!term || fields.some(value => value?.toLocaleLowerCase('vi').includes(term)))
        && (!subject || displaySubject(item) === subject)
        && (!materialType || item.materialTypeName === materialType)
        && (!signature || Boolean(item.latestVersion?.signatureId) === (signature === 'signed'))
    })
  }, [materials, query, subject, materialType, signature])
  const pageCount = perPage ? Math.max(1, Math.ceil(filtered.length / perPage)) : 1
  const visible = perPage ? filtered.slice(page * perPage, (page + 1) * perPage) : filtered

  const download = async (item: ApiMaterial) => {
    if (!item.latestVersion) return
    setDownloadError('')
    try {
      await materialService.downloadVersion(item.latestVersion.id, item.latestVersion.originalFilename)
    } catch {
      setDownloadError('Không thể tải học liệu này.')
    }
  }

  const selectClass = 'rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm'
  const actionClass = 'rounded-lg border border-slate-300 px-3 py-2 text-center text-sm font-medium text-slate-700 hover:bg-slate-50'

  return <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Thư viện học liệu số</h1>
        <p className="mt-1 text-sm text-slate-500">Các học liệu đã được duyệt và đang hoạt động.</p>
      </div>
      {loadState === 'ready' && <p className="text-sm text-slate-600">Tổng: <strong>{materials.length}</strong> học liệu</p>}
    </header>
    <div className="mb-6 flex flex-wrap gap-2">
      <label className="relative min-w-48 flex-1">
        <Search aria-hidden="true" className="absolute left-3 top-3 size-4 text-slate-400" />
        <input aria-label="Tìm học liệu" placeholder="Tìm học liệu..." value={query}
          onChange={event => { setQuery(event.target.value); setPage(0) }}
          className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm" />
      </label>
      <select aria-label="Môn học" className={selectClass} value={subject} onChange={event => { setSubject(event.target.value); setPage(0) }}>
        <option value="">Tất cả môn học</option>{subjects.map(value => <option key={value}>{value}</option>)}
      </select>
      <select aria-label="Loại học liệu" className={selectClass} value={materialType} onChange={event => { setMaterialType(event.target.value); setPage(0) }}>
        <option value="">Tất cả loại học liệu</option>{types.map(value => <option key={value}>{value}</option>)}
      </select>
      <select aria-label="Chữ ký" className={selectClass} value={signature} onChange={event => { setSignature(event.target.value); setPage(0) }}>
        <option value="">Tất cả chữ ký</option><option value="signed">Đã ký số</option><option value="unsigned">Chưa ký số</option>
      </select>
      <select aria-label="Số học liệu mỗi trang" className={selectClass} value={perPage} onChange={event => { setPerPage(Number(event.target.value)); setPage(0) }}>
        <option value={0}>Hiện tất cả</option><option value={pageLength}>{pageLength} học liệu mỗi trang</option>
      </select>
      <div className="flex items-center gap-1">
        <button type="button" aria-label="Dạng lưới" aria-pressed={view === 'grid'} onClick={() => setView('grid')} className={actionClass}><Grid3X3 className="size-4" /></button>
        <button type="button" aria-label="Dạng danh sách" aria-pressed={view === 'list'} onClick={() => setView('list')} className={actionClass}><List className="size-4" /></button>
      </div>
    </div>
    {downloadError && <p role="alert" className="mb-4 text-sm text-red-700">{downloadError}</p>}
    {loadState === 'loading' && <p role="status" className="py-12 text-center text-slate-500">Đang tải học liệu...</p>}
    {loadState === 'failed' && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">
      Không thể tải thư viện học liệu.{' '}
      <button type="button" className="font-semibold underline" onClick={() => { setLoadState('loading'); setAttempt(value => value + 1) }}>Thử lại</button>
    </div>}
    {loadState === 'ready' && (filtered.length === 0
      ? <div className="rounded-2xl border bg-white p-12 text-center text-slate-500"><BookOpen className="mx-auto mb-3 size-9" />Không có học liệu phù hợp.</div>
      : <div className={view === 'grid' ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3' : 'space-y-3'}>
        {visible.map(item => {
          const latest = item.latestVersion
          return <article key={item.id} className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-xs ${view === 'list' ? 'sm:flex sm:items-center sm:gap-6' : 'flex flex-col'}`}>
            <div className="flex-1">
              <div className="mb-3 flex items-center justify-between gap-2">
                <FileText aria-hidden="true" className="size-8 rounded-lg bg-blue-50 p-1.5 text-blue-600" />
                <StatusBadge status={latest?.signatureId ? 'success' : 'warning'} dot>{latest?.signatureId ? 'Đã ký số' : 'Chưa ký số'}</StatusBadge>
              </div>
              <p className="text-xs text-slate-500">{[displaySubject(item), item.materialTypeName].filter(Boolean).join(' · ')}</p>
              <h2 className="mt-1 font-semibold text-slate-900">{item.title}</h2>
              {item.description && <p className="mt-2 line-clamp-2 text-sm text-slate-600">{item.description}</p>}
              <div className="mt-3 space-y-1 text-xs text-slate-500">
                <p>{item.author || item.ownerName || latest?.uploadedByName || 'Không xác định'}</p>
                <p>{latest ? `${latest.originalFilename} · ${(latest.fileSize / 1024 / 1024).toFixed(2)} MB · v${latest.versionNumber}` : 'Chưa có phiên bản'}</p>
                <p>Đăng ngày {formatDate.format(new Date(item.createdAt))}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link to={`/materials/${encodeURIComponent(item.id)}`} state={{ from: pathname }} className={actionClass}>Chi tiết</Link>
              <button type="button" onClick={() => void download(item)} disabled={!latest} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"><Download className="size-4" />Tải xuống</button>
            </div>
          </article>
        })}
      </div>)}
    {loadState === 'ready' && pageCount > 1 && <nav aria-label="Trang học liệu" className="mt-5 flex items-center justify-end gap-3 text-sm">
      <button type="button" className={actionClass} disabled={page === 0} onClick={() => setPage(page - 1)}>Trước</button>
      <span>Trang {page + 1} / {pageCount}</span>
      <button type="button" className={actionClass} disabled={page + 1 >= pageCount} onClick={() => setPage(page + 1)}>Sau</button>
    </nav>}
  </div>
}
