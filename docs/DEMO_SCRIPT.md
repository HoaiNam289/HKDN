# Kịch bản demo 10–15 phút

## Chuẩn bị

Chạy theo [RUNBOOK.md](RUNBOOK.md). Có thể dùng `scripts/seed-demo.ps1` để tạo lặp lại tài khoản demo, một certificate và một material qua API thật trong database demo riêng; không dùng tài khoản cá nhân và không seed tự động vào production.

## Trình tự trình bày

1. **Giới thiệu (1 phút):** mô hình React – Spring Boot – PostgreSQL – RSA – Ethereum-compatible Blockchain.
2. **Admin (1 phút):** mở dashboard, chỉ ra thống kê lấy từ API thật; xem notification và audit log.
3. **Issuer tạo chứng chỉ (2 phút):** tạo `DRAFT`, sửa dữ liệu, mở bản xem trước PDF.
4. **Phát hành (1 phút):** bấm phát hành; chỉ ra `ISSUED`, chữ ký RSA, `blockchainStatus=CONFIRMED`, TxHash, block và thời điểm receipt.
5. **QR/PDF (1 phút):** tải PDF, mở QR tới trang verify công khai.
6. **Verify (1 phút):** verify bằng code/PDF; kết quả phải hiển thị `VALID`, chữ ký hợp lệ và Blockchain `CONFIRMED`.
7. **Thu hồi (1 phút):** Issuer nhập lý do; backend gửi `revokeHash`; verify lại trả `REVOKED`. Có thể dùng `getRecord(hash)` để chứng minh `revoked=true` trên chain.
8. **Upload học liệu (2 phút):** Issuer upload PDF, xem `PENDING`; Admin duyệt; version được RSA ký và ghi `kind=2` lên chain.
9. **Student (1 phút):** Student chỉ thấy học liệu `APPROVED/ACTIVE`, tải version mới nhất và xem trạng thái chữ ký/Blockchain.
10. **Toàn vẹn (1 phút):** dùng một file đã thay đổi để verify; hash khác nên không được `VALID`.
11. **Phân quyền (30 giây):** gọi route Admin bằng Student hoặc đổi ID trên URL; backend trả 403/404 phù hợp.
12. **Kết (30 giây):** nhấn mạnh Blockchain chỉ lưu hash/metadata kỹ thuật, không lưu PDF hay PII.

## Bằng chứng local đã kiểm chứng

Trong lần chạy local ngày 22/12/2026 trên Hardhat chain `31337`, contract `0x5FbDB2315678afecb367f032d93F642f64180aa3`:

- Certificate demo được ghi thật với transaction `0x61516ee7265f62d41b9ebaecc374684dfe51090816b672e156a136132e5c3d6d`, block 2; public verify trả `VALID/CONFIRMED`.
- Sau revoke, truy vấn contract trả `registered=true`, `revoked=true`.
- Material version demo được ghi thật với transaction `0x4d44190fee88aff469b3c8b858cf15eced7f081c3ff9e6c64235ebd2b30c83df`, block 4; public verify trả `VALID/CONFIRMED`.

Deploy lại node sẽ tạo transaction hash/block mới; không coi các giá trị trên là credential.
