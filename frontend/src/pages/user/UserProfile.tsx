import { useEffect, useState, type FC } from 'react';
import { Calendar, Check, Eye, EyeOff, Lock, LogOut, Mail, Save, Shield, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import { useAuth } from '../../auth/AuthContext';

const emailPattern = /^\S+@\S+\.\S+$/;

const UserProfile: FC = () => {
  const navigate = useNavigate();
  const { user, logout, updateProfile, changePassword } = useAuth();
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({ fullName: '', email: '' });
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [showPasswords, setShowPasswords] = useState({ current: false, new: false, confirm: false });
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (!user) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setProfileForm({ fullName: user.fullName, email: user.email });
  }, [user]);

  const initials = (user?.fullName ?? user?.email ?? '?').split(/\s+/).map((part) => part[0]).slice(-2).join('').toUpperCase();
  const roleNames = user?.roles.map((role) => role.name || role.code).join(', ') || 'Chưa phân quyền';

  const saveProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage(null);
    if (!profileForm.fullName.trim()) return setMessage({ type: 'error', text: 'Vui lòng nhập họ và tên.' });
    if (!emailPattern.test(profileForm.email.trim())) return setMessage({ type: 'error', text: 'Vui lòng nhập email hợp lệ.' });
    setSavingProfile(true);
    try {
      await updateProfile(profileForm.fullName.trim(), profileForm.email.trim());
      setEditingProfile(false);
      setMessage({ type: 'success', text: 'Đã cập nhật thông tin cá nhân.' });
    } catch {
      setMessage({ type: 'error', text: 'Không thể cập nhật thông tin. Email có thể đã được sử dụng.' });
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage(null);
    if (!passwordForm.currentPassword || !passwordForm.newPassword || !passwordForm.confirmPassword) {
      setMessage({ type: 'error', text: 'Vui lòng điền đầy đủ thông tin.' });
      return;
    }
    if (passwordForm.newPassword.length < 12) {
      setMessage({ type: 'error', text: 'Mật khẩu mới phải có ít nhất 12 ký tự.' });
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setMessage({ type: 'error', text: 'Mật khẩu mới không khớp.' });
      return;
    }
    setSavingPassword(true);
    try {
      await changePassword(passwordForm.currentPassword, passwordForm.newPassword);
      setMessage({ type: 'success', text: 'Đổi mật khẩu thành công.' });
      setShowPasswordForm(false);
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch {
      setMessage({ type: 'error', text: 'Không thể đổi mật khẩu. Vui lòng kiểm tra mật khẩu hiện tại.' });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleLogout = () => { logout(); navigate('/login'); };

  return <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
    <div className="mb-8"><h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Thông tin tài khoản</h1><p className="mt-1 text-sm text-slate-600">Thông tin được tải từ tài khoản hiện đang đăng nhập</p></div>
    <div className="space-y-6">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="h-32 bg-gradient-to-r from-blue-600 to-indigo-700" />
        <div className="relative -mt-12 px-6 pb-6 sm:px-8"><div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div className="flex items-end gap-4"><div className="flex h-24 w-24 items-center justify-center rounded-2xl border-4 border-white bg-blue-50 text-2xl font-bold text-blue-600 shadow-lg">{initials}</div><div className="pb-1"><h2 className="text-xl font-bold text-slate-900">{user?.fullName || 'Chưa cập nhật họ tên'}</h2><div className="mt-1 flex flex-wrap items-center gap-2"><span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700"><Shield className="h-3 w-3" />{roleNames}</span><span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${user?.enabled && !user.locked ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-red-200 bg-red-50 text-red-700'}`}>{user?.enabled && !user.locked ? 'Hoạt động' : 'Bị khóa'}</span></div></div></div><Button variant="secondary" size="sm" icon={<LogOut className="h-4 w-4" />} onClick={handleLogout}>Đăng xuất</Button></div></div>
      </section>

      {message && <div role={message.type === 'error' ? 'alert' : 'status'} className={`rounded-lg border px-4 py-3 text-sm ${message.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-red-200 bg-red-50 text-red-700'}`}>{message.text}</div>}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-base font-bold text-slate-900">Thông tin cá nhân</h2><p className="mt-1 text-sm text-slate-600">Bạn có thể cập nhật họ tên và email. Vai trò chỉ do quản trị viên quản lý.</p></div><Button variant="secondary" size="sm" icon={editingProfile ? <Check className="h-4 w-4" /> : <User className="h-4 w-4" />} onClick={() => { setMessage(null); setEditingProfile((value) => !value); }}>{editingProfile ? 'Đóng chỉnh sửa' : 'Chỉnh sửa'}</Button></div>
        {editingProfile ? <form onSubmit={saveProfile} className="grid grid-cols-1 gap-4 sm:grid-cols-2"><Input label="Họ và tên" value={profileForm.fullName} onChange={(event) => setProfileForm({ ...profileForm, fullName: event.target.value })} required autoComplete="name" /><Input label="Email" type="email" value={profileForm.email} onChange={(event) => setProfileForm({ ...profileForm, email: event.target.value })} required autoComplete="email" /><div className="flex justify-end sm:col-span-2"><Button type="submit" isLoading={savingProfile} icon={<Save className="h-4 w-4" />}>Lưu thông tin</Button></div></form> : <div className="grid grid-cols-1 gap-5 sm:grid-cols-2"><div className="rounded-xl border border-slate-200/80 bg-slate-50 p-4"><div className="mb-1 flex items-center gap-1.5 text-xs text-slate-600"><User className="h-3.5 w-3.5" />Họ và tên</div><p className="text-sm font-semibold text-slate-900">{user?.fullName || '—'}</p></div><div className="rounded-xl border border-slate-200/80 bg-slate-50 p-4"><div className="mb-1 flex items-center gap-1.5 text-xs text-slate-600"><Mail className="h-3.5 w-3.5" />Email</div><p className="break-all text-sm font-semibold text-slate-900">{user?.email || '—'}</p></div><div className="rounded-xl border border-slate-200/80 bg-slate-50 p-4"><div className="mb-1 flex items-center gap-1.5 text-xs text-slate-600"><Shield className="h-3.5 w-3.5" />Vai trò</div><p className="text-sm font-semibold text-slate-900">{roleNames}</p></div><div className="rounded-xl border border-slate-200/80 bg-slate-50 p-4"><div className="mb-1 flex items-center gap-1.5 text-xs text-slate-600"><Calendar className="h-3.5 w-3.5" />Trạng thái tài khoản</div><p className="text-sm font-semibold text-slate-900">{user?.enabled && !user.locked ? 'Đang hoạt động' : 'Không hoạt động'}</p></div></div>}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-base font-bold text-slate-900">Bảo mật tài khoản</h2><p className="mt-1 text-sm text-slate-600">Đổi mật khẩu bằng API xác thực của hệ thống.</p></div><Button variant="secondary" size="sm" icon={<Lock className="h-4 w-4" />} onClick={() => { setMessage(null); setShowPasswordForm((value) => !value); }}>{showPasswordForm ? 'Đóng' : 'Đổi mật khẩu'}</Button></div>{showPasswordForm && <form onSubmit={savePassword} className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2"><Input label="Mật khẩu hiện tại" type={showPasswords.current ? 'text' : 'password'} value={passwordForm.currentPassword} onChange={(event) => setPasswordForm({ ...passwordForm, currentPassword: event.target.value })} icon={<Lock className="h-4 w-4" />} rightIcon={showPasswords.current ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />} onRightIconClick={() => setShowPasswords({ ...showPasswords, current: !showPasswords.current })} required autoComplete="current-password" /><Input label="Mật khẩu mới" type={showPasswords.new ? 'text' : 'password'} value={passwordForm.newPassword} onChange={(event) => setPasswordForm({ ...passwordForm, newPassword: event.target.value })} icon={<Lock className="h-4 w-4" />} rightIcon={showPasswords.new ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />} onRightIconClick={() => setShowPasswords({ ...showPasswords, new: !showPasswords.new })} required autoComplete="new-password" /><Input label="Xác nhận mật khẩu mới" type={showPasswords.confirm ? 'text' : 'password'} value={passwordForm.confirmPassword} onChange={(event) => setPasswordForm({ ...passwordForm, confirmPassword: event.target.value })} icon={<Lock className="h-4 w-4" />} rightIcon={showPasswords.confirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />} onRightIconClick={() => setShowPasswords({ ...showPasswords, confirm: !showPasswords.confirm })} required autoComplete="new-password" /><div className="flex items-end"><Button type="submit" variant="primary" isLoading={savingPassword}>Lưu mật khẩu</Button></div></form>}</section>
    </div>
  </div>;
};

export default UserProfile;
