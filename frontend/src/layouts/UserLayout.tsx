import React, { useEffect, useState } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import BrandLogo from '../components/common/BrandLogo';
import PortalHeader from '../components/common/PortalHeader';
import { getPortalMenu } from '../navigation';
import api from '../services/api';

type SystemStatus = 'loading' | 'online' | 'offline' | 'unknown';

const UserLayout: React.FC = () => {
  const { hasRole } = useAuth();
  const { main } = getPortalMenu(hasRole);
  const [systemStatus, setSystemStatus] = useState<SystemStatus>('loading');

  useEffect(() => {
    let active = true;
    const checkHealth = async () => {
      try {
        const response = await api.get<{ status?: string }>('/health', { timeout: 5000 });
        if (active) setSystemStatus(response.data.status === 'UP' ? 'online' : 'unknown');
      } catch {
        if (active) setSystemStatus('offline');
      }
    };
    void checkHealth();
    const interval = window.setInterval(() => { void checkHealth(); }, 30000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  const statusLabel = systemStatus === 'online'
    ? 'Hệ thống hoạt động'
    : systemStatus === 'offline'
      ? 'Backend không phản hồi'
      : systemStatus === 'unknown'
        ? 'Trạng thái không xác định'
        : 'Đang kiểm tra hệ thống';
  const statusColor = systemStatus === 'online'
    ? 'bg-emerald-400'
    : systemStatus === 'offline'
      ? 'bg-red-500'
      : 'bg-amber-400';

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col font-sans antialiased">
      <PortalHeader />

      {/* ===== MAIN CONTENT ===== */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* ===== FOOTER ===== */}
      <footer className="bg-white border-t border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {/* Brand */}
            <div className="sm:col-span-2 lg:col-span-1">
              <BrandLogo showTagline />
              <p className="mt-3 text-xs text-slate-600 leading-5 max-w-xs">
                Nền tảng xác thực chứng chỉ và học liệu số ứng dụng công nghệ chữ ký số và Blockchain.
              </p>
            </div>

            {/* Quick Links */}
            <div>
              <h2 className="text-xs font-semibold text-slate-900 uppercase tracking-wider mb-3">Liên kết nhanh</h2>
              <ul className="space-y-2">
                {main.map((item) => (
                  <li key={item.href}>
                    <Link to={item.href} className="text-xs text-slate-600 hover:text-blue-600 transition-colors">
                      {item.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Technology */}
            <div>
              <h2 className="text-xs font-semibold text-slate-900 uppercase tracking-wider mb-3">Công nghệ</h2>
              <ul className="space-y-2">
                <li><span className="text-xs text-slate-600">Chữ ký số PKI</span></li>
                <li><span className="text-xs text-slate-600">Blockchain Ethereum</span></li>
                <li><span className="text-xs text-slate-600">Smart Contract</span></li>
                <li><span className="text-xs text-slate-600">Mã hóa SHA-256</span></li>
              </ul>
            </div>

            {/* Contact */}
            <div>
              <h2 className="text-xs font-semibold text-slate-900 uppercase tracking-wider mb-3">Liên hệ</h2>
              <ul className="space-y-2">
                <li><span className="text-xs text-slate-600">Kênh liên hệ chính thức sẽ được công bố sau khi đơn vị vận hành phê duyệt.</span></li>
              </ul>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-xs text-slate-600">
              © {new Date().getFullYear()} EduCertify — Hệ thống Xác thực Chứng chỉ và Học liệu số
            </p>
            <div className="flex items-center gap-3">
              <Link to="/terms" className="text-xs text-slate-600 hover:text-blue-600">Điều khoản</Link>
              <Link to="/privacy" className="text-xs text-slate-600 hover:text-blue-600">Riêng tư</Link>
              <span className={`h-2 w-2 rounded-full ${statusColor}`} />
              <span className="text-xs text-slate-600" aria-live="polite">{statusLabel}</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default UserLayout;
