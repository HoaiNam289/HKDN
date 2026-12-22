# Kiến trúc hệ thống HKDN

```text
Browser (React/Vite)
        │ HTTPS/JSON + multipart
        ▼
Spring Boot API ── JWT/Spring Security ── role ADMIN/ISSUER/STUDENT
   │        │             │
   │        │             └─ RSA-PSS-SHA256 + SHA-256
   │        ├─ Flyway/JPA ── PostgreSQL
   │        └─ Web3j RPC ── EduCertifyRegistry (Ethereum-compatible)
   │                              └─ hash + kind + version + issuer + revoked
   └─ local storage (PDF, không ghi PDF/PII lên chain)
```

## Luồng phát hành chứng chỉ

1. Issuer tạo chứng chỉ `DRAFT`.
2. Backend sinh PDF từ dữ liệu nghiệp vụ và tính SHA-256.
3. RSA private key ký chuỗi hash; public key được lưu cùng chữ ký để xác minh sau restart.
4. Web3j gửi `registerHash(hash, kind=1, version=0)`, chờ receipt và lưu transaction hash, block, gas, network.
5. Chỉ khi receipt thành công chứng chỉ chuyển `ISSUED`; lỗi/unavailable giữ `PENDING_BLOCKCHAIN` để retry.
6. Admin/Issuer có endpoint retry cho material version đã ký; hash không được ghi lại nếu transaction đã `CONFIRMED`.
7. Trước khi gửi lại, Web3j preflight `getRecord` và đọc event `HashRegistered` để phục hồi transaction hash/block nếu chain đã ghi nhưng backend mất phản hồi; contract vẫn có guard chống đăng ký trùng.

## Luồng học liệu

Mỗi file PDF là một `MaterialVersion` có hash riêng. Khi Admin approve, version mới nhất được ký RSA và gọi `registerHash(kind=2, version=n)`. Public verification đối chiếu cả chữ ký và `getRecord(hash)`; Blockchain mismatch không được báo là hợp lệ.

## Phân quyền

| Vai trò | Quyền chính |
| --- | --- |
| ADMIN | Quản lý user, duyệt/từ chối học liệu, xem audit, quản lý chứng chỉ |
| ISSUER | Tạo/phát hành/thu hồi chứng chỉ của mình; upload và quản lý học liệu của mình |
| STUDENT | Xem chứng chỉ của mình, thư viện học liệu APPROVED/ACTIVE và tải version mới nhất |
| Public | Health, stats, verify code/PDF/material, public signing key |

Các endpoint vẫn kiểm tra quyền ở backend; frontend route guard chỉ là lớp UX.
