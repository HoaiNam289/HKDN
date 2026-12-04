import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  FileText,
  FileUp,
  Layers,
  List,
  Upload,
  X,
} from 'lucide-react';
import {
  categoryService,
  type CategoryItem,
} from '../services/categoryService';
import {
  materialService,
  type MaterialResponse,
} from '../services/materialService';
import { listMaterials, resubmitMaterial, type ApiMaterial } from '../services/materials';
import { useAuth } from '../auth/AuthContext';
import Button from '../components/common/Button';
import Input from '../components/common/Input';
import PageHeader from '../components/common/PageHeader';
import StatusBadge from '../components/common/StatusBadge';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const formatFileSize = (bytes: number): string => {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
};

const extractErrorMessage = (error: unknown, fallback: string): string => {
  const err = error as {
    response?: {
      data?: {
        error?: string;
        fields?: Record<string, string>;
      };
    };
  };
  const fields = err?.response?.data?.fields;
  if (fields) {
    const first = Object.values(fields)[0];
    if (first) return first;
  }
  return err?.response?.data?.error || fallback;
};

export const MyMaterialsPage: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'upload' | 'list'>('upload');

  // Category dropdowns
  const [subjects, setSubjects] = useState<CategoryItem[]>([]);
  const [materialTypes, setMaterialTypes] = useState<CategoryItem[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);

  // Upload form states
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState(user?.fullName || '');
  const [subjectId, setSubjectId] = useState('');
  const [materialTypeId, setMaterialTypeId] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [uploadedMaterial, setUploadedMaterial] =
    useState<MaterialResponse | null>(null);
  const [myMaterials, setMyMaterials] = useState<ApiMaterial[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState('');
  const [actionId, setActionId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      categoryService.listActive('subjects'),
      categoryService.listActive('material-types'),
    ])
      .then(([subs, types]) => {
        if (!active) return;
        setSubjects(subs);
        setMaterialTypes(types);
      })
      .catch(() => {
        if (!active) return;
        setError('Không thể tải danh mục môn học và loại học liệu.');
      })
      .finally(() => {
        if (active) setLoadingCategories(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (activeTab !== 'list') return;
    let active = true;
    // The list tab owns this loading state while synchronizing with the API.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoadingList(true);
    void listMaterials({ page: 0, size: 100 })
      .then((page) => {
        if (active) {
          setMyMaterials(page.content);
          setListError('');
        }
      })
      .catch(() => {
        if (active) setListError('Không thể tải danh sách học liệu của bạn.');
      })
      .finally(() => {
        if (active) setLoadingList(false);
      });
    return () => { active = false; };
  }, [activeTab]);

  const validateAndSelectFile = (selected: File | null) => {
    if (!selected) return;
    setError('');
    const isPdf =
      selected.type === 'application/pdf' ||
      selected.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setError('Chỉ chấp nhận tệp định dạng PDF (.pdf).');
      return;
    }
    if (selected.size > MAX_FILE_SIZE_BYTES) {
      setError('Dung lượng tệp tối đa là 10 MB.');
      return;
    }
    setFile(selected);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setUploadedMaterial(null);

    if (!title.trim()) {
      setError('Vui lòng nhập tiêu đề học liệu.');
      return;
    }
    if (!file) {
      setError('Vui lòng chọn tệp PDF để tải lên.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await materialService.upload({
        title: title.trim(),
        author: author.trim() || undefined,
        description: description.trim() || undefined,
        subjectId: subjectId || undefined,
        materialTypeId: materialTypeId || undefined,
        file,
      });
      setUploadedMaterial(result);
      setMyMaterials((current) => [result, ...current.filter((item) => item.id !== result.id)]);
      setTitle('');
      setDescription('');
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          'Không thể tải lên học liệu. Vui lòng thử lại.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResubmit = async (material: ApiMaterial) => {
    if (!window.confirm(`Gửi lại học liệu "${material.title}" để duyệt?`)) return;
    setActionId(material.id);
    try {
      const updated = await resubmitMaterial(material.id);
      setMyMaterials((current) => current.map((item) => item.id === updated.id ? updated : item));
      setListError('');
    } catch {
      setListError('Không thể gửi lại học liệu.');
    } finally {
      setActionId(null);
    }
  };

  return (
    <div className="w-full min-h-screen bg-[#F8FAFC] p-4 sm:p-6 lg:p-8 font-sans">
      <div className="max-w-5xl mx-auto space-y-6">
        <PageHeader
          title="Học liệu của tôi"
          description="Đăng tải tài liệu giảng dạy và theo dõi trạng thái phê duyệt"
        />

        {/* Tab Bar */}
        <div className="flex border-b border-slate-200 gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('list')}
            className={`inline-flex items-center gap-2 pb-3 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === 'list'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <List className="w-4 h-4" />
            Danh sách đã đăng
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('upload')}
            className={`inline-flex items-center gap-2 pb-3 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === 'upload'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Upload className="w-4 h-4" />
            Tải lên học liệu
          </button>
        </div>

        {activeTab === 'upload' ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Đăng tải học liệu mới
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Tài liệu PDF sau khi tải lên sẽ có trạng thái{' '}
                <strong>Chờ duyệt (PENDING)</strong> cho đến khi Quản trị viên
                phê duyệt.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {uploadedMaterial && (
              <div
                role="status"
                className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span>
                      Tải lên thành công: "{uploadedMaterial.title}"
                    </span>
                  </div>
                  <StatusBadge status="warning" dot>
                    Chờ duyệt ({uploadedMaterial.reviewStatus})
                  </StatusBadge>
                </div>
                {uploadedMaterial.latestVersion && (
                  <div className="text-xs text-emerald-700 space-y-1 pl-7">
                    <p>
                      Tệp:{' '}
                      <strong>
                        {uploadedMaterial.latestVersion.originalFilename}
                      </strong>{' '}
                      ({formatFileSize(uploadedMaterial.latestVersion.fileSize)})
                    </p>
                    <p className="font-mono break-all">
                      SHA-256: {uploadedMaterial.latestVersion.contentHash}
                    </p>
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <Input
                  label="Tiêu đề học liệu *"
                  placeholder="VD: Giáo trình Nhập môn An toàn thông tin"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={255}
                  required
                />
                <Input
                  label="Tác giả"
                  placeholder="VD: ThS. Nguyễn Văn A"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  maxLength={255}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label
                    htmlFor="upload-subject"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Môn học
                  </label>
                  <div className="relative">
                    <select
                      id="upload-subject"
                      value={subjectId}
                      onChange={(e) => setSubjectId(e.target.value)}
                      disabled={loadingCategories}
                      className="w-full appearance-none rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 pr-9 text-sm text-slate-800 outline-none transition-all focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-50"
                    >
                      <option value="">
                        {loadingCategories
                          ? 'Đang tải môn học...'
                          : '-- Chọn môn học (tùy chọn) --'}
                      </option>
                      {subjects.map((sub) => (
                        <option key={sub.id} value={sub.id}>
                          {sub.code} — {sub.name}
                        </option>
                      ))}
                    </select>
                    <BookOpen className="w-4 h-4 text-slate-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="upload-type"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Loại học liệu
                  </label>
                  <div className="relative">
                    <select
                      id="upload-type"
                      value={materialTypeId}
                      onChange={(e) => setMaterialTypeId(e.target.value)}
                      disabled={loadingCategories}
                      className="w-full appearance-none rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 pr-9 text-sm text-slate-800 outline-none transition-all focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-50"
                    >
                      <option value="">
                        {loadingCategories
                          ? 'Đang tải loại học liệu...'
                          : '-- Chọn loại học liệu (tùy chọn) --'}
                      </option>
                      {materialTypes.map((type) => (
                        <option key={type.id} value={type.id}>
                          {type.code} — {type.name}
                        </option>
                      ))}
                    </select>
                    <Layers className="w-4 h-4 text-slate-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="upload-description"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Mô tả tóm tắt
                </label>
                <textarea
                  id="upload-description"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Giới thiệu ngắn về nội dung, phạm vi hoặc đối tượng sử dụng học liệu..."
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 outline-none transition-all focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              {/* PDF Dropzone */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Tệp tài liệu PDF *
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={(e) =>
                    validateAndSelectFile(e.target.files?.[0] ?? null)
                  }
                />

                {!file ? (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => fileInputRef.current?.click()}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        fileInputRef.current?.click();
                      }
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragging(false);
                      validateAndSelectFile(e.dataTransfer.files?.[0] ?? null);
                    }}
                    className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
                      isDragging
                        ? 'border-blue-500 bg-blue-50/70'
                        : 'border-slate-300 hover:border-blue-400 hover:bg-slate-50'
                    }`}
                  >
                    <FileUp className="w-10 h-10 text-blue-600 mx-auto mb-3" />
                    <p className="text-sm font-medium text-slate-700">
                      Kéo thả tệp PDF vào đây hoặc{' '}
                      <span className="text-blue-600 underline">
                        chọn từ máy tính
                      </span>
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Chỉ hỗ trợ định dạng PDF (.pdf), dung lượng tối đa 10 MB
                    </p>
                  </div>
                ) : (
                  <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50/60 px-4 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText className="w-6 h-6 text-blue-600 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {file.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatFileSize(file.size)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setFile(null);
                        if (fileInputRef.current) {
                          fileInputRef.current.value = '';
                        }
                      }}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-white transition-colors"
                      aria-label="Xóa tệp đã chọn"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  icon={<Upload className="w-4 h-4" />}
                  isLoading={submitting}
                >
                  Tải lên học liệu
                </Button>
              </div>
            </form>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-slate-900">Học liệu đã đăng</h2>
                <p className="text-xs text-slate-500 mt-1">Danh sách được tải trực tiếp từ máy chủ theo quyền sở hữu của bạn.</p>
              </div>
              <span className="text-xs text-slate-500">{myMaterials.length} tài liệu</span>
            </div>
            {listError && <div className="m-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{listError}</div>}
            {loadingList ? (
              <div className="p-10 text-center text-sm text-slate-500">Đang tải danh sách học liệu...</div>
            ) : myMaterials.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">Bạn chưa đăng học liệu nào.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-600">
                    <tr>
                      <th className="px-5 py-3">Tên học liệu</th>
                      <th className="px-5 py-3">Phiên bản</th>
                      <th className="px-5 py-3">Kích thước</th>
                      <th className="px-5 py-3">Trạng thái</th>
                      <th className="px-5 py-3">Lý do từ chối</th>
                      <th className="px-5 py-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {myMaterials.map((material) => {
                      const reviewBadge: 'success' | 'danger' | 'warning' = material.reviewStatus === 'APPROVED' ? 'success' : material.reviewStatus === 'REJECTED' ? 'danger' : 'warning';
                      return (
                        <tr key={material.id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-4">
                            <p className="font-medium text-slate-900">{material.title}</p>
                            <p className="text-xs text-slate-500 mt-1">{material.subjectName ?? material.subject ?? 'Chưa phân loại'} · {new Date(material.createdAt).toLocaleDateString('vi-VN')}</p>
                          </td>
                          <td className="px-5 py-4 font-mono text-xs text-slate-700">{material.latestVersion ? `v${material.latestVersion.versionNumber}` : '—'}</td>
                          <td className="px-5 py-4 text-slate-600">{formatFileSize(material.latestVersion?.fileSize ?? 0)}</td>
                          <td className="px-5 py-4"><StatusBadge status={reviewBadge} dot>{material.reviewStatus}</StatusBadge>{material.status === 'ARCHIVED' && <div className="text-xs text-slate-500 mt-1">ARCHIVED</div>}</td>
                          <td className="px-5 py-4 max-w-xs text-xs text-red-700">{material.rejectReason ?? '—'}</td>
                          <td className="px-5 py-4 text-right">
                            {material.reviewStatus === 'REJECTED' && (
                              <Button size="sm" variant="secondary" isLoading={actionId === material.id} onClick={() => void handleResubmit(material)}>Gửi lại duyệt</Button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default MyMaterialsPage;
