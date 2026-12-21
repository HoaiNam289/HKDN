import { useEffect, useState, type FC } from 'react';
import { Award, ArrowRight, BookOpen, CheckCircle2, Clock, FileText, Link as LinkIcon, ShieldCheck, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { getMyCertificates, type StudentCertificate } from '../../services/studentCertificates';
import { listMaterials, type ApiMaterial } from '../../services/materials';

const formatDate = (value: string | null) => {
  if (!value) return 'Chưa có ngày cấp';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(date);
};

const statusConfig: Record<string, { label: string; className: string; Icon: typeof CheckCircle2 }> = {
  ISSUED: { label: 'Đã cấp', className: 'bg-emerald-50 text-emerald-700', Icon: CheckCircle2 },
  PENDING_BLOCKCHAIN: { label: 'Chờ ghi Blockchain', className: 'bg-amber-50 text-amber-700', Icon: Clock },
  DRAFT: { label: 'Bản nháp', className: 'bg-slate-100 text-slate-700', Icon: FileText },
  REVOKED: { label: 'Đã thu hồi', className: 'bg-red-50 text-red-700', Icon: XCircle },
  FAILED: { label: 'Phát hành thất bại', className: 'bg-red-50 text-red-700', Icon: XCircle },
};

function CertificateStatus({ status }: { status: string }) {
  const view = statusConfig[status] ?? { label: status, className: 'bg-slate-100 text-slate-700', Icon: FileText };
  const Icon = view.Icon;
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${view.className}`}><Icon className="h-3 w-3" />{view.label}</span>;
}

const StudentDashboard: FC = () => {
  const { user } = useAuth();
  const [certificates, setCertificates] = useState<StudentCertificate[]>([]);
  const [materials, setMaterials] = useState<ApiMaterial[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    void Promise.all([
      getMyCertificates(controller.signal),
      listMaterials({ page: 0, size: 100 }),
    ]).then(([certificateData, materialPage]) => {
      if (!active) return;
      setCertificates(certificateData);
      setMaterials(materialPage.content);
      setError('');
    }).catch(() => {
      if (active && !controller.signal.aborted) setError('Không thể tải dữ liệu tổng quan sinh viên.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; controller.abort(); };
  }, []);

  const issuedCount = certificates.filter((item) => item.status === 'ISSUED').length;
  const pendingCount = certificates.filter((item) => item.status === 'PENDING_BLOCKCHAIN' || item.status === 'DRAFT').length;

  return <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 page-transition">
    {error && <div role="alert" className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
    <div className="mb-8"><h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">Xin chào, {user?.fullName ?? 'Sinh viên'} 👋</h1><p className="mt-1 text-sm text-slate-500">{user?.email ?? 'Tài khoản hiện tại'}</p></div>

    <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"><Award className="mb-3 h-5 w-5 text-blue-600" /><div className="text-2xl font-bold text-slate-900">{loading ? '—' : certificates.length}</div><p className="mt-1 text-xs text-slate-500">Tổng chứng chỉ</p></div>
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"><CheckCircle2 className="mb-3 h-5 w-5 text-emerald-600" /><div className="text-2xl font-bold text-slate-900">{loading ? '—' : issuedCount}</div><p className="mt-1 text-xs text-slate-500">Đã cấp</p></div>
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"><BookOpen className="mb-3 h-5 w-5 text-violet-600" /><div className="text-2xl font-bold text-slate-900">{loading ? '—' : materials.length}</div><p className="mt-1 text-xs text-slate-500">Học liệu có thể truy cập</p></div>
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"><Clock className="mb-3 h-5 w-5 text-amber-600" /><div className="text-2xl font-bold text-slate-900">{loading ? '—' : pendingCount}</div><p className="mt-1 text-xs text-slate-500">Đang chờ xác nhận</p></div>
    </div>

    <div className="grid gap-6 lg:grid-cols-3">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-2"><div className="flex items-center justify-between border-b border-slate-100 px-6 py-4"><h2 className="text-base font-bold text-slate-900">Chứng chỉ gần đây</h2><Link to="/student/certificates" className="flex items-center gap-1 text-xs font-medium text-blue-600">Xem tất cả <ArrowRight className="h-3.5 w-3.5" /></Link></div>{loading ? <p className="px-6 py-10 text-sm text-slate-500">Đang tải dữ liệu...</p> : certificates.length === 0 ? <p className="px-6 py-10 text-sm text-slate-500">Bạn chưa có chứng chỉ nào.</p> : <div className="divide-y divide-slate-100">{certificates.slice(0, 5).map((certificate) => <div key={certificate.id} className="flex items-center justify-between gap-4 px-6 py-4"><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-900">{certificate.title}</p><p className="mt-0.5 text-xs text-slate-500">{certificate.issuerName} · {formatDate(certificate.issuedAt)}</p></div><CertificateStatus status={certificate.status} /></div>)}</div>}</section>

      <div className="space-y-6"><section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"><h2 className="mb-4 text-base font-bold text-slate-900">Thao tác nhanh</h2><div className="space-y-2.5"><Link to="/verify" className="flex items-center gap-3 rounded-xl bg-blue-50 px-4 py-3 text-blue-700"><ShieldCheck className="h-5 w-5" /><span className="flex-1 text-sm font-semibold">Xác thực chứng chỉ</span><ArrowRight className="h-4 w-4" /></Link><Link to="/student/materials" className="flex items-center gap-3 rounded-xl bg-violet-50 px-4 py-3 text-violet-700"><BookOpen className="h-5 w-5" /><span className="flex-1 text-sm font-semibold">Thư viện học liệu</span><ArrowRight className="h-4 w-4" /></Link><Link to="/student/certificates" className="flex items-center gap-3 rounded-xl bg-emerald-50 px-4 py-3 text-emerald-700"><Award className="h-5 w-5" /><span className="flex-1 text-sm font-semibold">Chứng chỉ của tôi</span><ArrowRight className="h-4 w-4" /></Link></div></section><section className="rounded-2xl bg-blue-700 p-6 text-white shadow-md"><div className="mb-4 flex items-center gap-3"><LinkIcon className="h-5 w-5" /><div><h3 className="text-sm font-bold">Trạng thái Blockchain</h3><p className="text-[11px] text-blue-200">Theo dữ liệu chứng chỉ thật</p></div></div><div className="flex items-center justify-between text-sm"><span className="text-blue-200">Đã ghi nhận</span><span className="font-bold">{issuedCount}/{certificates.length}</span></div><div className="mt-2 h-2 w-full rounded-full bg-white/20"><div className="h-2 rounded-full bg-white transition-all" style={{ width: certificates.length ? `${(issuedCount / certificates.length) * 100}%` : '0%' }} /></div><p className="mt-2 text-[11px] text-blue-200">{pendingCount ? `${pendingCount} chứng chỉ đang chờ xác nhận` : 'Không có chứng chỉ chờ xác nhận'}</p></section></div>
    </div>
  </div>;
};

export default StudentDashboard;
