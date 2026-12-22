import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Download,
  Edit,
  Eye,
  FilePlus2,
  FileText,
  FileUp,
  Layers,
  List,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  categoryService,
  type CategoryItem,
} from '../services/categoryService';
import {
  materialService,
  type MaterialPageResponse,
  type MaterialResponse,
  type MaterialReviewStatus,
} from '../services/materialService';
import { useAuth } from '../auth/AuthContext';
import Button from '../components/common/Button';
import Input from '../components/common/Input';
import PageHeader from '../components/common/PageHeader';
import StatusBadge from '../components/common/StatusBadge';
import {
  MaterialEditModal,
  MaterialUploadVersionModal,
} from '../components/materials/MaterialEditAndVersionModals';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const formatFileSize = (bytes: number): string => {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
};

const formatDate = (dateStr?: string | null): string => {
  if (!dateStr) return '—';
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date(dateStr));
  } catch {
    return dateStr;
  }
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

const renderReviewBadge = (status: MaterialReviewStatus) => {
  switch (status) {
    case 'APPROVED':
      return (
        <StatusBadge status="success" dot>
          Đã duyệt
        </StatusBadge>
      );
    case 'REJECTED':
      return (
        <StatusBadge status="danger" dot>
          Bị từ chối
        </StatusBadge>
      );
    default:
      return (
        <StatusBadge status="warning" dot>
          Chờ duyệt
        </StatusBadge>
      );
  }
};

