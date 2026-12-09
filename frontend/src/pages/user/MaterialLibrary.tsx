import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Download,
  Eye,
  FileText,
  Filter,
  Grid3X3,
  Layers,
  List,
  Search,
  User as UserIcon,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  categoryService,
  type CategoryItem,
} from '../../services/categoryService';
import {
  materialService,
  type MaterialPageResponse,
  type MaterialResponse,
} from '../../services/materialService';
import Button from '../../components/common/Button';
import StatusBadge from '../../components/common/StatusBadge';

const formatFileSize = (bytes?: number): string => {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
};

const formatDate = (dateString?: string | null) => {
  if (!dateString) return '—';
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date(dateString));
  } catch {
    return dateString;
  }
};

const MaterialLibrary: React.FC = () => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [materialTypeId, setMaterialTypeId] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const [subjects, setSubjects] = useState<CategoryItem[]>([]);
  const [materialTypes, setMaterialTypes] = useState<CategoryItem[]>([]);
  const [page, setPage] = useState<MaterialPageResponse>({
    content: [],
    number: 0,
    size: 9,
    totalElements: 0,
    totalPages: 0,
    first: true,
    last: true,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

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
        // Bỏ qua lỗi danh mục nếu chưa có dữ liệu
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    materialService
      .getLibrary({
        q: searchQuery,
        subjectId,
        materialTypeId,
        page: page.number,
        size: page.size,
      })
      .then((data) => {
        if (active) {
          setPage(data);
          setError('');
        }
      })
      .catch(() => {
        if (active) {
          setError('Không thể tải danh sách thư viện học liệu.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [materialTypeId, page.number, page.size, searchQuery, subjectId]);

  const handleDownload = async (item: MaterialResponse) => {
    setDownloadingId(item.id);
    try {
      const filename =
        item.latestVersion?.originalFilename || `${item.title}.pdf`;
      await materialService.downloadLatest(item.id, filename);
    } catch {
      setError(`Không thể tải xuống học liệu "${item.title}".`);
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 page-transition">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between mb-8 gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Thư viện học liệu số
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Truy cập các tài liệu học tập đã được kiểm duyệt và xác thực
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <BookOpen className="w-4 h-4 text-blue-600" />
          <span>
            Tổng:{' '}
            <strong className="text-slate-900">{page.totalElements}</strong> tài
            liệu đã duyệt
          </span>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col lg:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Tìm kiếm theo tiêu đề, tác giả, môn học..."
            value={searchQuery}
            onChange={(e) => {
              setLoading(true);
              setSearchQuery(e.target.value);
              setPage((prev) => ({ ...prev, number: 0 }));
            }}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            <select
              value={subjectId}
              onChange={(e) => {
                setLoading(true);
                setSubjectId(e.target.value);
                setPage((prev) => ({ ...prev, number: 0 }));
              }}
              className="pl-10 pr-8 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer appearance-none"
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
            <Layers className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            <select
              value={materialTypeId}
              onChange={(e) => {
                setLoading(true);
                setMaterialTypeId(e.target.value);
                setPage((prev) => ({ ...prev, number: 0 }));
              }}
              className="pl-10 pr-8 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer appearance-none"
            >
              <option value="">Tất cả loại học liệu</option>
              {materialTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          {/* View Mode Toggle */}
          <div className="flex items-center bg-slate-100 rounded-lg p-1">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === 'grid'
                  ? 'bg-white text-blue-600 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
              title="Dạng lưới"
            >
              <Grid3X3 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === 'list'
                  ? 'bg-white text-blue-600 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
              title="Dạng danh sách"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center text-slate-500 text-sm">
          Đang tải thư viện học liệu...
        </div>
      ) : page.content.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
          <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-800">
            Chưa có học liệu phù hợp
          </h3>
          <p className="text-sm text-slate-500 mt-1">
            Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc môn học / loại học liệu.
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {page.content.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {(item.subjectName || item.subject) && (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200/70">
                        {item.subjectName || item.subject}
                      </span>
                    )}
                    {item.materialTypeName && (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                        {item.materialTypeName}
                      </span>
                    )}
                  </div>
                  <StatusBadge
                    status={
                      item.latestVersion?.signatureId ? 'success' : 'warning'
                    }
                    dot
                  >
                    {item.latestVersion?.signatureId ? 'Đã ký số' : 'Chưa ký'}
                  </StatusBadge>
                </div>

                <div>
                  <h3 className="font-semibold text-slate-900 line-clamp-2 text-base">
                    {item.title}
                  </h3>
                  {item.description && (
                    <p className="text-xs text-slate-500 line-clamp-2 mt-1">
                      {item.description}
                    </p>
                  )}
                </div>

                <div className="text-xs text-slate-500 space-y-1 pt-1 border-t border-slate-100">
                  <div className="flex items-center gap-1.5">
                    <UserIcon className="w-3.5 h-3.5 text-slate-400" />
                    <span>
                      {item.author || item.ownerName || 'Chưa rõ tác giả'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-slate-400" />
                      {item.latestVersion
                        ? `v${item.latestVersion.versionNumber} · ${formatFileSize(item.latestVersion.fileSize)}`
                        : 'Chưa có tệp'}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      {formatDate(item.createdAt)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                <Button
                  variant="secondary"
                  size="sm"
                  className="flex-1"
                  icon={<Eye className="w-4 h-4" />}
                  onClick={() => navigate(`/materials/${item.id}`)}
                >
                  Chi tiết
                </Button>
                {item.latestVersion && (
                  <Button
                    variant="primary"
                    size="sm"
                    className="flex-1"
                    icon={<Download className="w-4 h-4" />}
                    isLoading={downloadingId === item.id}
                    onClick={() => void handleDownload(item)}
                  >
                    Tải về
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-6 py-3">Tiêu đề</th>
                  <th className="px-6 py-3">Môn học / Loại</th>
                  <th className="px-6 py-3">Tác giả</th>
                  <th className="px-6 py-3">Phiên bản</th>
                  <th className="px-6 py-3">Ký số</th>
                  <th className="px-6 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {page.content.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-6 py-4 font-medium text-slate-900">
                      {item.title}
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-600">
                      {item.subjectName || item.subject || '—'}
                      {item.materialTypeName && ` · ${item.materialTypeName}`}
                    </td>
                    <td className="px-6 py-4 text-slate-600">
                      {item.author || item.ownerName || '—'}
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-slate-600">
                      {item.latestVersion
                        ? `v${item.latestVersion.versionNumber}`
                        : '—'}
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge
                        status={
                          item.latestVersion?.signatureId
                            ? 'success'
                            : 'warning'
                        }
                        dot
                      >
                        {item.latestVersion?.signatureId
                          ? 'Đã ký số'
                          : 'Chưa ký'}
                      </StatusBadge>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={<Eye className="w-4 h-4" />}
                          onClick={() => navigate(`/materials/${item.id}`)}
                        >
                          Chi tiết
                        </Button>
                        {item.latestVersion && (
                          <Button
                            variant="secondary"
                            size="sm"
                            icon={<Download className="w-4 h-4" />}
                            isLoading={downloadingId === item.id}
                            onClick={() => void handleDownload(item)}
                          >
                            Tải về
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination */}
      {page.totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between text-sm text-slate-600">
          <span>
            Trang {page.number + 1} / {page.totalPages}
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
      )}
    </div>
  );
};

export default MaterialLibrary;
