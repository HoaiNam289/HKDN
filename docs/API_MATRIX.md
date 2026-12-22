# API matrix rút gọn

| Nhóm | Endpoint | Quyền | Ghi chú |
| --- | --- | --- | --- |
| Auth | `POST /api/auth/login` | Public | JWT access token |
| Auth | `POST /api/auth/register` | Public | Tạo STUDENT, không tự nâng role |
| Public | `GET /api/health`, `GET /api/public/stats` | Public | Health và thống kê DB |
| Public | `GET /api/public/verify/certificates/{code}` | Public | Hash, chữ ký, expiry/revoke, on-chain |
| Public | `POST /api/public/verify/pdf` | Public | Tính hash PDF thực tế |
| Public | `POST /api/public/verify/material` | Public | Xác minh version học liệu |
| Certificate | `/api/certificates` | ADMIN/ISSUER | CRUD, issue, retry, revoke, PDF/QR |
| Material | `/api/materials` | Theo role | Upload, version, download, approve/reject/resubmit; `POST /versions/{versionId}/retry-blockchain` cho ADMIN/ISSUER |
| Notification | `/api/notifications` | Authenticated | List, unread-count, read, read-all; lọc theo recipient |
| Admin | `/api/admin/users` | ADMIN | Search, role, lock, reset password |
| Admin | `/api/admin/audit-logs` | ADMIN | Read-only audit log phân trang |
| Issuer | `/api/issuer/verifications` | ADMIN/ISSUER | Lịch sử xác thực |
