import React, { useEffect, useState } from 'react';
import { Download, ExternalLink, QrCode } from 'lucide-react';
import { getCertificateQrByCode } from '../../services/verification';
import CertificateVerificationStatsCard from './CertificateVerificationStats';

interface CertificateQrPanelProps {
  /** Ma chung chi (vd: CERT-TEST-002). Ma QR chua dung ma nay. */
  code: string;
}

type QrState =
  | { kind: 'loading' }
  | { kind: 'ready'; url: string }
  | { kind: 'missing' }
  | { kind: 'error' };

/**
 * Hien thi ma QR xac thuc cua mot chung chi, kem nut tai anh va lien ket trang xac thuc.
 * Anh QR do backend tao (GET /api/certificates/{id}/qr).
 */
export const CertificateQrPanel: React.FC<CertificateQrPanelProps> = ({ code }) => {
  const [state, setState] = useState<QrState>({ kind: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | null = null;

    getCertificateQrByCode(code, controller.signal)
      .then((blob) => {
        if (!blob) {
          setState({ kind: 'missing' });
          return;
        }
        objectUrl = URL.createObjectURL(blob);
        setState({ kind: 'ready', url: objectUrl });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ kind: 'error' });
      });

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [code]);

  const verifyLink = `/verify?code=${encodeURIComponent(code)}`;

  return (
    <div className="bg-slate-50 rounded-xl p-5 border border-slate-200">
      <div className="flex items-center gap-2 mb-4">
        <QrCode className="w-4 h-4 text-blue-600" />
        <h3 className="text-sm font-semibold text-slate-900">Mã QR xác thực</h3>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-5">
        <div className="w-36 h-36 shrink-0 rounded-lg bg-white border border-slate-200 flex items-center justify-center overflow-hidden">
          {state.kind === 'ready' ? (
            <img src={state.url} alt={`Mã QR xác thực chứng chỉ ${code}`} className="w-full h-full" />
          ) : (
            <p role="status" className="px-3 text-center text-xs text-slate-500">
              {state.kind === 'loading' && 'Đang tải mã QR…'}
              {state.kind === 'missing' && 'Chứng chỉ chưa có trên hệ thống nên chưa có mã QR.'}
              {state.kind === 'error' && 'Không tải được mã QR.'}
            </p>
          )}
        </div>

        <div className="space-y-3 text-xs text-slate-600">
          <p>
            Người nhận quét mã này (hoặc nhập mã <span className="font-mono font-semibold">{code}</span>) tại
            trang Xác thực chứng chỉ để kiểm tra chữ ký số.
          </p>
          <div className="flex flex-wrap gap-2">
            {state.kind === 'ready' && (
              <a
                href={state.url}
                download={`qr-${code}.png`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Download className="w-3.5 h-3.5" /> Tải mã QR
              </a>
            )}
            <a
              href={verifyLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 font-semibold text-blue-700 hover:bg-blue-100"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Mở trang xác thực
            </a>
          </div>
        </div>
      </div>

      {code && <CertificateVerificationStatsCard code={code} />}
    </div>
  );
};

export default CertificateQrPanel;
