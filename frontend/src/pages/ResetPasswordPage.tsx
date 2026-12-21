import { useState } from 'react'
import { ArrowLeft, ArrowRight, Eye, EyeOff, Lock } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import api from '../services/api'
import BrandLogo from '../components/common/BrandLogo'
import Button from '../components/common/Button'
import Input from '../components/common/Input'

export default function ResetPasswordPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const token = params.get('token')?.trim() || ''
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(token ? '' : 'Liên kết đặt lại mật khẩu không hợp lệ.')
  const [success, setSuccess] = useState('')

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    if (!token) return setError('Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.')
    if (password.length < 12) return setError('Mật khẩu mới phải có ít nhất 12 ký tự.')
    if (password !== confirmPassword) return setError('Mật khẩu xác nhận không trùng khớp.')
    setLoading(true)
    try {
      await api.post('/auth/password-reset/confirm', { token, newPassword: password })
      setSuccess('Đặt lại mật khẩu thành công. Bạn sẽ được chuyển đến trang đăng nhập.')
      window.setTimeout(() => navigate('/login', { replace: true }), 1000)
    } catch {
      setError('Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.')
    } finally {
      setLoading(false)
    }
  }

  return <div className="auth-page min-h-screen bg-[#f6f7f4] text-[#172033] font-sans flex items-center justify-center px-6 py-10">
    <main className="w-full max-w-[460px] rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
      <Link to="/login" className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-blue-700"><ArrowLeft className="h-4 w-4" /> Quay lại đăng nhập</Link>
      <div className="mb-8"><BrandLogo /><div className="mt-8 flex items-center gap-2 text-blue-700"><Lock className="h-5 w-5" /><span className="text-sm font-semibold">Bảo mật tài khoản</span></div><h1 className="mt-4 text-3xl font-medium tracking-tight">Đặt lại mật khẩu</h1><p className="mt-2 text-sm leading-6 text-slate-600">Mật khẩu mới phải có ít nhất 12 ký tự.</p></div>
      {error && <div role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {success && <div role="status" className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{success}</div>}
      <form onSubmit={submit} className="space-y-5" noValidate>
        <Input label="Mật khẩu mới" type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} icon={<Lock className="h-5 w-5" />} rightIcon={showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />} onRightIconClick={() => setShowPassword((value) => !value)} required autoComplete="new-password" />
        <Input label="Xác nhận mật khẩu mới" type={showConfirm ? 'text' : 'password'} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} icon={<Lock className="h-5 w-5" />} rightIcon={showConfirm ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />} onRightIconClick={() => setShowConfirm((value) => !value)} required autoComplete="new-password" />
        <Button type="submit" size="lg" isLoading={loading} disabled={!token || Boolean(success)} icon={<ArrowRight className="h-4 w-4" />} className="w-full justify-center">Lưu mật khẩu mới</Button>
      </form>
    </main>
  </div>
}
