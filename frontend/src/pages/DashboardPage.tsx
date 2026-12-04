import { useEffect, useState, type FC } from 'react';
import { ArrowRight, BookOpen, Eye, FileText, ShieldCheck, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Certificate } from '../types/types';
import api from '../services/api';
import { listCertificates, toUiCertificate, type ApiCertificate } from '../services/certificates';
import { listMaterials } from '../services/materials';
import { getVerificationHistory } from '../services/verification';
import PageHeader from '../components/common/PageHeader';
import StatusBadge from '../components/common/StatusBadge';
import Modal from '../components/common/Modal';
import StatCard from '../components/dashboard/StatCard';
import CertificateCard from '../components/certificates/CertificateCard';

type UserPage = { totalElements: number };

const formatDate = (dateString?: string) => {
  if (!dateString) return '—';
  const date = new Date(dateString);
  return Number.isNaN(date.getTime())
    ? dateString
    : new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(date);
};

const statusLabel = (status: string) => {
  switch (status.toUpperCase()) {
    case 'ISSUED': return <StatusBadge status="success" dot>Đã cấp</StatusBadge>;
    case 'PENDING_BLOCKCHAIN': return <StatusBadge status="warning" dot>Chờ ghi Blockchain</StatusBadge>;
    case 'REVOKED': return <StatusBadge status="danger" dot>Đã thu hồi</StatusBadge>;
    case 'DRAFT': return <StatusBadge status="default" dot>Bản nháp</StatusBadge>;
    default: return <StatusBadge status="default">{status}</StatusBadge>;
  }
};

export const DashboardPage: FC = () => {
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [stats, setStats] = useState({ certificates: 0, materials: 0, users: 0, verifications: 0, issued: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedCertificate, setSelectedCertificate] = useState<Certificate | null>(null);

  useEffect(() => {
    let active = true;
    void Promise.all([
      listCertificates({ page: 0, size: 5 }),
      listMaterials({ page: 0, size: 1 }),
      api.get<UserPage>('/admin/users', { params: { page: 0, size: 1 } }),
      getVerificationHistory(0, 1),
    ]).then(([certificatePage, materialPage, usersResponse, verificationPage]) => {
      if (!active) return;
      const liveCertificates = certificatePage.content.map((item: ApiCertificate) => toUiCertificate(item));
      setCertificates(liveCertificates);
      setStats({
        certificates: certificatePage.totalElements,
        materials: materialPage.totalElements,
        users: usersResponse.data.totalElements,
        verifications: verificationPage.total,
        issued: liveCertificates.filter((item) => item.workflowStatus === 'ISSUED').length,
      });
      setError('');
    }).catch(() => {
      if (active) setError('Không thể tải số liệu tổng quan từ máy chủ.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Tổng quan hệ thống"
        description="Số liệu trực tiếp từ API quản lý chứng chỉ, học liệu và xác thực"
        action={<Link to="/dashboard/certificates" className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"><span>Quản lý chứng chỉ</span><ArrowRight className="h-4 w-4" /></Link>}
      />

      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Tổng chứng chỉ" value={loading ? '—' : stats.certificates.toLocaleString('vi-VN')} icon={FileText} color="blue" />
        <StatCard title="Tổng học liệu" value={loading ? '—' : stats.materials.toLocaleString('vi-VN')} icon={BookOpen} color="emerald" />
        <StatCard title="Tổng người dùng" value={loading ? '—' : stats.users.toLocaleString('vi-VN')} icon={Users} color="violet" />
        <StatCard title="Lượt xác thực" value={loading ? '—' : stats.verifications.toLocaleString('vi-VN')} icon={ShieldCheck} color="amber" />
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-lg font-semibold text-slate-900">Chứng chỉ gần đây</h2><p className="mt-0.5 text-xs text-slate-500">Dữ liệu thật từ API; đã cấp trong tập hiện tại: {stats.issued}</p></div>
          <Link to="/dashboard/certificates" className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700">Xem toàn bộ <ArrowRight className="h-3.5 w-3.5" /></Link>
        </div>

        {loading ? <p className="py-10 text-sm text-slate-500">Đang tải dữ liệu...</p> : certificates.length === 0 ? <p className="py-10 text-sm text-slate-500">Chưa có chứng chỉ trên hệ thống.</p> : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[650px] border-collapse text-left text-sm">
              <thead><tr className="border-b border-slate-200 bg-slate-50/75 text-xs font-semibold uppercase tracking-wider text-slate-500"><th className="px-4 py-3">Mã chứng chỉ</th><th className="px-4 py-3">Tên chứng chỉ</th><th className="px-4 py-3">Người nhận</th><th className="px-4 py-3">Ngày tạo</th><th className="px-4 py-3">Trạng thái</th><th className="px-4 py-3 text-right">Thao tác</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{certificates.map((certificate) => <tr key={certificate.id} className="group hover:bg-slate-50"><td className="whitespace-nowrap px-4 py-3.5"><span className="rounded-md border border-blue-100 bg-blue-50 px-2.5 py-1 font-mono text-xs font-medium text-blue-700">{certificate.certificateCode}</span></td><td className="px-4 py-3.5 font-medium text-slate-900">{certificate.title}</td><td className="whitespace-nowrap px-4 py-3.5 text-slate-700">{certificate.holderName}</td><td className="whitespace-nowrap px-4 py-3.5 text-slate-600">{formatDate(certificate.issueDate)}</td><td className="whitespace-nowrap px-4 py-3.5">{statusLabel(certificate.workflowStatus ?? certificate.status)}</td><td className="whitespace-nowrap px-4 py-3.5 text-right"><button type="button" onClick={() => setSelectedCertificate(certificate)} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50 hover:text-blue-800"><Eye className="h-3.5 w-3.5" />Xem</button></td></tr>)}</tbody>
            </table>
          </div>
        )}
      </section>

      <Modal isOpen={Boolean(selectedCertificate)} onClose={() => setSelectedCertificate(null)} title="Chi tiết chứng chỉ" size="xl">{selectedCertificate && <CertificateCard certificate={selectedCertificate} />}</Modal>
    </div>
  );
};

export default DashboardPage;
