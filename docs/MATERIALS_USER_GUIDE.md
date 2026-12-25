# Hướng dẫn sử dụng — Phân hệ Quản lý Học liệu số (EduCertify)

Phụ trách: **Mã Nhật Thanh** (Nhánh `thanh`, đã đồng bộ vào `main`).

---

## 1. Phân quyền theo vai trò

| Vai trò | Đường dẫn truy cập | Quyền hạn chính |
| :--- | :--- | :--- |
| **Admin (`ADMIN`)** | `/dashboard/materials` | Quản lý danh mục Môn học & Loại học liệu; xem tất cả học liệu; duyệt (`APPROVED`), từ chối (`REJECTED` kèm lý do), ẩn (`ARCHIVED`), sửa, đăng phiên bản mới và tải PDF. |
| **Giảng viên (`ISSUER`)** | `/issuer/materials` *(hoặc `/my-materials`)* | Tải lên học liệu PDF mới (`PENDING`), xem danh sách học liệu của mình kèm trạng thái duyệt/lý do từ chối, sửa thông tin, đăng phiên bản mới (`v2`, `v3`...), tải về và ẩn bài của chính mình. |
| **Sinh viên (`STUDENT`)** | `/student/materials` *(hoặc `/materials`)* | Tìm kiếm, lọc theo môn học & loại học liệu, chỉ xem học liệu **đã duyệt (`APPROVED`) và đang hiển thị (`ACTIVE`)**, xem chi tiết, kiểm tra toàn vẹn chữ ký số RSA và tải về tệp PDF phiên bản mới nhất. |
| **Công khai (mọi người)** | `/verify` | Tải tệp PDF học liệu lên cổng xác thực công khai (`POST /api/public/verify/material`) để kiểm tra mã băm SHA-256, chữ ký số RSA và trạng thái Blockchain (nếu đã cấu hình). |

---

## 2. Quy trình sử dụng chính

### A. Admin — Quản lý danh mục
1. Đăng nhập tài khoản **Admin** → vào **Quản trị** → **Quản lý học liệu** (`/dashboard/materials`).
2. Chọn tab **Danh mục môn học & loại học liệu**.
3. Chọn **Danh mục Môn học** hoặc **Danh mục Loại học liệu** để:
   - **Thêm mới:** Nhập mã (tự động chuyển in hoa, không trùng), tên và mô tả (tùy chọn).
   - **Tìm kiếm / Phân trang:** Nhập từ khóa mã hoặc tên.
   - **Sửa / Vô hiệu hóa:** Bấm **Sửa** để cập nhật hoặc **Vô hiệu hóa** (xóa mềm, không làm mất dữ liệu học liệu cũ).

### B. Giảng viên (`ISSUER`) — Đăng tải và quản lý học liệu của tôi
1. Đăng nhập tài khoản **Giảng viên** → bấm **Quản lý học liệu** (`/issuer/materials`).
2. Ở tab **Tải lên học liệu**:
   - Nhập Tiêu đề (bắt buộc, tối đa 255 ký tự), Tác giả, chọn Môn học, Loại học liệu, nhập Mô tả.
   - Chọn hoặc kéo-thả tệp **PDF** (`.pdf`, đúng header `%PDF-`, tối đa **10 MB**).
   - Bấm **Tải lên học liệu** → Hệ thống lưu tệp, tính mã băm **SHA-256** và đặt trạng thái **`PENDING` (Chờ duyệt)**.
3. Ở tab **Danh sách đã đăng**:
   - Tìm kiếm, lọc theo trạng thái duyệt (`PENDING` / `APPROVED` / `REJECTED`).
   - Với bài bị **Từ chối**, lý do từ chối sẽ hiển thị ngay trên dòng. Khi bạn **Sửa** thông tin hoặc đăng **Phiên bản mới**, trạng thái sẽ tự động chuyển về **`PENDING`** để Admin duyệt lại.

### C. Admin — Duyệt, Từ chối, Ẩn học liệu
1. Vào `/dashboard/materials` → tab **Duyệt & Danh sách học liệu**.
2. Tìm kiếm/lọc theo từ khóa, Môn học, Loại học liệu, Trạng thái duyệt hoặc Trạng thái hiển thị.
3. Với học liệu đang **`PENDING` (Chờ duyệt)**:
   - Bấm **Duyệt** → Học liệu chuyển sang **`APPROVED`** (xuất hiện trên thư viện Sinh viên). Nếu hệ thống có cấu hình khóa RSA, phiên bản mới nhất sẽ được ký số tự động (và ghi Blockchain nếu bật).
   - Bấm **Từ chối** → Nhập lý do bắt buộc (tối đa 500 ký tự) → Chuyển sang **`REJECTED`**.
4. Bấm **Ẩn** để chuyển học liệu sang **`ARCHIVED`** (ẩn khỏi thư viện sinh viên, không cho sửa/duyệt/đăng phiên bản mới).

### D. Sinh viên & Người dùng — Tra cứu, Tải về & Kiểm tra toàn vẹn
1. Mở `/student/materials` (hoặc `/materials`).
2. Tìm kiếm theo tiêu đề, tác giả, môn học; lọc theo Môn học / Loại học liệu; chuyển đổi chế độ xem **Lưới / Danh sách**.
3. Bấm **Chi tiết** (`/materials/:id`) để xem đầy đủ thông tin, lịch sử phiên bản (`v1`, `v2`...) và bấm **Kiểm tra toàn vẹn** để đối chiếu chữ ký số RSA và mã băm SHA-256 qua API `/api/public/verify/material`.
4. Bấm **Tải tệp PDF** để tải phiên bản mới nhất.

---

## 3. Lưu ý kỹ thuật khi chạy kiểm thử / demo
- **Biến môi trường bắt buộc khi chạy Backend:** `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`.
- **Chữ ký số RSA:** Khi muốn ký số thật lúc Admin duyệt, cấu hình thêm `EDUCERTIFY_PRIVATE_KEY_BASE64` và `EDUCERTIFY_PUBLIC_KEY_BASE64` trong biến môi trường (tuyệt đối không commit khóa bí mật lên Git).
- **Lệnh kiểm thử chuẩn:**
  - Backend: `cd backend; .\mvnw.cmd test`
  - Frontend: `cd frontend; npm run lint; npm run build`
  - Khởi động nhanh local: `scripts/start-local.ps1` (theo `docs/RUNBOOK.md`).
