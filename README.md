# EduCertify (HKDN)

Hệ thống xác thực chứng chỉ và quản lý học liệu số, kết hợp chữ ký số và khả năng ghi nhận hash chứng chỉ trên Blockchain.

## Trạng thái dự án

MVP đã có đầy đủ luồng chính cho ba nhóm người dùng:

- **Student**: đăng ký/đăng nhập, xem học liệu, quản lý chứng chỉ của mình và xác thực chứng chỉ.
- **Issuer**: quản lý học liệu, phát hành/cập nhật/thu hồi chứng chỉ và theo dõi lịch sử xác thực.
- **Admin**: xem tổng quan hệ thống, quản lý người dùng, chứng chỉ, học liệu và lịch sử xác thực.

Backend đã có migration, phân quyền, JWT, quản lý phiên bản học liệu, sinh PDF/QR cho chứng chỉ, hash SHA-256 và chữ ký số RSA-PSS-SHA256. Blockchain được thiết kế qua gateway; khi chưa cấu hình RPC và contract, hệ thống vẫn chạy bình thường và lưu trạng thái `UNAVAILABLE`.

## Chức năng chính

- Xác thực tài khoản và phân quyền theo `ADMIN`, `ISSUER`, `STUDENT`.
- Quản lý chứng chỉ: tạo, phát hành, xem chi tiết, tải PDF, sinh QR và thu hồi.
- Xác thực công khai bằng mã chứng chỉ hoặc file PDF.
- Quản lý học liệu và phiên bản file, bao gồm upload, download, archive, approve/reject và resubmit.
- Ghi nhận lịch sử xác thực và audit log.
- Ký nội dung bằng khóa RSA cấu hình qua biến môi trường.
- Tùy chọn ghi nhận và kiểm tra hash chứng chỉ trên Blockchain.

## Công nghệ

| Thành phần | Công nghệ |
| --- | --- |
| Backend | Java 21, Spring Boot 4.2, Spring Security, Spring Data JPA, Flyway |
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS 4, Axios, React Router |
| Database | PostgreSQL |
| Kiểm thử | JUnit/H2, ESLint, Playwright |
| Blockchain | Gateway tích hợp qua RPC và contract address |

## Cấu trúc thư mục

```text
.
├── backend/
│   ├── src/main/java/com/hkdn/backend/
│   ├── src/main/resources/db/migration/
│   ├── pom.xml
│   └── mvnw.cmd
└── frontend/
    ├── src/
    ├── e2e/
    ├── package.json
    └── vite.config.ts
```

## Địa chỉ mặc định

| Thành phần | URL |
| --- | --- |
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:8080 |
| Health check | http://localhost:8080/api/health |
| API public verification | `/api/public/verify` |

Frontend đã cấu hình Vite proxy `/api` tới backend ở cổng `8080`.

## Cấu hình backend

Các giá trị nhạy cảm không được commit vào Git. Backend đọc cấu hình từ biến môi trường; các biến thường dùng:

| Biến | Mục đích | Bắt buộc |
| --- | --- | --- |
| `DB_URL` | JDBC URL của PostgreSQL | Có |
| `DB_USERNAME` | Tài khoản database | Có |
| `DB_PASSWORD` | Mật khẩu database | Có |
| `JWT_SECRET` | Khóa ký JWT, tối thiểu 32 bytes | Có |
| `BOOTSTRAP_ADMIN_ENABLED` | Bật tạo Admin trong profile `dev` | Không |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Thông tin Admin bootstrap | Khi bật bootstrap |
| `EDUCERTIFY_PRIVATE_KEY_BASE64` | Private key RSA ở dạng Base64 | Không |
| `EDUCERTIFY_PUBLIC_KEY_BASE64` | Public key RSA ở dạng Base64 | Không |
| `BLOCKCHAIN_ENABLED` | Bật tích hợp Blockchain | Không |
| `BLOCKCHAIN_RPC_URL` | RPC endpoint | Khi bật Blockchain |
| `BLOCKCHAIN_CONTRACT_ADDRESS` | Địa chỉ smart contract | Khi bật Blockchain |

Flyway tự chạy các migration trong `backend/src/main/resources/db/migration` khi backend khởi động. Không cần import schema thủ công.

## Các lệnh tham khảo

```powershell
# Backend
cd backend
.\mvnw.cmd spring-boot:run

# Backend test
.\mvnw.cmd test

# Frontend
cd frontend
npm install
npm run dev

# Frontend kiểm tra chất lượng và build
npm run lint
npm run build

# E2E
npm run test:e2e
```

## API chính

- `/api/auth` — đăng nhập, đăng ký, thông tin tài khoản hiện tại và đổi mật khẩu.
- `/api/certificates` — quản lý, phát hành, thu hồi và tải chứng chỉ.
- `/api/public/verify` — xác thực chứng chỉ không cần đăng nhập.
- `/api/materials` — học liệu, upload file và quản lý phiên bản.
- `/api/subjects` và `/api/material-types` — danh mục phục vụ học liệu.
- `/api/admin/users` — quản lý người dùng dành cho Admin.
- `/api/issuer/verifications` — lịch sử xác thực dành cho Issuer.

## Quy ước làm việc

- Tạo branch riêng cho từng chức năng và mở Pull Request trước khi merge.
- Không commit mật khẩu, file `.env`, private key, JWT secret, `node_modules/`, `target/`, `dist/` hoặc dữ liệu runtime trong `backend/storage/`.
- Migration mới đặt trong `backend/src/main/resources/db/migration` theo thứ tự Flyway.
- Khi thay đổi API, cập nhật đồng thời service/types tương ứng ở frontend.
- Kiểm tra test backend, lint và build frontend trước khi tạo Pull Request.

## Hướng phát triển tiếp theo

- Kết nối gateway với smart contract Blockchain thật và hoàn thiện luồng retry/verification on-chain.
- Hoàn thiện quản lý khóa ký và triển khai production an toàn hơn.
- Bổ sung tài liệu API và kiểm thử tích hợp cho các luồng nghiệp vụ chính.