export const MyMaterialsPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'list' | 'upload'>('list');

  // Category dropdowns
  const [subjects, setSubjects] = useState<CategoryItem[]>([]);
  const [materialTypes, setMaterialTypes] = useState<CategoryItem[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);

  // My list states
  const [listPage, setListPage] = useState<MaterialPageResponse>({
    content: [],
    number: 0,
    size: 10,
    totalElements: 0,
    totalPages: 0,
    first: true,
    last: true,
  });
  const [listQuery, setListQuery] = useState('');
  const [reviewFilter, setReviewFilter] = useState<MaterialReviewStatus | ''>('');
  const [loadingList, setLoadingList] = useState(true);
  const [listMessage, setListMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [editingMaterial, setEditingMaterial] =
    useState<MaterialResponse | null>(null);
  const [versionMaterial, setVersionMaterial] =
    useState<MaterialResponse | null>(null);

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

  const loadMyList = useCallback(async () => {
    try {
      const data = await materialService.listMine({
        q: listQuery,
        reviewStatus: reviewFilter,
        page: listPage.number,
        size: listPage.size,
      });
      setListPage(data);
    } catch (err) {
      setListMessage({
        type: 'error',
        text: extractErrorMessage(err, 'Không thể tải danh sách học liệu của bạn.'),
      });
    } finally {
      setLoadingList(false);
    }
  }, [listPage.number, listPage.size, listQuery, reviewFilter]);

  useEffect(() => {
    if (activeTab !== 'list') return;
    let active = true;
    materialService
      .listMine({
        q: listQuery,
        reviewStatus: reviewFilter,
        page: listPage.number,
        size: listPage.size,
      })
      .then((data) => {
        if (active) setListPage(data);
      })
      .catch((err) => {
        if (active) {
          setListMessage({
            type: 'error',
            text: extractErrorMessage(err, 'Không thể tải danh sách học liệu của bạn.'),
          });
        }
      })
      .finally(() => {
        if (active) setLoadingList(false);
      });
    return () => {
      active = false;
    };
  }, [activeTab, listPage.number, listPage.size, listQuery, reviewFilter]);

  const handleArchive = async (item: MaterialResponse) => {
    if (!window.confirm(`Xác nhận ẩn học liệu "${item.title}"?`)) return;
    try {
      await materialService.archive(item.id);
      setListMessage({
        type: 'success',
        text: `Đã ẩn học liệu "${item.title}".`,
      });
      setLoadingList(true);
      await loadMyList();
    } catch (err) {
      setListMessage({
        type: 'error',
        text: extractErrorMessage(err, 'Không thể ẩn học liệu.'),
      });
    }
  };

  const handleDownload = async (item: MaterialResponse) => {
    if (!item.latestVersion) return;
    try {
      await materialService.downloadLatest(
        item.id,
        item.latestVersion.originalFilename
      );
    } catch {
      setListMessage({
        type: 'error',
        text: `Không thể tải xuống "${item.title}".`,
      });
    }
  };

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

  return (
    <div className="w-full min-h-screen bg-[#F8FAFC] p-4 sm:p-6 lg:p-8 font-sans">
      <div className="max-w-6xl mx-auto space-y-6">
        <PageHeader
          title="Học liệu của tôi"
          description="Đăng tải tài liệu giảng dạy và theo dõi trạng thái phê duyệt"
          action={
            activeTab === 'list' ? (
              <Button
                variant="primary"
                size="md"
                icon={<Upload className="w-4 h-4" />}
                onClick={() => setActiveTab('upload')}
              >
                Tải lên học liệu
              </Button>
            ) : undefined
          }
        />

        {/* Tab Bar */}
        <div className="flex border-b border-slate-200 gap-6">
          <button
            type="button"
            onClick={() => {
              setLoadingList(true);
              setActiveTab('list');
            }}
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

        {activeTab === 'list' ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-500">
              Danh sách được tải trực tiếp từ máy chủ theo quyền sở hữu của bạn.
            </p>
            {listMessage && (
              <div
                role="status"
                className={`rounded-xl border px-4 py-3 text-sm ${
                  listMessage.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-red-200 bg-red-50 text-red-700'
                }`}
              >
                {listMessage.text}
              </div>
            )}

            {/* Search & Review Status Filter */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row gap-3">
              <div className="flex-1">
                <Input
                  placeholder="Tìm kiếm học liệu của tôi..."
                  icon={<Search className="w-4 h-4 text-slate-400" />}
                  value={listQuery}
                  onChange={(e) => {
                    setLoadingList(true);
                    setListQuery(e.target.value);
                    setListPage((prev) => ({ ...prev, number: 0 }));
                  }}
                />
              </div>
              <select
                value={reviewFilter}
                onChange={(e) => {
                  setLoadingList(true);
                  setReviewFilter(e.target.value as MaterialReviewStatus | '');
                  setListPage((prev) => ({ ...prev, number: 0 }));
                }}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-600"
              >
                <option value="">Tất cả trạng thái duyệt</option>
                <option value="PENDING">Chờ duyệt</option>
                <option value="APPROVED">Đã duyệt</option>
                <option value="REJECTED">Bị từ chối</option>
              </select>
            </div>

            {/* Table */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
                <FileText className="w-5 h-5 text-blue-600" />
                <h2 className="font-semibold text-slate-900">
                  Học liệu đã đăng
                </h2>
                <span className="text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                  {listPage.totalElements}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-6 py-3">Tiêu đề & Tác giả</th>
                      <th className="px-6 py-3">Môn học / Loại</th>
                      <th className="px-6 py-3">Phiên bản</th>
                      <th className="px-6 py-3">Trạng thái duyệt</th>
                      <th className="px-6 py-3">Ngày đăng</th>
                      <th className="px-6 py-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loadingList ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-6 py-12 text-center text-slate-500"
                        >
                          Đang tải danh sách học liệu...
                        </td>
                      </tr>
                    ) : listPage.content.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-6 py-12 text-center text-slate-500"
                        >
                          Bạn chưa đăng tải học liệu nào phù hợp.
                        </td>
                      </tr>
                    ) : (
                      listPage.content.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50">
                          <td className="px-6 py-4">
                            <p className="font-medium text-slate-900">
                              {item.title}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {item.author || item.ownerName || '—'}
                            </p>
                          </td>
                          <td className="px-6 py-4 text-xs text-slate-600">
                            <span className="block font-medium text-slate-800">
                              {item.subjectName || item.subject || '—'}
                            </span>
                            {item.materialTypeName && (
                              <span className="text-slate-500">
                                {item.materialTypeName}
                              </span>
                            )}
                          </td>
                          <td className="px-6 py-4 font-mono text-xs text-slate-600">
                            {item.latestVersion
                              ? `v${item.latestVersion.versionNumber}`
                              : 'Chưa có tệp'}
                          </td>
                          <td className="px-6 py-4">
                            <div className="space-y-1">
                              {renderReviewBadge(item.reviewStatus)}
                              {item.reviewStatus === 'REJECTED' &&
                                item.rejectReason && (
                                  <p className="text-xs text-red-600 max-w-xs">
                                    Lý do: {item.rejectReason}
                                  </p>
                                )}
                            </div>
                          </td>
                          <td className="px-6 py-4 text-xs text-slate-600">
                            {formatDate(item.createdAt)}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="flex justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                icon={<Eye className="w-4 h-4" />}
                                onClick={() =>
                                  navigate(`/materials/${item.id}`)
                                }
                              >
                                Chi tiết
                              </Button>
                              {item.latestVersion && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  icon={<Download className="w-4 h-4" />}
                                  onClick={() => void handleDownload(item)}
                                >
                                  Tải
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                icon={<Edit className="w-4 h-4" />}
                                onClick={() => setEditingMaterial(item)}
                              >
                                Sửa
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                icon={<FilePlus2 className="w-4 h-4 text-blue-600" />}
                                onClick={() => setVersionMaterial(item)}
                              >
                                Phiên bản mới
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                icon={
                                  <Trash2 className="w-4 h-4 text-red-500" />
                                }
                                onClick={() => void handleArchive(item)}
                              >
                                Ẩn
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between text-sm text-slate-500">
                <span>
                  Trang {listPage.totalPages ? listPage.number + 1 : 0} /{' '}
                  {listPage.totalPages || 0}
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={listPage.first || loadingList}
                    onClick={() => {
                      setLoadingList(true);
                      setListPage((prev) => ({
                        ...prev,
                        number: prev.number - 1,
                      }));
                    }}
                  >
                    Trước
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={listPage.last || loadingList}
                    onClick={() => {
                      setLoadingList(true);
                      setListPage((prev) => ({
                        ...prev,
                        number: prev.number + 1,
                      }));
                    }}
                  >
                    Sau
                  </Button>
                </div>
              </div>
            </div>
          </div>
        ) : (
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
        )}
      </div>

      <MaterialEditModal
        material={editingMaterial}
        subjects={subjects}
        materialTypes={materialTypes}
        onClose={() => setEditingMaterial(null)}
        onSaved={(updated) => {
          setEditingMaterial(null);
          setListMessage({
            type: 'success',
            text: `Đã cập nhật học liệu "${updated.title}".`,
          });
          setLoadingList(true);
          void loadMyList();
        }}
      />

      <MaterialUploadVersionModal
        material={versionMaterial}
        onClose={() => setVersionMaterial(null)}
        onUploaded={(ver) => {
          setVersionMaterial(null);
          setListMessage({
            type: 'success',
            text: `Đã tải lên phiên bản mới v${ver.versionNumber} (${ver.originalFilename}).`,
          });
          setLoadingList(true);
          void loadMyList();
        }}
      />
    </div>
  );
};

export default MyMaterialsPage;
