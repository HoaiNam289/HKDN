import { Link } from 'react-router-dom'
import PageHeader from '../components/common/PageHeader'

export default function TermsPage() {
  return <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
    <PageHeader title="Điều khoản sử dụng" description="Bản dự thảo phục vụ phiên bản đồ án; cần được đơn vị có thẩm quyền rà soát trước khi áp dụng chính thức." />
    <article className="mt-6 space-y-6 rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-7 text-slate-700 shadow-xs sm:p-8">
      <section><h2 className="text-lg font-semibold text-slate-900">1. Phạm vi</h2><p className="mt-2">EduCertify hỗ trợ phát hành, lưu trữ và xác thực chứng chỉ cùng học liệu số bằng chữ ký số và dữ liệu đối chiếu Blockchain. Người dùng chỉ sử dụng các chức năng trong phạm vi vai trò được cấp.</p></section>
      <section><h2 className="text-lg font-semibold text-slate-900">2. Tài khoản</h2><p className="mt-2">Người dùng chịu trách nhiệm bảo vệ thông tin đăng nhập, cung cấp dữ liệu chính xác và thông báo khi phát hiện truy cập bất thường. Không được chia sẻ token, tải lên tệp vi phạm pháp luật hoặc cố gắng vượt qua phân quyền.</p></section>
      <section><h2 className="text-lg font-semibold text-slate-900">3. Chứng chỉ và học liệu</h2><p className="mt-2">Issuer chịu trách nhiệm về nội dung và quyền phát hành chứng chỉ, học liệu. Admin chịu trách nhiệm kiểm duyệt theo quy trình của hệ thống. Kết quả xác thực phụ thuộc vào dữ liệu lưu trữ, chữ ký số và trạng thái Blockchain tại thời điểm kiểm tra.</p></section>
      <section><h2 className="text-lg font-semibold text-slate-900">4. Dữ liệu Blockchain</h2><p className="mt-2">Hệ thống chỉ ghi hash SHA-256 và metadata kỹ thuật cần thiết lên mạng Blockchain tương thích Ethereum; không ghi trực tiếp PDF, mật khẩu hay thông tin cá nhân lên chuỗi. Dữ liệu đã ghi lên mạng có thể không thể xóa bằng thao tác thông thường.</p></section>
      <section><h2 className="text-lg font-semibold text-slate-900">5. Giới hạn và rà soát</h2><p className="mt-2">Trang này chưa phải văn bản pháp lý, chưa xác lập cam kết về danh tính pháp nhân hoặc kênh liên hệ. Nội dung cần được chủ sở hữu hệ thống phê duyệt trước khi công bố và áp dụng ngoài phạm vi demo.</p></section>
      <div className="flex gap-4"><Link to="/privacy" className="font-semibold text-blue-700 hover:underline">Chính sách riêng tư</Link><Link to="/register" className="font-semibold text-blue-700 hover:underline">Quay lại đăng ký</Link></div>
    </article>
  </div>
}
