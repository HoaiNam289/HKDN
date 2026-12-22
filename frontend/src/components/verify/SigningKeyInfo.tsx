import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, KeyRound } from 'lucide-react';
import { getSigningKey, type SigningKeyInfo as SigningKey } from '../../services/verification';

/** Rut gon van tay de vua mot dong: 4 cap dau ... 4 cap cuoi. */
const shortFingerprint = (value: string) => {
  const parts = value.split(':');
  return parts.length <= 8 ? value : `${parts.slice(0, 4).join(':')} … ${parts.slice(-4).join(':')}`;
};

/**
 * Thong tin khoa ky so cong khai cua he thong: ma khoa, van tay va nut tai file .pem,
 * de ben thu ba tu kiem tra chu ky ma khong can tin he thong.
 */
const SigningKeyInfo: React.FC = () => {
  const [key, setKey] = useState<SigningKey | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    getSigningKey()
      .then((data) => {
        if (active) setKey(data);
      })
      .catch(() => {
        // Khong lay duoc khoa thi an khoi thong tin nay, ket qua xac thuc van hien binh thuong.
      });
    return () => {
      active = false;
    };
  }, []);

  if (!key?.configured || !key.publicKeyPem || !key.fingerprint) return null;

  const downloadPem = () => {
    const url = URL.createObjectURL(new Blob([key.publicKeyPem ?? ''], { type: 'application/x-pem-file' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${key.keyId}.pem`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const copyFingerprint = async () => {
    try {
      await navigator.clipboard.writeText(key.fingerprint ?? '');
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Trinh duyet chan clipboard thi bo qua.
    }
  };

  return (
    <div className="flex flex-col gap-2 py-1.5 border-t border-slate-100 pt-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
        <span className="text-slate-600 inline-flex items-center gap-1">
          <KeyRound className="w-3.5 h-3.5" /> Khóa ký của hệ thống:
        </span>
        <span className="font-semibold text-slate-800">
          {key.keyId}
          {key.keySize ? ` · RSA-${key.keySize}` : ''}
        </span>
      </div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
        <span className="text-slate-600">Vân tay SHA-256:</span>
        <button
          type="button"
          onClick={() => void copyFingerprint()}
          title={key.fingerprint}
          className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-700 hover:text-blue-600 cursor-pointer"
        >
          {shortFingerprint(key.fingerprint)}
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
      </div>
      <button
        type="button"
        onClick={downloadPem}
        className="self-start inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" /> Tải khóa công khai (.pem) để tự kiểm tra chữ ký
      </button>
    </div>
  );
};

export default SigningKeyInfo;
