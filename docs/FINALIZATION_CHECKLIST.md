# HKDN Finalization Checklist

Cập nhật: 2026-12-22. Chỉ đánh dấu PASS khi có bằng chứng chạy thật; mục chưa kiểm chứng giữ nguyên để không tuyên bố quá mức.

## P0 – Chạy được và nghiệp vụ cốt lõi

- [x] Backend kết nối PostgreSQL local: chạy thật với `jdbc:postgresql://127.0.0.1:5433/hkdn`, PostgreSQL 18.7.
- [x] `/api/health` trả `UP`; `/api/public/stats` trả dữ liệu DB thật.
- [x] Flyway database hiện có và database demo mới đều lên v7; V6/V7 áp dụng thành công.
- [x] Frontend proxy + browser smoke với backend mới: Playwright public smoke PASS khi backend thật giữ mở; `/api/health` trả `UP`.
- [x] JWT, RSA signing key và Blockchain signer lấy từ environment; không hardcode trong source.
- [x] Smart contract compile/test/deploy: Hardhat 2, Solidity 0.8.24, 2 contract tests PASS, deploy chain 31337 PASS.
- [x] Backend có Web3j gateway thật qua RPC và fallback unavailable khi tắt cấu hình.
- [x] Certificate demo ký RSA và ghi transaction thật: tx `0x61516ee7265f62d41b9ebaecc374684dfe51090816b672e156a136132e5c3d6d`, block 2, `CONFIRMED`.
- [x] Retry/recovery Blockchain: reuse transaction `CONFIRMED` trong DB; nếu chain đã mined nhưng DB mất phản hồi, Web3j đọc record + `HashRegistered` event để phục hồi hash/block trước khi gửi lại; `BlockchainServiceTest` có 3 test PASS.
- [ ] Chưa có fault-injection integration test mô phỏng chính xác node mined rồi backend mất phản hồi trong cùng một transaction.
- [x] Có route retry Blockchain cho material version đã ký (`POST /api/materials/versions/{versionId}/retry-blockchain`), ghi audit và notification khi cần xử lý lại.
- [x] Tra cứu/revoke on-chain: contract query sau revoke trả `registered=true`, `revoked=true`.
- [x] Material version demo ký, ghi và verify on-chain: tx `0x4d44190fee88aff469b3c8b858cf15eced7f081c3ff9e6c64235ebd2b30c83df`, block 4.
- [ ] Toàn bộ QR/PDF/expiry/revoke qua browser chưa chạy lại trong phiên cuối; backend/unit flow đã có.
- [x] Upload, approve, versioning, RSA signature và material public verification chạy thật trên database demo.
- [ ] Browser security/IDOR matrix đầy đủ chưa chạy lại; backend role guard và unit tests hiện có.

## P1 – Hoàn thiện trước báo cáo

- [x] Dashboard gọi API/database thật, có loading/error/empty state.
- [x] Notification migration/API/dropdown đã thêm; API demo trả đúng recipient, unread count và 2 notification.
- [x] Audit log API admin và trang đọc phân trang đã thêm; API demo trả 8 bản ghi; login, đăng ký, cập nhật user, reset/đổi mật khẩu và profile đều ghi audit không chứa secret.
- [ ] SMTP/Mailpit reset password chưa chạy end-to-end; service không báo thành công giả khi thiếu SMTP.
- [x] Các file `frontend/src/data/mock*.ts` đã xóa; fixture E2E nằm riêng trong `frontend/e2e/fixtures` và không được import vào runtime.
- [x] `.env.example`, Dockerfile, Compose, nginx và script Windows đã thêm; chưa chạy Docker build trong host này.
- [ ] Có `scripts/seed-demo.ps1` idempotent cho tài khoản demo, một certificate và một material; parser PASS nhưng chưa chạy end-to-end trong turn này vì cần bộ credential demo riêng. Chỉ gọi API thật, không reset/xóa DB; REVOKED/EXPIRED vẫn tạo riêng trong kịch bản demo.
- [x] E2E role suite chạy đủ 5 test với tài khoản test trên database cô lập; `5 passed`. Public smoke cũng PASS.
- [x] README, runbook, architecture, API matrix và demo script đã cập nhật theo code thực tế.

