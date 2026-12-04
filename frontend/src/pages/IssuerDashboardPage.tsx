import { useEffect, useState, type FC } from 'react';
import { Award, ArrowRight, BookOpen, CheckCircle2, FileCheck2, History, ShieldCheck, UploadCloud } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { listCertificates } from '../services/certificates';
import { listMaterials } from '../services/materials';
import { getVerificationHistory, type VerificationLog } from '../services/verification';

const actions = [
  { title: 'Tạo chứng chỉ', description: 'Nhập thông tin người nhận và khởi tạo chứng chỉ mới.', href: '/issuer/certificates', icon: Award, tone: 'blue' },
  { title: 'Đăng học liệu', description: 'Tải lên tài liệu hoặc tạo phiên bản học liệu mới.', href: '/issuer/materials', icon: UploadCloud, tone: 'emerald' },
  { title: 'Xác thực tài liệu', description: 'Kiểm tra mã chứng chỉ hoặc file PDF được gửi đến.', href: '/verify', icon: ShieldCheck, tone: 'violet' },
];

const formatDate = (value: string | null) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(date);
};

const IssuerDashboardPage: FC = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState({ issued: 0, materials: 0, verifications: 0 });
  const [activities, setActivities] = useState<VerificationLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    void Promise.all([
      listCertificates({ page: 0, size: 100 }),
      listMaterials({ page: 0, size: 100 }),
      getVerificationHistory(0, 5),
    ]).then(([certificatePage, materialPage, verificationPage]) => {
      if (!active) return;
      setStats({
        issued: certificatePage.content.filter((item) => item.status === 'ISSUED').length,
        materials: materialPage.totalElements,
        verifications: verificationPage.total,
      });
      setActivities(verificationPage.items);
      setError('');
    }).catch(() => {
      if (active) setError('Không thể tải số liệu Issuer từ máy chủ.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  return <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
    <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between"><div><div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700"><FileCheck2 className="h-3.5 w-3.5" />Cổng đơn vị phát hành</div><h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">Xin chào, {user?.fullName || 'Đơn vị phát hành'}</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">Quản lý vòng đời chứng chỉ, học liệu và các lượt xác thực trong một không gian làm việc.</p></div><Link to="/issuer/certificates" className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800">Tạo chứng chỉ mới <ArrowRight className="h-4 w-4" /></Link></div>
    {error && <div role="alert" className="mt-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
    <div className="mt-8 grid gap-4 md:grid-cols-3"><div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-start justify-between gap-4"><div><p className="text-sm text-slate-500">Chứng chỉ đã phát hành</p><p className="mt-3 text-3xl font-semibold text-slate-900">{loading ? '—' : stats.issued}</p></div><span className="rounded-lg bg-blue-50 p-2.5 text-blue-700"><Award className="h-5 w-5" /></span></div><p className="mt-3 text-xs text-slate-400">Dữ liệu trực tiếp từ API Issuer</p></div><div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-start justify-between gap-4"><div><p className="text-sm text-slate-500">Học liệu đang quản lý</p><p className="mt-3 text-3xl font-semibold text-slate-900">{loading ? '—' : stats.materials}</p></div><span className="rounded-lg bg-emerald-50 p-2.5 text-emerald-700"><BookOpen className="h-5 w-5" /></span></div><p className="mt-3 text-xs text-slate-400">Theo quyền sở hữu tài khoản</p></div><div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-start justify-between gap-4"><div><p className="text-sm text-slate-500">Lượt xác thực</p><p className="mt-3 text-3xl font-semibold text-slate-900">{loading ? '—' : stats.verifications}</p></div><span className="rounded-lg bg-violet-50 p-2.5 text-violet-700"><CheckCircle2 className="h-5 w-5" /></span></div><p className="mt-3 text-xs text-slate-400">Tổng lịch sử xác thực được phép xem</p></div></div>
    <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_.8fr]"><section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-semibold text-slate-900">Tác vụ nhanh</h2><p className="mt-1 text-sm text-slate-500">Bắt đầu một quy trình phát hành hoặc xác thực.</p></div><span className="hidden rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 sm:inline-flex">Issuer workspace</span></div><div className="mt-5 grid gap-3 sm:grid-cols-3">{actions.map(({ title, description, href, icon: Icon, tone }) => <Link key={title} to={href} className="group rounded-xl border border-slate-200 p-4 transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-sm"><span className={`inline-flex rounded-lg p-2 ${tone === 'blue' ? 'bg-blue-50 text-blue-700' : tone === 'emerald' ? 'bg-emerald-50 text-emerald-700' : 'bg-violet-50 text-violet-700'}`}><Icon className="h-5 w-5" /></span><h3 className="mt-4 text-sm font-semibold text-slate-900">{title}</h3><p className="mt-1.5 min-h-10 text-xs leading-5 text-slate-500">{description}</p><span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-blue-700">Mở chức năng <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" /></span></Link>)}</div></section><section className="rounded-xl border border-slate-200 bg-slate-900 p-5 text-white shadow-sm sm:p-6"><div className="flex items-center gap-2"><History className="h-5 w-5 text-blue-300" /><h2 className="font-semibold">Hoạt động gần đây</h2></div>{loading ? <p className="mt-6 text-sm text-slate-300">Đang tải dữ liệu...</p> : activities.length === 0 ? <div className="mt-6 rounded-lg border border-white/10 bg-white/5 p-4"><p className="text-sm font-medium">Chưa có lượt xác thực</p><p className="mt-1 text-xs leading-5 text-slate-400">Các lượt xác thực thật sẽ hiển thị tại đây.</p></div> : <div className="mt-5 space-y-3">{activities.map((activity) => <div key={activity.id} className="rounded-lg border border-white/10 bg-white/5 p-3"><p className="truncate text-xs font-medium text-white">{activity.certificateCode || 'Không có mã'}</p><p className="mt-1 text-[11px] text-slate-400">{activity.result || '—'} · {formatDate(activity.verifiedAt)}</p></div>)}</div>}</section></div>
  </div>;
};

export default IssuerDashboardPage;
