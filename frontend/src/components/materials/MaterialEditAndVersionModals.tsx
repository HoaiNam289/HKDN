import React, { useRef, useState } from 'react';
import { FileText, FileUp, Upload, X } from 'lucide-react';
import type { CategoryItem } from '../../services/categoryService';
import {
  materialService,
  type MaterialResponse,
  type MaterialVersionResponse,
} from '../../services/materialService';
import Button from '../common/Button';
import Input from '../common/Input';
import Modal from '../common/Modal';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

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

interface MaterialEditModalProps {
  material: MaterialResponse | null;
  subjects: CategoryItem[];
  materialTypes: CategoryItem[];
  onClose: () => void;
  onSaved: (updated: MaterialResponse) => void;
}

export const MaterialEditModal: React.FC<MaterialEditModalProps> = ({
  material,
  subjects,
  materialTypes,
  onClose,
  onSaved,
}) => {
  if (!material) return null;
  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Chỉnh sửa thông tin học liệu"
      size="lg"
    >
      <MaterialEditForm
        key={material.id}
        material={material}
        subjects={subjects}
        materialTypes={materialTypes}
        onClose={onClose}
        onSaved={onSaved}
      />
    </Modal>
  );
};

const MaterialEditForm: React.FC<{
  material: MaterialResponse;
  subjects: CategoryItem[];
  materialTypes: CategoryItem[];
  onClose: () => void;
  onSaved: (updated: MaterialResponse) => void;
}> = ({ material, subjects, materialTypes, onClose, onSaved }) => {
  const [title, setTitle] = useState(material.title);
  const [author, setAuthor] = useState(material.author ?? '');
  const [subjectId, setSubjectId] = useState(material.subjectId ?? '');
  const [materialTypeId, setMaterialTypeId] = useState(
    material.materialTypeId ?? ''
  );
  const [description, setDescription] = useState(material.description ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!title.trim()) {
      setError('Tiêu đề học liệu không được để trống.');
      return;
    }
    if (title.trim().length > 255) {
      setError('Tiêu đề học liệu tối đa 255 ký tự.');
      return;
    }
    if (author.trim().length > 255) {
      setError('Tên tác giả tối đa 255 ký tự.');
      return;
    }
    setSaving(true);
    try {
      const updated = await materialService.update(material.id, {
        title: title.trim(),
        author: author.trim() || undefined,
        description: description.trim() || undefined,
        subjectId: subjectId || undefined,
        materialTypeId: materialTypeId || undefined,
      });
      onSaved(updated);
    } catch (err) {
      setError(extractErrorMessage(err, 'Không thể cập nhật học liệu.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          label="Tiêu đề học liệu *"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={255}
          required
        />
        <Input
          label="Tác giả"
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
          maxLength={255}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Môn học
          </label>
          <select
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600"
          >
            <option value="">-- Không chọn --</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Loại học liệu
          </label>
          <select
            value={materialTypeId}
            onChange={(e) => setMaterialTypeId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600"
          >
            <option value="">-- Không chọn --</option>
            {materialTypes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.code} — {t.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">
          Mô tả
        </label>
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600"
        />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="secondary" onClick={onClose}>
          Hủy
        </Button>
        <Button type="submit" variant="primary" isLoading={saving}>
          Lưu thay đổi
        </Button>
      </div>
    </form>
  );
};

interface MaterialUploadVersionModalProps {
  material: MaterialResponse | null;
  onClose: () => void;
  onUploaded: (version: MaterialVersionResponse) => void;
}

export const MaterialUploadVersionModal: React.FC<
  MaterialUploadVersionModalProps
> = ({ material, onClose, onUploaded }) => {
  if (!material) return null;
  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`Đăng phiên bản mới — ${material.title}`}
      size="md"
    >
      <MaterialUploadVersionForm
        key={material.id}
        material={material}
        onClose={onClose}
        onUploaded={onUploaded}
      />
    </Modal>
  );
};

const MaterialUploadVersionForm: React.FC<{
  material: MaterialResponse;
  onClose: () => void;
  onUploaded: (version: MaterialVersionResponse) => void;
}> = ({ material, onClose, onUploaded }) => {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const selectFile = (selected: File | null) => {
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
    if (!file) {
      setError('Vui lòng chọn tệp PDF phiên bản mới.');
      return;
    }
    setUploading(true);
    try {
      const saved = await materialService.uploadVersion(material.id, file);
      onUploaded(saved);
    } catch (err) {
      setError(extractErrorMessage(err, 'Không thể tải lên phiên bản mới.'));
    } finally {
      setUploading(false);
    }
  };

  const nextVersion = (material.latestVersion?.versionNumber ?? 0) + 1;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <p className="text-sm text-slate-600">
        Phiên bản tiếp theo sẽ được đánh số{' '}
        <strong className="font-mono text-slate-900">
          v{nextVersion}
        </strong>
        .
      </p>

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => selectFile(e.target.files?.[0] ?? null)}
      />

      {!file ? (
        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
          }}
          className="border-2 border-dashed border-slate-300 hover:border-blue-400 rounded-xl p-6 text-center cursor-pointer transition-colors"
        >
          <FileUp className="w-8 h-8 text-blue-600 mx-auto mb-2" />
          <p className="text-sm font-medium text-slate-700">
            Chọn tệp PDF phiên bản mới
          </p>
          <p className="text-xs text-slate-500 mt-1">Tối đa 10 MB</p>
        </div>
      ) : (
        <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50/60 px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="w-5 h-5 text-blue-600 shrink-0" />
            <span className="text-sm font-medium text-slate-900 truncate">
              {file.name}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setFile(null);
              if (inputRef.current) inputRef.current.value = '';
            }}
            className="p-1 text-slate-500 hover:text-red-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="secondary" onClick={onClose}>
          Hủy
        </Button>
        <Button
          type="submit"
          variant="primary"
          icon={<Upload className="w-4 h-4" />}
          isLoading={uploading}
        >
          Tải lên v{nextVersion}
        </Button>
      </div>
    </form>
  );
};
