import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Archive, Check, Download, FileText, Plus, Search, X } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import Button from '../components/common/Button'
import CategoryManagementTab from '../components/materials/CategoryManagementTab'
import Input from '../components/common/Input'
import Modal from '../components/common/Modal'
import PageHeader from '../components/common/PageHeader'
import StatusBadge from '../components/common/StatusBadge'
import {
  approveMaterial,
  archiveMaterial,
  downloadMaterialVersion,
  listMaterials,
  rejectMaterial,
  type ApiMaterial,
  type MaterialReviewStatus,
  uploadMaterial,
} from '../services/materials'

const MAX_FILE_SIZE = 10 * 1024 * 1024

const formatFileSize = (bytes: number) => {
  if (!bytes || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  return `${Number((bytes / 1024 ** index).toFixed(2))} ${units[index]}`
}

const formatDate = (value: string | null | undefined) => value ? new Intl.DateTimeFormat('vi-VN').format(new Date(value)) : '—'

const reviewBadge = (status: MaterialReviewStatus) => {
  if (status === 'APPROVED') return { tone: 'success' as const, label: 'Đã duyệt' }
  if (status === 'REJECTED') return { tone: 'danger' as const, label: 'Từ chối' }
  return { tone: 'warning' as const, label: 'Chờ duyệt' }
}

const extractError = (error: unknown, fallback: string) => {
  const response = error as { response?: { data?: { error?: string } } }
  return response.response?.data?.error ?? fallback
}

export const MaterialsPage: React.FC = () => {
  const { hasRole } = useAuth()
  const isAdmin = hasRole('ADMIN')
  const [activeTab, setActiveTab] = useState<'materials' | 'categories'>('materials')
  const [materials, setMaterials] = useState<ApiMaterial[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [reviewFilter, setReviewFilter] = useState<'ALL' | MaterialReviewStatus>('ALL')
  const [uploadOpen, setUploadOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState('')
  const [description, setDescription] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [uploadError, setUploadError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [actionId, setActionId] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement | null>(null)

  const loadMaterials = async () => {
    setLoading(true)
    try {
      const page = await listMaterials({
        q: query.trim() || undefined,
        reviewStatus: reviewFilter === 'ALL' ? undefined : reviewFilter,
        page: 0,
        size: 100,
      })
      setMaterials(page.content)
      setError('')
    } catch (loadError) {
      setError(extractError(loadError, 'Không thể tải danh sách học liệu.'))
    } finally {
      setLoading(false)
    }
  }

  // The request is intentionally refreshed when the server-side filters change.
  // eslint-disable-next-line react-hooks/set-state-in-effect, react-hooks/exhaustive-deps
  useEffect(() => { void loadMaterials() }, [query, reviewFilter])

  const visibleMaterials = useMemo(() => materials, [materials])

  const chooseFile = (selected: File | undefined) => {
    setUploadError('')
    if (!selected) return
    if (selected.type !== 'application/pdf' && !selected.name.toLowerCase().endsWith('.pdf')) {
      setUploadError('Chỉ chấp nhận tệp PDF (.pdf).')
      return
    }
    if (selected.size > MAX_FILE_SIZE) {
      setUploadError('Dung lượng tệp tối đa là 10 MB.')
      return
    }
    setFile(selected)
  }

  const closeUpload = () => {
    setUploadOpen(false)
    setTitle('')
    setSubject('')
    setDescription('')
    setFile(null)
    setUploadError('')
    if (fileInput.current) fileInput.current.value = ''
  }

  const submitUpload = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!title.trim() || !file) {
      setUploadError('Vui lòng nhập tiêu đề và chọn tệp PDF.')
      return
    }
    setUploading(true)
    try {
      await uploadMaterial({ title: title.trim(), subject: subject.trim() || undefined, description: description.trim() || undefined, file })
      closeUpload()
      await loadMaterials()
    } catch (uploadFailure) {
      setUploadError(extractError(uploadFailure, 'Không thể tải học liệu lên.'))
    } finally {
      setUploading(false)
    }
  }

  const updateMaterial = (updated: ApiMaterial) => {
    setMaterials((current) => current.map((item) => item.id === updated.id ? updated : item))
  }

  const approve = async (material: ApiMaterial) => {
    if (!window.confirm(`Duyệt học liệu "${material.title}"?`)) return
    setActionId(material.id)
    try {
      updateMaterial(await approveMaterial(material.id))
      setError('')
    } catch (failure) {
      setError(extractError(failure, 'Không thể duyệt học liệu.'))
    } finally { setActionId(null) }
  }

  const reject = async (material: ApiMaterial) => {
    const reason = window.prompt('Nhập lý do từ chối học liệu:')?.trim()
    if (!reason) return
    setActionId(material.id)
    try {
      updateMaterial(await rejectMaterial(material.id, reason))
      setError('')
    } catch (failure) {
      setError(extractError(failure, 'Không thể từ chối học liệu.'))
    } finally { setActionId(null) }
  }

  const archive = async (material: ApiMaterial) => {
    if (!window.confirm(`Lưu trữ học liệu "${material.title}"?`)) return
    setActionId(material.id)
    try {
      await archiveMaterial(material.id)
      await loadMaterials()
    } catch (failure) {
      setError(extractError(failure, 'Không thể lưu trữ học liệu.'))
    } finally { setActionId(null) }
  }

  const download = async (material: ApiMaterial) => {
    if (!material.latestVersion) return
    try {
      const blob = await downloadMaterialVersion(material.latestVersion.id)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = material.latestVersion.originalFilename
      link.click()
      URL.revokeObjectURL(url)
    } catch (failure) {
      setError(extractError(failure, 'Không thể tải tệp học liệu.'))
    }
  }

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Quản lý học liệu số"
        description={isAdmin ? 'Kiểm tra, duyệt và quản lý học liệu theo trạng thái' : 'Quản lý học liệu thuộc quyền sở hữu của bạn'}
        action={<Button icon={<Plus className="w-4 h-4" />} onClick={() => setUploadOpen(true)}>Tải học liệu lên</Button>}
      />

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <div className="flex items-center gap-5 border-b border-slate-200">
        <button type="button" onClick={() => setActiveTab('materials')} className={`pb-3 text-sm font-semibold border-b-2 ${activeTab === 'materials' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500'}`}>Danh sách học liệu</button>
        {isAdmin && <button type="button" onClick={() => setActiveTab('categories')} className={`pb-3 text-sm font-semibold border-b-2 ${activeTab === 'categories' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500'}`}>Danh mục</button>}
      </div>

      {activeTab === 'categories' && isAdmin ? <CategoryManagementTab /> : (
        <>
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3">
            <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm theo tên hoặc môn học..." icon={<Search className="w-4 h-4" />} />
            <select value={reviewFilter} onChange={(event) => setReviewFilter(event.target.value as 'ALL' | MaterialReviewStatus)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
              <option value="ALL">Tất cả trạng thái</option>
              <option value="PENDING">Chờ duyệt</option>
              <option value="APPROVED">Đã duyệt</option>
              <option value="REJECTED">Từ chối</option>
            </select>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {loading ? <div className="p-12 text-center text-sm text-slate-500">Đang tải học liệu...</div> : visibleMaterials.length === 0 ? <div className="p-12 text-center text-sm text-slate-500">Không có học liệu phù hợp.</div> : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-600">
                    <tr>
                      <th className="px-5 py-3">Học liệu</th><th className="px-5 py-3">Người đăng</th><th className="px-5 py-3">Phiên bản / kích thước</th><th className="px-5 py-3">Trạng thái</th><th className="px-5 py-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleMaterials.map((material) => {
                      const badge = reviewBadge(material.reviewStatus)
                      const isPending = material.reviewStatus === 'PENDING'
                      return <tr key={material.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-4"><div className="flex items-start gap-3"><FileText className="w-5 h-5 text-blue-600 mt-0.5" /><div><p className="font-medium text-slate-900">{material.title}</p><p className="text-xs text-slate-500 mt-1">{material.subjectName ?? material.subject ?? 'Chưa phân loại'} · {formatDate(material.createdAt)}</p>{material.rejectReason && <p className="text-xs text-red-700 mt-1">Lý do: {material.rejectReason}</p>}</div></div></td>
                        <td className="px-5 py-4 text-slate-700">{material.ownerName ?? 'Không xác định'}</td>
                        <td className="px-5 py-4 text-xs text-slate-600">{material.latestVersion ? <><p className="font-mono">v{material.latestVersion.versionNumber}</p><p>{formatFileSize(material.latestVersion.fileSize)}</p><p className="text-slate-400">{material.latestVersion.signatureId ? 'Đã ký số' : 'Chưa ký số'}</p></> : 'Chưa có tệp'}</td>
                        <td className="px-5 py-4"><StatusBadge status={badge.tone} dot>{badge.label}</StatusBadge>{material.status === 'ARCHIVED' && <div className="mt-1 text-xs text-slate-500">Đã lưu trữ</div>}</td>
                        <td className="px-5 py-4"><div className="flex justify-end items-center gap-2">
                          {material.latestVersion && <button type="button" onClick={() => void download(material)} className="p-2 rounded-lg text-slate-500 hover:bg-blue-50 hover:text-blue-600" title="Tải tệp"><Download className="w-4 h-4" /></button>}
                          {isAdmin && isPending && <><Button size="sm" icon={<Check className="w-3.5 h-3.5" />} isLoading={actionId === material.id} onClick={() => void approve(material)}>Duyệt</Button><Button size="sm" variant="danger" isLoading={actionId === material.id} onClick={() => void reject(material)}>Từ chối</Button></>}
                          {material.status === 'ACTIVE' && <button type="button" onClick={() => void archive(material)} disabled={actionId === material.id} className="p-2 rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-50" title="Lưu trữ"><Archive className="w-4 h-4" /></button>}
                        </div></td>
                      </tr>
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      <Modal isOpen={uploadOpen} onClose={closeUpload} title="Tải học liệu PDF lên" footer={<><Button variant="secondary" onClick={closeUpload}>Hủy</Button><Button isLoading={uploading} onClick={(event) => { event.preventDefault(); void submitUpload(event as unknown as React.FormEvent) }}>Tải lên</Button></>}>
        <form onSubmit={(event) => void submitUpload(event)} className="space-y-4">
          {uploadError && <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">{uploadError}</div>}
          <Input label="Tiêu đề" required value={title} onChange={(event) => setTitle(event.target.value)} />
          <Input label="Môn học" value={subject} onChange={(event) => setSubject(event.target.value)} />
          <div><label className="block text-sm font-medium text-slate-700 mb-1">Mô tả</label><textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={3} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></div>
          <div><label className="block text-sm font-medium text-slate-700 mb-1">Tệp PDF</label><input ref={fileInput} type="file" accept="application/pdf,.pdf" onChange={(event) => chooseFile(event.target.files?.[0])} className="block w-full text-sm" />{file && <div className="mt-2 flex items-center justify-between text-xs text-slate-600"><span>{file.name} · {formatFileSize(file.size)}</span><button type="button" onClick={() => { setFile(null); if (fileInput.current) fileInput.current.value = '' }}><X className="w-4 h-4" /></button></div>}</div>
        </form>
      </Modal>
    </div>
  )
}

export default MaterialsPage
