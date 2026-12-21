import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Archive,
  BookOpen,
  CheckCircle2,
  Download,
  Edit,
  Eye,
  FileCheck,
  FilePlus2,
  Layers,
  Search,
  XCircle,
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
  type MaterialStatus,
} from '../services/materialService';
import Button from '../components/common/Button';
import Input from '../components/common/Input';
import Modal from '../components/common/Modal';
import PageHeader from '../components/common/PageHeader';
import StatusBadge from '../components/common/StatusBadge';
import CategoryManagementTab from '../components/materials/CategoryManagementTab';
import {
  MaterialEditModal,
  MaterialUploadVersionModal,
} from '../components/materials/MaterialEditAndVersionModals';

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

const renderReviewBadge = (reviewStatus: MaterialReviewStatus) => {
  switch (reviewStatus) {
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

export const MaterialsPage: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'materials' | 'categories'>(
    'materials'
  );

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [materialTypeId, setMaterialTypeId] = useState('');
  const [reviewFilter, setReviewFilter] = useState<MaterialReviewStatus | ''>('');
  const [statusFilter, setStatusFilter] = useState<MaterialStatus | ''>('');

  // Categories for filters
  const [subjects, setSubjects] = useState<CategoryItem[]>([]);
  const [materialTypes, setMaterialTypes] = useState<CategoryItem[]>([]);

  // Data page
  const [page, setPage] = useState<MaterialPageResponse>({
    content: [],
    number: 0,
    size: 10,
    totalElements: 0,
    totalPages: 0,
    first: true,
    last: true,
  });
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Reject Modal
  const [rejectTarget, setRejectTarget] = useState<MaterialResponse | null>(
    null
  );
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [editingMaterial, setEditingMaterial] =
    useState<MaterialResponse | null>(null);
  const [versionMaterial, setVersionMaterial] =
    useState<MaterialResponse | null>(null);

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
        // Bỏ qua nếu chưa có danh mục
      });
    return () => {
      active = false;
    };
  }, []);

  const loadMaterials = useCallback(async () => {
    try {
      const data = await materialService.listAll({
        q: searchQuery,
        subjectId,
        materialTypeId,
        reviewStatus: reviewFilter,
        status: statusFilter,
        page: page.number,
        size: page.size,
      });
      setPage(data);
    } catch (err) {
      setMessage({
        type: 'error',
        text: extractErrorMessage(err, 'Không thể tải danh sách học liệu.'),
      });
    } finally {
      setLoading(false);
    }
  }, [
    materialTypeId,
    page.number,
    page.size,
    reviewFilter,
    searchQuery,
    statusFilter,
    subjectId,
  ]);

  useEffect(() => {
    if (activeTab !== 'materials') return;
    let active = true;
    materialService
      .listAll({
        q: searchQuery,
        subjectId,
        materialTypeId,
        reviewStatus: reviewFilter,
        status: statusFilter,
        page: page.number,
        size: page.size,
      })
      .then((data) => {
        if (active) setPage(data);
      })
      .catch((err) => {
        if (active) {
          setMessage({
            type: 'error',
            text: extractErrorMessage(err, 'Không thể tải danh sách học liệu.'),
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    activeTab,
    materialTypeId,
    page.number,
    page.size,
    reviewFilter,
    searchQuery,
    statusFilter,
    subjectId,
  ]);

  const handleApprove = async (item: MaterialResponse) => {
    setActionLoadingId(item.id);
    try {
      await materialService.approve(item.id);
      setMessage({
        type: 'success',
        text: `Đã duyệt học liệu "${item.title}".`,
      });
      setLoading(true);
      await loadMaterials();
    } catch (err) {
      setMessage({
        type: 'error',
        text: extractErrorMessage(err, 'Không thể duyệt học liệu.'),
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    if (!rejectReason.trim()) {
      setRejectError('Vui lòng nhập lý do từ chối.');
      return;
    }
    setActionLoadingId(rejectTarget.id);
    try {
      await materialService.reject(rejectTarget.id, rejectReason.trim());
      setMessage({
        type: 'success',
        text: `Đã từ chối học liệu "${rejectTarget.title}".`,
      });
      setRejectTarget(null);
      setRejectReason('');
      setRejectError('');
      setLoading(true);
      await loadMaterials();
    } catch (err) {
      setRejectError(extractErrorMessage(err, 'Không thể từ chối học liệu.'));
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleArchive = async (item: MaterialResponse) => {
    if (!window.confirm(`Xác nhận ẩn học liệu "${item.title}"?`)) return;
    setActionLoadingId(item.id);
    try {
      await materialService.archive(item.id);
      setMessage({
        type: 'success',
        text: `Đã ẩn học liệu "${item.title}".`,
      });
      setLoading(true);
      await loadMaterials();
    } catch (err) {
      setMessage({
        type: 'error',
        text: extractErrorMessage(err, 'Không thể ẩn học liệu.'),
      });
    } finally {
      setActionLoadingId(null);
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
      setMessage({
        type: 'error',
        text: `Không thể tải xuống "${item.title}".`,
      });
    }
  };

  return (
    <div className="w-full min-h-screen bg-[#F8FAFC] p-4 sm:p-6 lg:p-8 font-sans">
      <div className="max-w-7xl mx-auto space-y-6">
        <PageHeader
          title="Quản lý Học liệu số"
          description="Kiểm duyệt, quản lý học liệu và danh mục môn học / loại học liệu"
        />

        {/* Tab Switcher */}
        <div className="flex border-b border-slate-200 gap-6">
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setActiveTab('materials');
            }}
            className={`pb-3 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === 'materials'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Duyệt & Danh sách học liệu
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('categories')}
            className={`pb-3 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === 'categories'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Danh mục môn học & loại học liệu
          </button>
        </div>

        {activeTab === 'categories' ? (
          <CategoryManagementTab />
        ) : (
          <>
            {message && (
              <div
                role="status"
                className={`rounded-xl border px-4 py-3 text-sm ${
                  message.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-red-200 bg-red-50 text-red-700'
                }`}
              >
                {message.text}
              </div>
            )}

            {/* Filters */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-col lg:flex-row gap-3">
              <div className="flex-1">
                <Input
                  placeholder="Tìm kiếm theo tiêu đề, tác giả, môn học..."
                  icon={<Search className="w-4 h-4 text-slate-400" />}
                  value={searchQuery}
                  onChange={(e) => {
                    setLoading(true);
                    setSearchQuery(e.target.value);
                    setPage((prev) => ({ ...prev, number: 0 }));
                  }}
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <div className="relative">
                  <BookOpen className="w-4 h-4 text-slate-400 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
                  <select
                    value={subjectId}
                    onChange={(e) => {
                      setLoading(true);
                      setSubjectId(e.target.value);
                      setPage((prev) => ({ ...prev, number: 0 }));
                    }}
                    className="pl-9 pr-7 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-700 outline-none focus:border-blue-600"
                  >
                    <option value="">Tất cả môn học</option>
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="relative">
                  <Layers className="w-4 h-4 text-slate-400 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
                  <select
                    value={materialTypeId}
                    onChange={(e) => {
                      setLoading(true);
                      setMaterialTypeId(e.target.value);
                      setPage((prev) => ({ ...prev, number: 0 }));
                    }}
                    className="pl-9 pr-7 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-700 outline-none focus:border-blue-600"
                  >
                    <option value="">Tất cả loại</option>
                    {materialTypes.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <select
                  value={reviewFilter}
                  onChange={(e) => {
                    setLoading(true);
                    setReviewFilter(e.target.value as MaterialReviewStatus | '');
                    setPage((prev) => ({ ...prev, number: 0 }));
                  }}
                  className="px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-700 outline-none focus:border-blue-600"
                >
                  <option value="">Tất cả trạng thái duyệt</option>
                  <option value="PENDING">Chờ duyệt</option>
                  <option value="APPROVED">Đã duyệt</option>
                  <option value="REJECTED">Bị từ chối</option>
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setLoading(true);
                    setStatusFilter(e.target.value as MaterialStatus | '');
                    setPage((prev) => ({ ...prev, number: 0 }));
                  }}
                  className="px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-700 outline-none focus:border-blue-600"
                >
                  <option value="">Tất cả hiển thị</option>
                  <option value="ACTIVE">Đang hiển thị</option>
                  <option value="ARCHIVED">Đã ẩn</option>
                </select>
              </div>
            </div>

            {/* Materials Table */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
                <FileCheck className="w-5 h-5 text-blue-600" />
                <h2 className="font-semibold text-slate-900">
                  Danh sách học liệu
                </h2>
                <span className="text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                  {page.totalElements}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-6 py-3">Tiêu đề & Tác giả</th>
                      <th className="px-6 py-3">Môn học / Loại</th>
                      <th className="px-6 py-3">Người đăng</th>
                      <th className="px-6 py-3">Duyệt / Trạng thái</th>
                      <th className="px-6 py-3">Ngày đăng</th>
                      <th className="px-6 py-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loading ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-6 py-12 text-center text-slate-500"
                        >
                          Đang tải dữ liệu...
                        </td>
                      </tr>
                    ) : page.content.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-6 py-12 text-center text-slate-500"
                        >
                          Không tìm thấy học liệu nào.
                        </td>
                      </tr>
                    ) : (
                      page.content.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50">
                          <td className="px-6 py-4">
                            <p className="font-medium text-slate-900">
                              {item.title}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {item.author || 'Chưa rõ tác giả'}
                              {item.latestVersion &&
                                ` · v${item.latestVersion.versionNumber}`}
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
                          <td className="px-6 py-4 text-xs text-slate-600">
                            {item.ownerName || '—'}
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex flex-wrap gap-1.5 items-center">
                              {renderReviewBadge(item.reviewStatus)}
                              {item.status === 'ARCHIVED' && (
                                <StatusBadge status="default">Đã ẩn</StatusBadge>
                              )}
                            </div>
                            {item.reviewStatus === 'REJECTED' &&
                              item.rejectReason && (
                                <p className="text-xs text-red-600 mt-1 max-w-xs">
                                  Lý do: {item.rejectReason}
                                </p>
                              )}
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
                              {item.status === 'ACTIVE' &&
                                item.reviewStatus !== 'APPROVED' && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    disabled={actionLoadingId === item.id}
                                    icon={
                                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                    }
                                    onClick={() => void handleApprove(item)}
                                  >
                                    Duyệt
                                  </Button>
                                )}
                              {item.status === 'ACTIVE' &&
                                item.reviewStatus !== 'REJECTED' && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    disabled={actionLoadingId === item.id}
                                    icon={
                                      <XCircle className="w-4 h-4 text-amber-600" />
                                    }
                                    onClick={() => {
                                      setRejectTarget(item);
                                      setRejectReason('');
                                      setRejectError('');
                                    }}
                                  >
                                    Từ chối
                                  </Button>
                                )}
                              {item.status === 'ACTIVE' && (
                                <>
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
                                    icon={
                                      <FilePlus2 className="w-4 h-4 text-blue-600" />
                                    }
                                    onClick={() => setVersionMaterial(item)}
                                  >
                                    Phiên bản mới
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    disabled={actionLoadingId === item.id}
                                    icon={
                                      <Archive className="w-4 h-4 text-red-500" />
                                    }
                                    onClick={() => void handleArchive(item)}
                                  >
                                    Ẩn
                                  </Button>
                                </>
                              )}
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
                  Trang {page.totalPages ? page.number + 1 : 0} /{' '}
                  {page.totalPages || 0}
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page.first || loading}
                    onClick={() => {
                      setLoading(true);
                      setPage((prev) => ({ ...prev, number: prev.number - 1 }));
                    }}
                  >
                    Trước
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page.last || loading}
                    onClick={() => {
                      setLoading(true);
                      setPage((prev) => ({ ...prev, number: prev.number + 1 }));
                    }}
                  >
                    Sau
                  </Button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Reject Reason Modal */}
      <Modal
        isOpen={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Từ chối duyệt học liệu"
        size="md"
      >
        {rejectTarget && (
          <form onSubmit={handleRejectSubmit} className="space-y-4">
            <p className="text-sm text-slate-600">
              Bạn đang từ chối học liệu:{' '}
              <strong className="text-slate-900">{rejectTarget.title}</strong>
            </p>
            {rejectError && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {rejectError}
              </p>
            )}
            <div>
              <label
                htmlFor="reject-reason"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Lý do từ chối *
              </label>
              <textarea
                id="reject-reason"
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                maxLength={500}
                placeholder="Nhập lý do để giảng viên chỉnh sửa và nộp lại..."
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20"
                required
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setRejectTarget(null)}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                variant="primary"
                isLoading={actionLoadingId === rejectTarget.id}
              >
                Xác nhận từ chối
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <MaterialEditModal
        material={editingMaterial}
        subjects={subjects}
        materialTypes={materialTypes}
        onClose={() => setEditingMaterial(null)}
        onSaved={(updated) => {
          setEditingMaterial(null);
          setMessage({
            type: 'success',
            text: `Đã cập nhật học liệu "${updated.title}".`,
          });
          setLoading(true);
          void loadMaterials();
        }}
      />

      <MaterialUploadVersionModal
        material={versionMaterial}
        onClose={() => setVersionMaterial(null)}
        onUploaded={(ver) => {
          setVersionMaterial(null);
          setMessage({
            type: 'success',
            text: `Đã tải lên phiên bản mới v${ver.versionNumber} (${ver.originalFilename}).`,
          });
          setLoading(true);
          void loadMaterials();
        }}
      />
    </div>
  );
};

export default MaterialsPage;
