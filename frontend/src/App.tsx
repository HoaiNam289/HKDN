import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import './App.css'
import { AuthProvider } from './auth/AuthContext'
import { RequireAuth, RequireRole } from './auth/RouteGuards'

// Layouts
import DashboardLayout from './layouts/DashboardLayout'
import UserLayout from './layouts/UserLayout'

// Cac trang duoc tai khi mo (lazy) de file JS ban dau nho hon
// Admin Pages (giữ nguyên)
const LoginPage = lazy(() => import('./pages/LoginPage'))
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const CertificatesPage = lazy(() => import('./pages/CertificatesPage'))
const MaterialsPage = lazy(() => import('./pages/MaterialsPage'))
const MyMaterialsPage = lazy(() => import('./pages/MyMaterialsPage'))
const MaterialDetailPage = lazy(() => import('./pages/MaterialDetailPage'))
const UsersPage = lazy(() => import('./pages/UsersPage'))
const VerifyPage = lazy(() => import('./pages/VerifyPage'))
const VerificationHistoryPage = lazy(() => import('./pages/VerificationHistoryPage'))
const AuditLogPage = lazy(() => import('./pages/AuditLogPage'))
const RegisterPage = lazy(() => import('./pages/RegisterPage'))
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'))
const TermsPage = lazy(() => import('./pages/TermsPage'))
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'))

// User Portal Pages (mới)
const HomePage = lazy(() => import('./pages/user/HomePage'))
const StudentDashboard = lazy(() => import('./pages/user/StudentDashboard'))
const MyCertificates = lazy(() => import('./pages/user/MyCertificates'))
const MaterialLibrary = lazy(() => import('./pages/user/MaterialLibrary'))
const UserProfile = lazy(() => import('./pages/user/UserProfile'))
const IssuerDashboardPage = lazy(() => import('./pages/IssuerDashboardPage'))

function App() {
  return (
    <AuthProvider>
    <BrowserRouter>
      <Suspense fallback={<div className="p-8 text-center text-gray-500">Đang tải...</div>}>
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
      </Suspense>
    </BrowserRouter>
    </AuthProvider>
  )
}

export default App
