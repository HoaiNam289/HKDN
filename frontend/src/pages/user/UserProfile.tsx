import { useState, type FC } from 'react';
import { Calendar, Eye, EyeOff, Lock, LogOut, Mail, Shield, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import { useAuth } from '../../auth/AuthContext';

const UserProfile: FC = () => {
  const navigate = useNavigate();
  const { user, logout, changePassword } = useAuth();
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [showPasswords, setShowPasswords] = useState({ current: false, new: false, confirm: false });
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const initials = (user?.fullName ?? user?.email ?? '?').split(/\s+/).map((part) => part[0]).slice(-2).join('').toUpperCase();
  const roleNames = user?.roles.map((role) => role.name || role.code).join(', ') || 'Chưa phân quyền';

  const handleChangePassword = async () => {
    setMessage(null);
    if (!passwordForm.currentPassword || !passwordForm.newPassword || !passwordForm.confirmPassword) {
      setMessage({ type: 'error', text: 'Vui lòng điền đầy đủ thông tin.' });
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setMessage({ type: 'error', text: 'Mật khẩu mới không khớp.' });
      return;
    }
    try {
      await changePassword(passwordForm.currentPassword, passwordForm.newPassword);
      setMessage({ type: 'success', text: 'Đổi mật khẩu thành công.' });
      setShowPasswordForm(false);
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch {
      setMessage({ type: 'error', text: 'Không thể đổi mật khẩu. Vui lòng kiểm tra mật khẩu hiện tại.' });
    }
  };

  const handleLogout = () => { logout(); navigate('/login'); };

  return <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
    <div className="mb-8"><h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Thông tin tài khoản</h1><p className="mt-1 text-sm text-slate-500">Thông tin được tải từ tài khoản hiện đang đăng nhập</p></div>
    <div className="space-y-6">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"><div className="h-32 bg-gradient-to-r from-blue-600 to-indigo-700" /><div className="relative -mt-12 px-6 pb-6 sm:px-8"><div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div className="flex items-end gap-4"><div className="flex h-24 w-24 items-center justify-center rounded-2xl border-4 border-white bg-blue-50 text-2xl font-bold text-blue-600 shadow-lg">{initials}</div><div className="pb-1"><h2 className="text-xl font-bold text-slate-900">{user?.fullName || 'Chưa cập nhật họ tên'}</h2><div className="mt-1 flex flex-wrap items-center gap-2"><span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700"><Shield className="h-3 w-3" />{roleNames}</span><span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${user?.enabled && !user.locked ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-red-200 bg-red-50 text-red-700'}`}>{user?.enabled && !user.locked ? 'Hoạt động' : 'Bị khóa'}</span></div></div></div><Button variant="secondary" size="sm" icon={<LogOut className="h-4 w-4" />} onClick={handleLogout}>Đăng xuất</Button></div></div></section>
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"><h3 className="mb-6 text-base font-bold text-slate-900">Thông tin chi tiết</h3><div className="grid grid-cols-1 gap-5 sm:grid-cols-2"><div className="rounded-xl border border-slate-200/80 bg-slate-50 p-4"><div className="mb-1 flex items-center gap-1.5 text-xs text-slate-500"><User className="h-3.5 w-3.5" />Họ và tên</div><p className="text-sm font-semibold text-slate-900">{user?.fullName || '—'}</p></div><div className="rounded-xl border border-slate-200/80 bg-slate-50 p-4"><div className="mb-1 flex items-center gap-1.5 text-xs text-slate-500"><Mail className="h-3.5 w-3.5" />Email</div><p className="break-all text-sm font-semibold text-slate-900">{user?.email || '—'}</p></div><div className="rounded-xl border border-slate-200/80 bg-slate-50 p-4"><div className="mb-1 flex items-center gap-1.5 text-xs text-slate-500"><Shield className="h-3.5 w-3.5" />Vai trò</div><p className="text-sm font-semibold text-slate-900">{roleNames}</p></div><div className="rounded-xl border border-slate-200/80 bg-slate-50 p-4"><div className="mb-1 flex items-center gap-1.5 text-xs text-slate-500"><Calendar className="h-3.5 w-3.5" />Trạng thái tài khoản</div><p className="text-sm font-semibold text-slate-900">{user?.enabled && !user.locked ? 'Đang hoạt động' : 'Không hoạt động'}</p></div></div><p className="mt-5 text-xs text-slate-500">Thông tin định danh và phân quyền do Quản trị viên quản lý.</p></section>
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h3 className="text-base font-bold text-slate-900">Bảo mật tài khoản</h3><p className="mt-1 text-sm text-slate-500">Đổi mật khẩu bằng API xác thực của hệ thống.</p></div><Button variant="secondary" size="sm" icon={<Lock className="h-4 w-4" />} onClick={() => { setMessage(null); setShowPasswordForm((value) => !value); }}>{showPasswordForm ? 'Đóng' : 'Đổi mật khẩu'}</Button></div>{message && <div role="alert" className={`mt-4 rounded-lg border px-4 py-3 text-sm ${message.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-red-200 bg-red-50 text-red-700'}`}>{message.text}</div>}{showPasswordForm && <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2"><Input label="Mật khẩu hiện tại" type={showPasswords.current ? 'text' : 'password'} value={passwordForm.currentPassword} onChange={(event) => setPasswordForm({ ...passwordForm, currentPassword: event.target.value })} icon={<Lock className="h-4 w-4" />} rightIcon={showPasswords.current ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />} onRightIconClick={() => setShowPasswords({ ...showPasswords, current: !showPasswords.current })} /><Input label="Mật khẩu mới" type={showPasswords.new ? 'text' : 'password'} value={passwordForm.newPassword} onChange={(event) => setPasswordForm({ ...passwordForm, newPassword: event.target.value })} icon={<Lock className="h-4 w-4" />} rightIcon={showPasswords.new ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />} onRightIconClick={() => setShowPasswords({ ...showPasswords, new: !showPasswords.new })} /><Input label="Xác nhận mật khẩu mới" type={showPasswords.confirm ? 'text' : 'password'} value={passwordForm.confirmPassword} onChange={(event) => setPasswordForm({ ...passwordForm, confirmPassword: event.target.value })} icon={<Lock className="h-4 w-4" />} rightIcon={showPasswords.confirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />} onRightIconClick={() => setShowPasswords({ ...showPasswords, confirm: !showPasswords.confirm })} /><div className="flex items-end"><Button variant="primary" onClick={() => void handleChangePassword()}>Lưu mật khẩu</Button></div></div>}</section>
    </div>
  </div>;
};

export default UserProfile;
