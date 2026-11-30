import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Edit,
  FolderPlus,
  Layers,
  PowerOff,
  Search,
} from 'lucide-react';
import {
  categoryService,
  type CategoryItem,
  type CategoryPayload,
  type CategoryResource,
  type PageResponse,
} from '../../services/categoryService';
import Button from '../common/Button';
import Input from '../common/Input';
import Modal from '../common/Modal';
import StatusBadge from '../common/StatusBadge';

const RESOURCE_META: Record<
  CategoryResource,
  {
    label: string;
    singular: string;
    codePlaceholder: string;
    namePlaceholder: string;
    maxNameLength: number;
  }
> = {
  subjects: {
    label: 'Môn học',
    singular: 'môn học',
    codePlaceholder: 'VD: CS101',
    namePlaceholder: 'VD: Lập trình Web',
    maxNameLength: 150,
  },
  'material-types': {
    label: 'Loại học liệu',
    singular: 'loại học liệu',
    codePlaceholder: 'VD: SLIDE',
    namePlaceholder: 'VD: Bài giảng điện tử',
    maxNameLength: 120,
  },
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
    const firstFieldError = Object.values(fields)[0];
    if (firstFieldError) return firstFieldError;
  }
  return err?.response?.data?.error || fallback;
};

export const CategoryManagementTab: React.FC = () => {
  const [resource, setResource] = useState<CategoryResource>('subjects');
  const [page, setPage] = useState<PageResponse<CategoryItem>>({
    content: [],
    number: 0,
    size: 10,
    totalElements: 0,
    totalPages: 0,
    first: true,
    last: true,
  });
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<CategoryItem | null>(null);

  const meta = RESOURCE_META[resource];

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await categoryService.list(resource, {
        q: query,
        page: page.number,
        size: page.size,
      });
      setPage(data);
    } catch (error) {
      setMessage({
        type: 'error',
        text: extractErrorMessage(
          error,
          `Không thể tải danh sách ${meta.singular}.`
        ),
      });
    } finally {
      setLoading(false);
    }
  }, [meta.singular, page.number, page.size, query, resource]);

  useEffect(() => {
    let active = true;
    categoryService
      .list(resource, {
        q: query,
        page: page.number,
        size: page.size,
      })
      .then((data) => {
        if (active) setPage(data);
      })
      .catch((error) => {
        if (active) {
          setMessage({
            type: 'error',
            text: extractErrorMessage(
              error,
              `Không thể tải danh sách ${meta.singular}.`
            ),
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [meta.singular, page.number, page.size, query, resource]);

  const switchResource = (next: CategoryResource) => {
    setLoading(true);
    setResource(next);
    setQuery('');
    setMessage(null);
    setPage((prev) => ({ ...prev, number: 0 }));
  };

  const handleSave = async (payload: CategoryPayload, target?: CategoryItem) => {
    try {
      if (target) {
        await categoryService.update(resource, target.id, payload);
        setMessage({
          type: 'success',
          text: `Đã cập nhật ${meta.singular} "${payload.name}".`,
        });
      } else {
        await categoryService.create(resource, payload);
        setMessage({
          type: 'success',
          text: `Đã thêm ${meta.singular} "${payload.name}".`,
        });
      }
      setCreating(false);
      setEditing(null);
      await load();
    } catch (error) {
      setMessage({
        type: 'error',
        text: extractErrorMessage(
          error,
          `Không thể lưu ${meta.singular}. Vui lòng kiểm tra lại dữ liệu.`
        ),
      });
    }
  };

  const handleDeactivate = async (item: CategoryItem) => {
    if (
      !window.confirm(
        `Xác nhận vô hiệu hóa ${meta.singular} "${item.name}" (${item.code})?`
      )
    ) {
      return;
    }
    try {
      await categoryService.deactivate(resource, item.id);
      setMessage({
        type: 'success',
        text: `Đã vô hiệu hóa ${meta.singular} "${item.name}".`,
      });
      await load();
    } catch (error) {
      setMessage({
        type: 'error',
        text: extractErrorMessage(
          error,
          `Không thể vô hiệu hóa ${meta.singular}.`
        ),
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation between Subjects and Material Types */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
        <div className="inline-flex rounded-lg bg-slate-100 p-1 self-start">
          <button
            type="button"
            onClick={() => switchResource('subjects')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${
              resource === 'subjects'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            Danh mục Môn học
          </button>
          <button
            type="button"
            onClick={() => switchResource('material-types')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${
              resource === 'material-types'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-4 h-4" />
            Danh mục Loại học liệu
          </button>
        </div>

        <Button
          variant="primary"
          size="md"
          icon={<FolderPlus className="w-4 h-4" />}
          onClick={() => setCreating(true)}
        >
          Thêm {meta.singular}
        </Button>
      </div>

      {message && (
        <div
          role="status"
          className={`rounded-lg border px-4 py-3 text-sm ${
            message.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Search bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
        <div className="max-w-md">
          <Input
            placeholder={`Tìm theo mã hoặc tên ${meta.singular}...`}
            icon={<Search className="w-4 h-4 text-slate-400" />}
            value={query}
            onChange={(e) => {
              setLoading(true);
              setQuery(e.target.value);
              setPage((prev) => ({ ...prev, number: 0 }));
            }}
          />
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {resource === 'subjects' ? (
              <BookOpen className="w-5 h-5 text-blue-600" />
            ) : (
              <Layers className="w-5 h-5 text-blue-600" />
            )}
            <h2 className="font-semibold text-slate-900">
              Danh sách {meta.label}
            </h2>
            <span className="text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
              {page.totalElements}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-6 py-3">Mã</th>
                <th className="px-6 py-3">Tên {meta.singular}</th>
                <th className="px-6 py-3">Mô tả</th>
                <th className="px-6 py-3">Trạng thái</th>
                <th className="px-6 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-6 py-12 text-center text-slate-500"
                  >
                    Đang tải dữ liệu...
                  </td>
                </tr>
              ) : page.content.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-6 py-12 text-center text-slate-500"
                  >
                    Chưa có {meta.singular} nào.
                  </td>
                </tr>
              ) : (
                page.content.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-6 py-4 font-mono text-xs font-semibold text-slate-800">
                      {item.code}
                    </td>
                    <td className="px-6 py-4 font-medium text-slate-900">
                      {item.name}
                    </td>
                    <td className="px-6 py-4 text-slate-600 max-w-xs truncate">
                      {item.description || '—'}
                    </td>
                    <td className="px-6 py-4">
                      {item.active ? (
                        <StatusBadge status="success" dot>
                          Hoạt động
                        </StatusBadge>
                      ) : (
                        <StatusBadge status="danger" dot>
                          Ngưng hoạt động
                        </StatusBadge>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={<Edit className="w-4 h-4" />}
                          onClick={() => setEditing(item)}
                        >
                          Sửa
                        </Button>
                        {item.active && (
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={<PowerOff className="w-4 h-4 text-red-500" />}
                            onClick={() => void handleDeactivate(item)}
                          >
                            Vô hiệu hóa
                          </Button>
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

      {/* Create Modal */}
      <Modal
        isOpen={creating}
        onClose={() => setCreating(false)}
        title={`Thêm ${meta.singular} mới`}
        size="md"
      >
        <CategoryForm
          meta={meta}
          onCancel={() => setCreating(false)}
          onSubmit={(payload) => void handleSave(payload)}
        />
      </Modal>

      {/* Edit Modal */}
      <Modal
        isOpen={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`Cập nhật ${meta.singular}`}
        size="md"
      >
        {editing && (
          <CategoryForm
            meta={meta}
            initial={editing}
            onCancel={() => setEditing(null)}
            onSubmit={(payload) => void handleSave(payload, editing)}
          />
        )}
      </Modal>
    </div>
  );
};

interface CategoryFormProps {
  meta: (typeof RESOURCE_META)[CategoryResource];
  initial?: CategoryItem;
  onCancel: () => void;
  onSubmit: (payload: CategoryPayload) => void;
}

const CategoryForm: React.FC<CategoryFormProps> = ({
  meta,
  initial,
  onCancel,
  onSubmit,
}) => {
  const [code, setCode] = useState(initial?.code ?? '');
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [active, setActive] = useState(initial ? initial.active : true);
  const [error, setError] = useState('');

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedCode = code.trim();
    const trimmedName = name.trim();
    if (!trimmedCode || trimmedCode.length > 50) {
      setError(`Mã ${meta.singular} không được trống và tối đa 50 ký tự.`);
      return;
    }
    if (!trimmedName || trimmedName.length > meta.maxNameLength) {
      setError(
        `Tên ${meta.singular} không được trống và tối đa ${meta.maxNameLength} ký tự.`
      );
      return;
    }
    onSubmit({
      code: trimmedCode,
      name: trimmedName,
      description: description.trim() || undefined,
      active,
    });
  };

  return (
    <form onSubmit={handleFormSubmit} className="space-y-4">
      {error && (
        <p className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <Input
        label={`Mã ${meta.singular}`}
        placeholder={meta.codePlaceholder}
        value={code}
        onChange={(e) => setCode(e.target.value)}
        maxLength={50}
        required
      />
      <Input
        label={`Tên ${meta.singular}`}
        placeholder={meta.namePlaceholder}
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={meta.maxNameLength}
        required
      />
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">
          Mô tả
        </label>
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={`Nhập mô tả cho ${meta.singular} (tùy chọn)`}
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 outline-none transition-all focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20"
        />
      </div>
      {initial && (
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
          />
          Đang hoạt động
        </label>
      )}
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Hủy
        </Button>
        <Button type="submit">
          {initial ? 'Lưu thay đổi' : `Tạo ${meta.singular}`}
        </Button>
      </div>
    </form>
  );
};

export default CategoryManagementTab;