## P2 – Bổ sung

- [x] Terms/Privacy là bản dự thảo minh bạch, có liên kết và không invent pháp nhân/kênh liên hệ.
- [x] Lighthouse mobile trang Home: Accessibility 100, Best Practices 100, SEO 100; đã sửa lỗi tương phản footer/tagline. Chưa audit toàn bộ route.
- [x] Vite chunk warning đã xử lý bằng lazy route (file JS ban đầu 289 kB); `package-lock.json` đã đồng bộ để `npm ci` chạy được; không dùng `npm audit fix --force`.
- [ ] `npm audit` còn cảnh báo từ Hardhat dependency tree, cần đánh giá trước production.

## Bằng chứng kiểm thử

| Hạng mục | Kết quả | Bằng chứng |
| --- | --- | --- |
| Backend compile | PASS | `backend: .\mvnw.cmd -DskipTests compile` |
| Backend package | PASS | `backend: .\mvnw.cmd -DskipTests package`, Spring Boot jar/repackage thành công |
| Backend test | PASS | `mvnw clean test`: `116 tests, Failures: 0, Errors: 0`; compile lại toàn bộ source với JWT test secret process-only |
| Backend live startup | PASS | Sau patch recovery: PostgreSQL `hkdn` v7, `BLOCKCHAIN_ENABLED=false`, `/api/health=UP`, `/api/public/stats` đọc được DB (`certificates=0, verifications=4, materials=1, users=7`) |
| Frontend build | PASS | `npm run build` sau material retry UI và chỉnh tương phản footer/tagline, Vite build thành công; còn chunk warning >500 kB |
| Frontend lint | PASS | `npm run lint` sau material retry UI, AuditLogPage và chỉnh tương phản |
| Contract compile/test | PASS | `npm run compile`, `2 passing` |
| Contract deploy | PASS | chain 31337, contract `0x5FbDB2315678afecb367f032d93F642f64180aa3` |
| Real certificate tx | PASS | Demo DB: tx/block ở P0, public verify `VALID/CONFIRMED` |
| Real material tx | PASS | Demo DB: tx/block ở P0, public verify `VALID/CONFIRMED` |
| Notification/audit API | PASS | Demo DB: unread 2, notification 2, audit rows 8 |
| Browser E2E | PASS | Public `1 passed`; role/phase1 `5 passed`; backend thật `/api/health=UP`, không có console error |
| Playwright/Chrome MCP | PASS | Snapshot Home, network `/api/health` và `/api/public/stats` đều 200; console không có error; Lighthouse mobile Accessibility/Best Practices/SEO đều 100 |
| Docker/Compose | PARTIAL | `docker compose config --quiet` PASS; Docker daemon không chạy nên chưa build image |
| Git status/diff | PASS | `git diff --check` PASS; thay đổi còn uncommitted theo yêu cầu, chưa commit/push |

## Blocker/rủi ro

- Database `hkdn` hiện có credential chạy được ở PostgreSQL 18/cổng 5433 trên máy này; máy khác phải đặt lại `DB_URL/DB_PASSWORD`, không dùng giá trị mặc định.
- Database cô lập `hkdn_demo` và `hkdn_e2e` được tạo để kiểm thử flow thật; không xóa tự động để tránh mất bằng chứng/dữ liệu.
- SMTP thật chưa có credential nên chỉ có thể kiểm chứng unit behavior hoặc Mailpit local.
- Fault-injection integration test cho trường hợp transaction đã mined nhưng backend mất kết nối chưa chạy; backend đã có preflight/recovery theo record + event, còn background reconciler chưa triển khai.
- Docker chưa được chạy thực tế; Compose cần contract address sau bước deploy.
- Không commit/push tự động trong turn này.
