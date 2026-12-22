# HKDN – runbook local/demo

Tài liệu này mô tả cách chạy lại hệ thống mà không dùng credential cá nhân trong repository. Môi trường Windows hiện tại đã được kiểm chứng với PostgreSQL 18 tại cổng `5433`, backend `8080`, frontend `5173` và Hardhat `8545`.

## 1. Chuẩn bị

- Java 21, Node.js/npm, Maven Wrapper và PostgreSQL.
- PostgreSQL có database `hkdn` và một user có quyền kết nối. Không reset password hoặc xóa database đang có dữ liệu.
- Copy `.env.example` thành `.env` nếu dùng công cụ đọc dotenv; secret thật chỉ đặt trong process environment.

## 2. Tạo RSA key cho demo

Hệ thống ký hash bằng RSA-PSS-SHA256. Key phải tồn tại ổn định qua các lần restart; không tạo key mới trong application code và không commit key.

PowerShell có thể tạo key Base64 bằng `jshell`:

```powershell
$js = @'
import java.security.*;
import java.util.*;
var g = KeyPairGenerator.getInstance("RSA");
g.initialize(2048);
var p = g.generateKeyPair();
System.out.println(Base64.getEncoder().encodeToString(p.getPrivate().getEncoded()));
System.out.println(Base64.getEncoder().encodeToString(p.getPublic().getEncoded()));
/exit
'@
$keyLines = @($js | jshell -q 2>$null | ForEach-Object {
  if ($_ -match '([A-Za-z0-9+/]{300,}={0,2})') { $matches[1] }
})
$env:EDUCERTIFY_PRIVATE_KEY_BASE64 = $keyLines[0]
$env:EDUCERTIFY_PUBLIC_KEY_BASE64 = $keyLines[1]
```

## 3. Chạy Blockchain local

```powershell
cd blockchain
npm ci
npm run compile
npm test
npm run node
```

Giữ cửa sổ node mở. Ở cửa sổ khác:

```powershell
$env:BLOCKCHAIN_RPC_URL = 'http://127.0.0.1:8545'
$env:BLOCKCHAIN_CHAIN_ID = '31337'
npm run deploy:local
Get-Content deployments/31337.json
```

Lấy `contractAddress` từ output để đặt `BLOCKCHAIN_CONTRACT_ADDRESS`. Private key của account Hardhat chỉ dùng cho local; không đưa vào GitHub hoặc production.

## 4. Chạy backend trực tiếp trên Windows

```powershell
$env:DB_URL = 'jdbc:postgresql://127.0.0.1:5433/hkdn'
$env:DB_USERNAME = 'postgres'
$env:DB_PASSWORD = '<password-local-cua-ban>'
$env:JWT_SECRET = '<random-secret-tu-32-byte>'
$env:BLOCKCHAIN_ENABLED = 'true'
$env:BLOCKCHAIN_RPC_URL = 'http://127.0.0.1:8545'
$env:BLOCKCHAIN_CHAIN_ID = '31337'
$env:BLOCKCHAIN_NETWORK = 'hardhat-local'
$env:BLOCKCHAIN_CONTRACT_ADDRESS = '<contractAddress>'
$env:BLOCKCHAIN_SIGNER_PRIVATE_KEY = '<local-hardhat-account-private-key>'

cd backend
.\mvnw.cmd spring-boot:run
```

Flyway sẽ tự áp dụng migration mới trên database hiện có và database mới. Kiểm tra:

```powershell
Invoke-RestMethod http://127.0.0.1:8080/api/health
Invoke-RestMethod http://127.0.0.1:8080/api/public/stats
```

Nếu Blockchain chưa cấu hình, đặt `BLOCKCHAIN_ENABLED=false`; backend vẫn chạy và trả trạng thái `UNAVAILABLE`, không tạo transaction/hash giả.

## 5. Chạy frontend

```powershell
cd frontend
npm ci
npm run lint
npm run build
npm run dev -- --host 127.0.0.1 --port 5173
```

Vite proxy `/api` tới `http://localhost:8080`. Nếu đổi cổng backend, đổi `frontend/vite.config.ts` hoặc dùng reverse proxy tương ứng.

## 6. Seed demo idempotent

`scripts/seed-demo.ps1` chỉ gọi API thật, không reset/xóa database và có thể chạy lại. Script tạo (nếu chưa có) issuer/student, một chứng chỉ và một học liệu; trạng thái Blockchain chỉ được báo theo response thật.

```powershell
$env:DEMO_ADMIN_EMAIL = '<admin-email-da-ton-tai>'
$env:DEMO_ADMIN_PASSWORD = '<admin-password>'
$env:DEMO_ISSUER_EMAIL = 'issuer-demo@example.local'
$env:DEMO_ISSUER_PASSWORD = '<issuer-password-tu-12-ky-tu>'
$env:DEMO_STUDENT_EMAIL = 'student-demo@example.local'
$env:DEMO_STUDENT_PASSWORD = '<student-password-tu-12-ky-tu>'
.\scripts\seed-demo.ps1
```

Có thể đổi `HKDN_API_URL`, `DEMO_CERTIFICATE_CODE`, `DEMO_CERTIFICATE_TITLE`, `DEMO_MATERIAL_TITLE` và `DEMO_MATERIAL_FILE` qua environment. Script không tự tạo certificate đã thu hồi/hết hạn; các trạng thái đó nên được tạo trong bước demo riêng để không làm hỏng dữ liệu seed chuẩn.

## 7. Mailpit cho reset mật khẩu

```powershell
docker run --rm -p 1025:1025 -p 8025:8025 axllent/mailpit:v1.21
```

Đặt `SMTP_HOST=127.0.0.1`, `SMTP_PORT=1025`, `SMTP_AUTH=false`, `SMTP_STARTTLS=false`, `MAIL_FROM=no-reply@local.invalid`. Xem thư tại `http://127.0.0.1:8025`. Đây là SMTP sandbox local, không phải email Internet.

## 8. Docker Compose

```powershell
Copy-Item .env.example .env
# sửa DB_PASSWORD, JWT_SECRET, RSA key và contract address trong process/.env
docker compose up --build
```

Compose khởi động PostgreSQL, Hardhat, Mailpit, backend và frontend. Contract vẫn cần deploy và cập nhật `BLOCKCHAIN_CONTRACT_ADDRESS` trước khi bật Blockchain trong backend; restart backend sau khi đổi biến.
