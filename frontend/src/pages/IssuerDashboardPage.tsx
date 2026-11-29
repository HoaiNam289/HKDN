import { Award, ArrowRight, BookOpen, CheckCircle2, FileCheck2, History, ShieldCheck, UploadCloud } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

const actions = [
  { title: 'Tạo chứng chỉ', description: 'Nhập thông tin người nhận và khởi tạo chứng chỉ mới.', href: '/issuer/certificates', icon: Award, tone: 'blue' },
  { title: 'Đăng học liệu', description: 'Tải lên tài liệu hoặc tạo phiên bản học liệu mới.', href: '/issuer/materials', icon: UploadCloud, tone: 'emerald' },
  { title: 'Xác thực tài liệu', description: 'Kiểm tra mã chứng chỉ hoặc file PDF được gửi đến.', href: '/verify', icon: ShieldCheck, tone: 'violet' },
]

const stats = [
  { label: 'Chứng chỉ đã phát hành', value: '—', note: 'Đang đồng bộ dữ liệu', icon: Award },
  { label: 'Học liệu đang quản lý', value: '—', note: 'Đang đồng bộ dữ liệu', icon: BookOpen },
  { label: 'Lượt xác thực gần đây', value: '—', note: 'Chưa có thống kê API', icon: CheckCircle2 },
]

export default function IssuerDashboardPage() {
  const { user } = useAuth()

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            <FileCheck2 className="w-3.5 h-3.5" /> Cổng đơn vị phát hành
          </div>
          <h1 className="mt-4 text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900">
            Xin chào, {user?.fullName || 'Đơn vị phát hành'}
          </h1>
          <p className="mt-2 max-w-2xl text-sm sm:text-base leading-6 text-slate-500">
            Quản lý vòng đời chứng chỉ, học liệu và các lượt xác thực trong một không gian làm việc.
          </p>
        </div>
        <Link to="/issuer/certificates" className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800">
          Tạo chứng chỉ mới <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {stats.map(({ label, value, note, icon: Icon }) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div><p className="text-sm text-slate-500">{label}</p><p className="mt-3 text-3xl font-semibold text-slate-900">{value}</p></div>
              <span className="rounded-lg bg-slate-100 p-2.5 text-slate-600"><Icon className="w-5 h-5" /></span>
            </div>
            <p className="mt-3 text-xs text-slate-400">{note}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_.8fr]">
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div><h2 className="text-lg font-semibold text-slate-900">Tác vụ nhanh</h2><p className="mt-1 text-sm text-slate-500">Bắt đầu một quy trình phát hành hoặc xác thực.</p></div>
            <span className="hidden sm:inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">Issuer workspace</span>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {actions.map(({ title, description, href, icon: Icon, tone }) => (
              <Link key={title} to={href} className="group rounded-xl border border-slate-200 p-4 transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-sm">
                <span className={`inline-flex rounded-lg p-2 ${tone === 'blue' ? 'bg-blue-50 text-blue-700' : tone === 'emerald' ? 'bg-emerald-50 text-emerald-700' : 'bg-violet-50 text-violet-700'}`}><Icon className="w-5 h-5" /></span>
                <h3 className="mt-4 text-sm font-semibold text-slate-900">{title}</h3>
                <p className="mt-1.5 min-h-10 text-xs leading-5 text-slate-500">{description}</p>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-blue-700">Mở chức năng <ArrowRight className="w-3.5 h-3.5 transition group-hover:translate-x-0.5" /></span>
              </Link>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-slate-900 p-5 sm:p-6 text-white shadow-sm">
          <div className="flex items-center gap-2"><History className="w-5 h-5 text-blue-300" /><h2 className="font-semibold">Hoạt động gần đây</h2></div>
          <div className="mt-6 rounded-lg border border-white/10 bg-white/5 p-4">
            <p className="text-sm font-medium">Chưa có dữ liệu hoạt động</p>
            <p className="mt-1 text-xs leading-5 text-slate-400">Lịch sử phát hành và xác thực sẽ hiển thị tại đây khi kết nối API nghiệp vụ.</p>
          </div>
          <div className="mt-6 flex items-start gap-3 text-xs leading-5 text-slate-400"><CheckCircle2 className="mt-0.5 w-4 h-4 shrink-0 text-emerald-400" />Tài khoản của bạn đã được cấp quyền Issuer.</div>
        </section>
      </div>
    </div>
  )
}
