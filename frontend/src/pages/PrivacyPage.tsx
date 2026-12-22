import { Link } from 'react-router-dom'
import PageHeader from '../components/common/PageHeader'

export default function PrivacyPage() {
  return <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
    <PageHeader title="Chính sách riêng tư" description="Bản dự thảo phục vụ phiên bản đồ án; chưa thay thế chính sách được phê duyệt của đơn vị vận hành." />
    <article className="mt-6 space-y-6 rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-7 text-slate-700 shadow-xs sm:p-8">
      <section><h2 className="text-lg font-semibold text-slate-900">1. Dữ liệu được xử lý</h2><p className="mt-2">Hệ thống có thể xử lý email, họ tên, thông tin người nhận chứng chỉ, nhật ký thao tác, tệp học liệu và dữ liệu xác thực do người dùng cung cấp trong quá trình sử dụng.</p></section>
      <section><h2 className="text-lg font-semibold text-slate-900">2. Mục đích</h2><p className="mt-2">Dữ liệu được dùng để xác thực tài khoản, phân quyền, phát hành và kiểm tra chứng chỉ, quản lý học liệu, gửi email đặt lại mật khẩu khi SMTP được cấu hình, và phục vụ audit bảo mật.</p></section>
      <section><h2 className="text-lg font-semibold text-slate-900">3. Lưu trữ và bảo mật</h2><p className="mt-2">Mật khẩu được lưu dạng hash. Tệp được lưu trong vùng storage của ứng dụng. Hệ thống sử dụng JWT, phân quyền backend và giới hạn tần suất xác thực công khai. Secret, private key và token không được ghi vào giao diện hay Blockchain.</p></section>
      <section><h2 className="text-lg font-semibold text-slate-900">4. Blockchain</h2><p className="mt-2">Blockchain chỉ nhận hash và metadata kỹ thuật cần thiết để đối chiếu tính toàn vẹn. Không gửi nội dung PDF hoặc thông tin cá nhân trực tiếp lên Blockchain. Dữ liệu on-chain có thể tồn tại lâu dài sau khi được ghi.</p></section>
      <section><h2 className="text-lg font-semibold text-slate-900">5. Bản dự thảo</h2><p className="mt-2">Nội dung này cần được người có thẩm quyền rà soát, bổ sung thời hạn lưu trữ, quyền của chủ thể dữ liệu và kênh liên hệ chính thức trước khi áp dụng.</p></section>
      <Link to="/terms" className="font-semibold text-blue-700 hover:underline">Xem điều khoản sử dụng</Link>
    </article>
  </div>
}
