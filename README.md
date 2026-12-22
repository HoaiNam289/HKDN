# EduCertify (HKDN)

Hệ thống xác thực chứng chỉ và học liệu số với JWT, chữ ký RSA-PSS-SHA256, PostgreSQL và Blockchain Ethereum-compatible. Blockchain local dùng Hardhat; backend gọi contract thật qua Web3j, lưu transaction receipt và có fallback `UNAVAILABLE` khi chưa cấu hình.

## Thành phần

- `backend/`: Java 21, Spring Boot 4.2, Spring Security, JPA, Flyway, Web3j, PDFBox, ZXing.
- `frontend/`: React 19, TypeScript, Vite, Tailwind, Axios, Playwright.
- `blockchain/`: Solidity `EduCertifyRegistry`, Hardhat compile/test/deploy.
- `docs/`: runbook, kiến trúc, API matrix và kịch bản demo.

## Luồng chính

- ADMIN/ISSUER tạo và phát hành chứng chỉ. Backend sinh PDF, hash SHA-256, ký RSA, ghi hash `kind=1` lên chain và chỉ chuyển `ISSUED` sau receipt thành công.
- ISSUER upload học liệu theo version. ADMIN duyệt; version được ký và ghi `kind=2` lên chain.
- Public verification kiểm tra hash, chữ ký, hạn dùng/thu hồi và dữ liệu `getRecord` on-chain.
- Retry dùng transaction row hiện có để tránh ghi trùng khi backend đã xác nhận thành công. Khi RPC/contract chưa sẵn sàng, trạng thái được báo rõ, không tạo hash/transaction giả.
- Notification, audit log, quản lý user, reset password SMTP/Mailpit và dashboard đều dùng API/database thật.

## URL mặc định

| Thành phần | URL |
| --- | --- |
| Frontend dev | http://localhost:5173 |
| Backend | http://localhost:8080 |
| Health | http://localhost:8080/api/health |
| Public stats | http://localhost:8080/api/public/stats |
| Hardhat RPC | http://localhost:8545 |

## Chạy nhanh trên Windows

Xem đầy đủ tại [docs/RUNBOOK.md](docs/RUNBOOK.md). Tóm tắt:

```powershell
# Blockchain
cd blockchain
npm ci
npm run compile
npm test
npm run node              # giữ cửa sổ này
# cửa sổ khác: $env:BLOCKCHAIN_RPC_URL='http://127.0.0.1:8545'; npm run deploy:local

# Backend
cd ..\backend
$env:DB_URL='jdbc:postgresql://127.0.0.1:5433/hkdn'
$env:DB_USERNAME='postgres'
$env:DB_PASSWORD='<local-password>'
$env:JWT_SECRET='<random-secret-at-least-32-bytes>'
# đặt RSA key, BLOCKCHAIN_CONTRACT_ADDRESS và BLOCKCHAIN_SIGNER_PRIVATE_KEY
.\mvnw.cmd spring-boot:run

# Frontend
cd ..\frontend
npm ci
npm run dev -- --host 127.0.0.1 --port 5173
```

Flyway tự chạy migration. Không sửa migration đã áp dụng và không reset/xóa database hiện có.

## Kiểm thử

```powershell
cd backend
.\mvnw.cmd test

cd ..\blockchain
npm test

cd ..\frontend
npm run lint
npm run build
npm run test:e2e
```

E2E role cần cung cấp `E2E_ADMIN_EMAIL/PASSWORD`, `E2E_ISSUER_EMAIL/PASSWORD`, `E2E_STUDENT_EMAIL/PASSWORD`; test public không cần tài khoản. Không báo PASS cho test bị skip vì thiếu credential.

## Docker Compose

```powershell
Copy-Item .env.example .env
# điền secret/key/contract address trong .env
docker compose up --build
```

Compose cung cấp PostgreSQL, Hardhat node, Mailpit, backend và frontend. Contract cần deploy trước khi bật `BLOCKCHAIN_ENABLED=true`; private key local chỉ dùng demo, không dùng production.

## Tài liệu

- [docs/RUNBOOK.md](docs/RUNBOOK.md): cài đặt, env, Windows, Mailpit, Compose.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): luồng và phân quyền.
- [docs/API_MATRIX.md](docs/API_MATRIX.md): endpoint và role.
- [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md): kịch bản nghiệm thu 10–15 phút và bằng chứng local.
- [docs/FINALIZATION_CHECKLIST.md](docs/FINALIZATION_CHECKLIST.md): trạng thái hoàn thiện và bằng chứng.

## Bảo mật

Không commit `.env`, JWT secret, DB password, RSA private key, Blockchain signer key, SMTP credential, `node_modules/`, `target/`, `dist/` hoặc runtime storage. Terms/Privacy hiện là bản dự thảo phục vụ đồ án, chưa phải chính sách pháp lý được phê duyệt.
