import React, { useState } from 'react';
import { Filter, Search, X } from 'lucide-react';
import Button from '../common/Button';
import type { VerificationLogFilter } from '../../services/verification';

interface Props {
  /** Bo loc dang ap dung (de nut "Xoa loc" biet co dang loc hay khong). */
  value: VerificationLogFilter;
  onApply: (filter: VerificationLogFilter) => void;
  disabled?: boolean;
}

const METHOD_OPTIONS: { value: VerificationLogFilter['method']; label: string }[] = [
  { value: '', label: 'Tất cả cách xác thực' },
  { value: 'CODE', label: 'Mã / QR' },
  { value: 'PDF', label: 'Upload PDF' },
  { value: 'MATERIAL', label: 'Học liệu số' },
];

const RESULT_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'Tất cả kết quả' },
  { value: 'VALID', label: 'Hợp lệ' },
  { value: 'UNVERIFIED', label: 'Không xác thực được' },
  { value: 'NOT_FOUND', label: 'Không tìm thấy' },
  { value: 'REVOKED', label: 'Đã thu hồi' },
  { value: 'EXPIRED', label: 'Đã hết hạn' },
  { value: 'PENDING', label: 'Chưa phát hành / chưa duyệt' },
  { value: 'UNSIGNED', label: 'Chưa ký số (học liệu)' },
  { value: 'ARCHIVED', label: 'Ngừng sử dụng (học liệu)' },
  { value: 'INVALID', label: 'Dữ liệu lỗi' },
];

const inputClass =
  'h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500';

const hasFilter = (filter: VerificationLogFilter) =>
  Object.values(filter).some((value) => value !== undefined && value !== '');

/** Thanh loc lich su xac thuc: tu khoa, cach xac thuc, ket qua, khoang ngay. */
const VerificationFilterBar: React.FC<Props> = ({ value, onApply, disabled }) => {
  const [draft, setDraft] = useState<VerificationLogFilter>(value);

  const update = (patch: Partial<VerificationLogFilter>) => setDraft((current) => ({ ...current, ...patch }));

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onApply({ ...draft, q: draft.q?.trim() });
  };

  const handleReset = () => {
    setDraft({});
    onApply({});
  };

  const dateError = Boolean(draft.from && draft.to && draft.from > draft.to);

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 space-y-3"
      aria-label="Lọc lịch sử xác thực"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_auto_auto] gap-3">
        <label className="relative">
          <span className="sr-only">Từ khóa</span>
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={draft.q ?? ''}
            onChange={(event) => update({ q: event.target.value })}
            placeholder="Mã chứng chỉ, tên học liệu hoặc địa chỉ IP"
            className={`${inputClass} w-full pl-9`}
            maxLength={100}
          />
        </label>
        <label>
          <span className="sr-only">Cách xác thực</span>
          <select
            value={draft.method ?? ''}
            onChange={(event) => update({ method: event.target.value as VerificationLogFilter['method'] })}
            className={`${inputClass} w-full`}
          >
            {METHOD_OPTIONS.map((option) => (
              <option key={option.label} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Kết quả</span>
          <select
            value={draft.result ?? ''}
            onChange={(event) => update({ result: event.target.value })}
            className={`${inputClass} w-full`}
          >
            {RESULT_OPTIONS.map((option) => (
              <option key={option.label} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs text-slate-500">
            Từ
            <input
              type="date"
              value={draft.from ?? ''}
              onChange={(event) => update({ from: event.target.value })}
              className={inputClass}
            />
          </label>
          <label className="flex items-center gap-1.5 text-xs text-slate-500">
            đến
            <input
              type="date"
              value={draft.to ?? ''}
              onChange={(event) => update({ to: event.target.value })}
              className={inputClass}
            />
          </label>
        </div>
        <div className="flex items-center gap-2">
          <Button type="submit" variant="primary" icon={<Filter className="w-4 h-4" />} disabled={disabled || dateError}>
            Lọc
          </Button>
          {(hasFilter(value) || hasFilter(draft)) && (
            <Button type="button" variant="ghost" icon={<X className="w-4 h-4" />} onClick={handleReset} disabled={disabled}>
              Xóa lọc
            </Button>
          )}
        </div>
      </div>
      {dateError && <p className="text-xs text-red-600">Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.</p>}
    </form>
  );
};

export default VerificationFilterBar;
