import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import './App.css'

// Layouts
import DashboardLayout from './layouts/DashboardLayout'
import UserLayout from './layouts/UserLayout'

// Admin Pages (giữ nguyên)
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import CertificatesPage from './pages/CertificatesPage'
import MaterialsPage from './pages/MaterialsPage'
import MyMaterialsPage from './pages/MyMaterialsPage'
import MaterialDetailPage from './pages/MaterialDetailPage'
import UsersPage from './pages/UsersPage'
import VerifyPage from './pages/VerifyPage'
import VerificationHistoryPage from './pages/VerificationHistoryPage'
import AuditLogPage from './pages/AuditLogPage'
import RegisterPage from './pages/RegisterPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import ResetPasswordPage from './pages/ResetPasswordPage'
import TermsPage from './pages/TermsPage'
import PrivacyPage from './pages/PrivacyPage'
import { AuthProvider } from './auth/AuthContext'
import { RequireAuth, RequireRole } from './auth/RouteGuards'

// User Portal Pages (mới)
import HomePage from './pages/user/HomePage'
import StudentDashboard from './pages/user/StudentDashboard'
import MyCertificates from './pages/user/MyCertificates'
import MaterialLibrary from './pages/user/MaterialLibrary'
import UserProfile from './pages/user/UserProfile'
import IssuerDashboardPage from './pages/IssuerDashboardPage'

function App() {
  return (
    <AuthProvider>
    <BrowserRouter>
      <Routes>
        {/* ========== Trang đăng nhập ========== */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* ========== Trang xác thực công khai (giữ nguyên) ========== */}
        <Route path="/verify" element={<VerifyPage />} />

        {/* ========== Trang chủ người dùng (công khai) ========== */}
        <Route element={<UserLayout />}>
          <Route path="/home" element={<HomePage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
        </Route>

        {/* Hồ sơ cá nhân dùng chung cho mọi vai trò; role không nằm trong payload cập nhật. */}
        <Route element={<RequireAuth />}>
          <Route element={<RequireRole roles={['STUDENT', 'ISSUER', 'ADMIN']} />}>
            <Route path="/profile" element={<UserLayout />}>
              <Route index element={<UserProfile />} />
            </Route>
          </Route>
        </Route>

        {/* ========== Thư viện & Chi tiết học liệu (mọi vai trò đã đăng nhập) ========== */}
        <Route element={<RequireAuth />}>
          <Route element={<RequireRole roles={['STUDENT', 'ISSUER', 'ADMIN']} />}>
            <Route path="/materials" element={<UserLayout />}>
              <Route index element={<MaterialLibrary />} />
              <Route path=":id" element={<MaterialDetailPage />} />
            </Route>
          </Route>
        </Route>

        {/* ========== Student Portal (User Layout) ========== */}
        <Route element={<RequireAuth />}>
          <Route element={<RequireRole roles={['STUDENT']} />}>
            <Route path="/student" element={<UserLayout />}>
              <Route path="dashboard" element={<StudentDashboard />} />
              <Route path="certificates" element={<MyCertificates />} />
              <Route path="materials" element={<MaterialLibrary />} />
              <Route path="profile" element={<UserProfile />} />
            </Route>
          </Route>
        </Route>

        {/* ========== Issuer Portal (Học liệu của tôi) ========== */}
        <Route element={<RequireAuth />}>
          <Route element={<RequireRole roles={['ISSUER', 'ADMIN']} />}>
            <Route path="/my-materials" element={<UserLayout />}>
              <Route index element={<MyMaterialsPage />} />
            </Route>
          </Route>
        </Route>

        {/* ========== Admin Dashboard (giữ nguyên) ========== */}
        <Route element={<RequireAuth />}>
          <Route element={<RequireRole roles={['ISSUER']} />}>
            <Route path="/issuer" element={<UserLayout />}>
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<IssuerDashboardPage />} />
              <Route path="certificates" element={<CertificatesPage />} />
              <Route path="materials" element={<MyMaterialsPage />} />
              <Route path="verifications" element={<VerificationHistoryPage />} />
              <Route path="audit-logs" element={<AuditLogPage />} />
            </Route>
          </Route>
        </Route>

        <Route element={<RequireAuth />}>
          <Route element={<RequireRole roles={['ADMIN']} />}>
            <Route path="/dashboard" element={<DashboardLayout />}>
              <Route index element={<DashboardPage />} />
              <Route path="certificates" element={<CertificatesPage />} />
              <Route path="materials" element={<MaterialsPage />} />
              <Route path="users" element={<UsersPage />} />
              <Route path="verifications" element={<VerificationHistoryPage />} />
            </Route>
          </Route>
        </Route>

        {/* ========== Mặc định ========== */}
        <Route path="/" element={<Navigate to="/home" replace />} />
        <Route path="*" element={<Navigate to="/home" replace />} />
      </Routes>
    </BrowserRouter>
    </AuthProvider>
  )
}

export default App
