import { Link } from 'react-router-dom'
import PageHeader from '../components/common/PageHeader'

export default function TermsPage() {
  return <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
    <PageHeader title="Điều khoản sử dụng" description="Bản dự thảo — nội dung pháp lý cần được đơn vị phụ trách phê duyệt trước khi áp dụng chính thức." />
    <article className="mt-6 space-y-6 rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-7 text-slate-700 shadow-xs sm:p-8">
      <section><h2 className="text-lg font-semibold text-slate-900">1. Phạm vi sử dụng</h2><p className="mt-2">EduCertify hỗ trợ phát hành, lưu trữ và xác thực chứng chỉ cùng học liệu số. Người dùng chỉ được sử dụng hệ thống cho mục đích hợp pháp và theo quyền được cấp.</p></section>
      <section><h2 className="text-lg font-semibold text-slate-900">2. Tài khoản và bảo mật</h2><p className="mt-2">Người dùng chịu trách nhiệm giữ bí mật thông tin đăng nhập, cung cấp thông tin chính xác và thông báo ngay khi phát hiện truy cập trái phép.</p></section>
      <section><h2 className="text-lg font-semibold text-slate-900">3. Dữ liệu và xác thực</h2><p className="mt-2">Kết quả xác thực dựa trên dữ liệu, chữ ký số và cấu hình Blockchain hiện có của hệ thống. Người dùng không được sửa, giả mạo hoặc phát tán dữ liệu trái phép.</p></section>
      <section><h2 className="text-lg font-semibold text-slate-900">4. Bản dự thảo</h2><p className="mt-2">Trang này chỉ là nội dung dự thảo cho mục đích phát triển và nghiệm thu. Cần được bộ phận pháp chế hoặc chủ sở hữu dịch vụ rà soát, bổ sung chính sách riêng tư và phê duyệt trước khi công bố.</p></section>
      <Link to="/register" className="inline-flex font-semibold text-blue-700 hover:underline">Quay lại đăng ký tài khoản</Link>
    </article>
  </div>
}
