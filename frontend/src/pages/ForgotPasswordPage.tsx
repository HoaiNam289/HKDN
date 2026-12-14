import { useState } from 'react'
import { ArrowLeft, ArrowRight, Lock, Mail } from 'lucide-react'
import { Link } from 'react-router-dom'
import api from '../services/api'
import BrandLogo from '../components/common/BrandLogo'
import Button from '../components/common/Button'
import Input from '../components/common/Input'

const getError = (error: unknown, fallback: string) => {
  const response = (error as { response?: { status?: number; data?: { error?: string } } })?.response
  if (response?.status === 503) return 'Máy chủ chưa cấu hình dịch vụ gửi email. Hãy liên hệ quản trị viên.'
  return response?.data?.error || fallback
}

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setSuccess('')
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Vui lòng nhập email hợp lệ.')
      return
    }
    setLoading(true)
    try {
      await api.post('/auth/password-reset/request', { email: email.trim() })
      setSuccess('Nếu email tồn tại trong hệ thống, liên kết đặt lại mật khẩu sẽ được gửi đến email đó.')
    } catch (requestError) {
      setError(getError(requestError, 'Không thể gửi yêu cầu lúc này. Vui lòng thử lại sau.'))
    } finally {
      setLoading(false)
    }
  }

  return <div className="auth-page min-h-screen bg-[#f6f7f4] text-[#172033] font-sans flex items-center justify-center px-6 py-10">
    <main className="w-full max-w-[460px] rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
      <Link to="/login" className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-blue-700">
        <ArrowLeft className="h-4 w-4" /> Quay lại đăng nhập
      </Link>
      <div className="mb-8"><BrandLogo /><div className="mt-8 flex items-center gap-2 text-blue-700"><Lock className="h-5 w-5" /><span className="text-sm font-semibold">Khôi phục quyền truy cập</span></div><h1 className="mt-4 text-3xl font-medium tracking-tight">Quên mật khẩu?</h1><p className="mt-2 text-sm leading-6 text-slate-600">Nhập email tài khoản. Hệ thống sẽ gửi một liên kết đặt lại chỉ dùng được một lần.</p></div>
      {error && <div role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {success && <div role="status" className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{success}</div>}
      <form onSubmit={submit} className="space-y-5" noValidate>
        <Input label="Email" type="email" placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} icon={<Mail className="h-5 w-5" />} required autoComplete="email" />
        <Button type="submit" size="lg" isLoading={loading} icon={<ArrowRight className="h-4 w-4" />} className="w-full justify-center">Gửi liên kết đặt lại</Button>
      </form>
      <p className="mt-7 text-center text-sm text-slate-600">Chưa có tài khoản? <Link to="/register" className="font-semibold text-blue-700 hover:underline">Đăng ký ngay</Link></p>
    </main>
  </div>
}
