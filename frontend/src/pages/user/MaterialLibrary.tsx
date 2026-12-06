import React, { useEffect, useMemo, useState } from 'react'
import { BookOpen, Download, FileText, Search, User } from 'lucide-react'
import Modal from '../../components/common/Modal'
import StatusBadge from '../../components/common/StatusBadge'
import type { Material } from '../../types/types'
import { downloadMaterialVersion, listStudentLibrary } from '../../services/materials'

const formatSize = (bytes: number) => bytes > 0 ? `${(bytes / 1024 / 1024).toFixed(2)} MB` : '0 B'
const formatDate = (value: string) => new Intl.DateTimeFormat('vi-VN').format(new Date(value))

const MaterialLibrary: React.FC = () => {
  const [materials, setMaterials] = useState<Material[]>([])
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [attempt, setAttempt] = useState(0)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [subject, setSubject] = useState('all')
  const [signature, setSignature] = useState('all')
  const [selected, setSelected] = useState<Material | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    void listStudentLibrary(controller.signal)
      .then((items) => {
        if (controller.signal.aborted) return
        setMaterials(items.map((item) => {
          const latest = item.latestVersion
          const signatureStatus = latest?.signatureId ? 'signed' as const : 'unsigned' as const
          const displaySubject = item.subjectName ?? item.subject ?? 'Chưa phân loại'
          return {
            id: item.id,
            title: item.title,
            subject: displaySubject,
            fileName: latest?.originalFilename ?? 'Chưa có phiên bản',
            fileSize: latest?.fileSize ?? 0,
            uploadDate: item.createdAt,
            uploaderName: item.ownerName ?? latest?.uploadedByName ?? 'Không xác định',
            version: latest ? `v${latest.versionNumber}` : 'Chưa có phiên bản',
            versions: latest ? [{ version: `v${latest.versionNumber}`, uploadDate: latest.createdAt, uploaderName: latest.uploadedByName ?? item.ownerName ?? 'Không xác định', fileSize: latest.fileSize, signatureStatus }] : [],
            signatureStatus,
            description: item.description ?? undefined,
            reviewStatus: item.reviewStatus,
            materialStatus: item.status,
            latestVersionId: latest?.id,
          }
        }))
        setLoadState('ready')
      })
      .catch(() => { if (!controller.signal.aborted) setLoadState('failed') })
    return () => controller.abort()
  }, [attempt])

  const subjects = useMemo(() => [...new Set(materials.map((item) => item.subject))], [materials])
  const filtered = useMemo(() => materials.filter((item) => {
    const normalized = query.trim().toLowerCase()
    const matchesQuery = !normalized || item.title.toLowerCase().includes(normalized) || item.subject.toLowerCase().includes(normalized)
    return matchesQuery && (subject === 'all' || item.subject === subject) && (signature === 'all' || item.signatureStatus === signature)
  }), [materials, query, subject, signature])

  const download = async (material: Material) => {
    if (!material.latestVersionId) return
    setError('')
    try {
      const blob = await downloadMaterialVersion(material.latestVersionId)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = material.fileName
      link.click()
      URL.revokeObjectURL(url)
    } catch { setError('Không thể tải học liệu này.') }
  }

  return <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
    {error && <div role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-7">
      <div><h1 className="text-2xl font-bold text-slate-900">Thư viện học liệu số</h1><p className="text-sm text-slate-500 mt-1">Các học liệu đã được quản trị viên duyệt và đang hoạt động.</p></div>
      {loadState === 'ready' && <div className="text-sm text-slate-500">Tổng: <strong className="text-slate-900">{materials.length}</strong></div>}
    </div>
    <div className="flex flex-col sm:flex-row gap-3 mb-6">
      <div className="relative flex-1"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm học liệu..." className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm" /></div>
      <select value={subject} onChange={(event) => setSubject(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"><option value="all">Tất cả môn học</option>{subjects.map((item) => <option key={item} value={item}>{item}</option>)}</select>
      <select value={signature} onChange={(event) => setSignature(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"><option value="all">Tất cả chữ ký</option><option value="signed">Đã ký số</option><option value="unsigned">Chưa ký số</option></select>
    </div>
    {loadState === 'loading' && <div role="status" className="py-12 text-center text-sm text-slate-500">Đang tải học liệu...</div>}
    {loadState === 'failed' && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
      Không thể tải thư viện học liệu.{' '}
      <button type="button" className="font-semibold underline" onClick={() => {
        setLoadState('loading')
        setAttempt((value) => value + 1)
      }}>Thử lại</button>
    </div>}
    {loadState === 'ready' && (filtered.length === 0 ? <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500"><BookOpen className="mx-auto mb-3 h-10 w-10 text-slate-300" />Không có học liệu phù hợp.</div> : <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {filtered.map((material) => <article key={material.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-start justify-between gap-3"><FileText className="h-9 w-9 rounded-lg bg-blue-50 p-2 text-blue-600" /><StatusBadge status={material.signatureStatus === 'signed' ? 'success' : 'warning'} dot>{material.signatureStatus === 'signed' ? 'Đã ký số' : 'Chưa ký số'}</StatusBadge></div>
        <p className="mt-4 text-xs text-slate-500">{material.subject}</p><h2 className="mt-1 line-clamp-2 font-semibold text-slate-900">{material.title}</h2>{material.description && <p className="mt-2 line-clamp-2 text-xs text-slate-500">{material.description}</p>}
        <div className="mt-4 space-y-1 text-xs text-slate-500"><p className="flex items-center gap-1"><User className="h-3.5 w-3.5" />{material.uploaderName}</p><p>{material.fileName} · {formatSize(material.fileSize)} · {material.version}</p><p>Đăng ngày {formatDate(material.uploadDate)}</p></div>
        <div className="mt-5 flex gap-2"><button type="button" onClick={() => setSelected(material)} className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Chi tiết</button><button type="button" onClick={() => void download(material)} disabled={!material.latestVersionId} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"><Download className="h-4 w-4" />Tải xuống</button></div>
      </article>)}
    </div>)}
    {selected && <Modal isOpen={true} onClose={() => setSelected(null)} title={selected.title} footer={<button type="button" onClick={() => setSelected(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Đóng</button>}>
      <div className="space-y-4"><p className="text-sm text-slate-600">{selected.description ?? 'Không có mô tả.'}</p><dl className="grid grid-cols-2 gap-3 text-sm"><div><dt className="text-slate-500">Người đăng</dt><dd className="font-medium">{selected.uploaderName}</dd></div><div><dt className="text-slate-500">Phiên bản</dt><dd className="font-medium">{selected.version}</dd></div><div><dt className="text-slate-500">Dung lượng</dt><dd className="font-medium">{formatSize(selected.fileSize)}</dd></div><div><dt className="text-slate-500">Chữ ký</dt><dd className="font-medium">{selected.signatureStatus === 'signed' ? 'Đã ký số' : 'Chưa ký số'}</dd></div></dl><p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">Sinh viên chỉ nhận được bản ghi đã được backend xác nhận là APPROVED và ACTIVE.</p></div>
    </Modal>}
  </div>
}

export default MaterialLibrary
