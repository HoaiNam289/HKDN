# Kịch bản thuyết trình demo EduCertify

**Thời lượng đề xuất:** 12–15 phút
**Mục tiêu:** trình diễn trọn vẹn vòng đời chứng chỉ, xác thực công khai, học liệu số và phân quyền người dùng.

## 1. Chuẩn bị trước khi thuyết trình

### Môi trường

- Frontend: `http://localhost:5173`
- Backend health: `http://localhost:8080/api/health`
- Public verify: `http://localhost:5173/verify`
- Blockchain local: Hardhat network `31337`
- Chạy hệ thống theo [RUNBOOK.md](RUNBOOK.md).
- Có thể dùng `scripts/seed-demo.ps1` để tạo dữ liệu demo qua API thật trong database demo riêng.

### Tài khoản và dữ liệu

Chuẩn bị sẵn ba tài khoản, không dùng tài khoản cá nhân:

| Tài khoản | Vai trò | Mục đích |
| --- | --- | --- |
| `admin-demo` | ADMIN | xem tổng quan và duyệt học liệu |
| `issuer-demo` | ISSUER | tạo, phát hành và thu hồi chứng chỉ; đăng học liệu |
| `student-demo` | STUDENT | xem chứng chỉ và thư viện học liệu |

Chuẩn bị thêm:

- Một file PDF gốc để upload học liệu.
- Một bản sao đã thay đổi nội dung hoặc thêm một ký tự để minh họa kiểm tra toàn vẹn.
- Một mã chứng chỉ demo hoặc tạo mới trong lúc trình diễn.
- Mở sẵn bốn tab: trang chủ, tài khoản Issuer, tài khoản Admin và trang xác thực công khai.

> Lưu ý: giao dịch Blockchain có thể mất vài giây. Khi phát hành hoặc duyệt học liệu, chờ trạng thái cập nhật xong rồi mới chuyển bước tiếp theo.

## 2. Mạch nói tổng quát

> “EduCertify giải quyết hai bài toán: cấp chứng chỉ có thể kiểm chứng và phân phối học liệu số có kiểm soát. Hệ thống kết hợp React/Vite ở giao diện, Spring Boot ở backend, PostgreSQL để lưu nghiệp vụ, chữ ký RSA để xác thực dữ liệu và Blockchain Ethereum-compatible để lưu dấu vết hash. PDF và thông tin cá nhân vẫn nằm ở hệ thống ứng dụng; Blockchain chỉ lưu hash cùng metadata kỹ thuật.”

## 3. Kịch bản theo từng bước

### Bước 1 — Mở đầu và giới thiệu sản phẩm (1 phút)

**Thao tác:** mở `http://localhost:5173/home`.

**Lời nói:**

> “Đây là trang chủ EduCertify. Người dùng có thể xem thông tin hệ thống và đi thẳng tới chức năng xác thực mà không cần đăng nhập. Điểm quan trọng là bên thứ ba có thể kiểm tra chứng chỉ bằng mã hoặc file PDF, không phụ thuộc vào tài khoản nội bộ.”

**Điểm cần chỉ:**

- Nút **Xác thực chứng chỉ**.
- Thẻ trạng thái hệ thống ở cuối trang.
- Các công nghệ: chữ ký số PKI, SHA-256, Blockchain và Smart Contract.

**Câu chuyển:**

> “Trước tiên, tôi sẽ cho thấy người quản trị nhìn thấy toàn bộ hệ thống như thế nào.”

### Bước 2 — Đăng nhập Admin và xem số liệu thật (1 phút)

**Thao tác:** đăng nhập tài khoản `admin-demo`, mở `/dashboard`.

**Lời nói:**

> “Sau khi đăng nhập, Admin được đưa tới trang Tổng quan. Các con số ở đây được lấy từ API và database, gồm tổng chứng chỉ, học liệu, người dùng và lượt xác thực. Đây không phải số liệu tĩnh trên giao diện.”

**Thao tác tiếp:** mở chuông thông báo ở góc phải.

**Lời nói:**

> “Chuông thông báo hiển thị các sự kiện liên quan đến tài khoản và quy trình xử lý. Người dùng có thể đánh dấu từng thông báo hoặc đọc tất cả.”

**Điểm cần chỉ:** các thẻ thống kê, danh sách “Chứng chỉ gần đây”, trạng thái **Đã cấp** hoặc **Chờ ghi Blockchain** nếu có.

### Bước 3 — Issuer tạo chứng chỉ bản nháp (2 phút)

**Thao tác:** đăng xuất, đăng nhập `issuer-demo`, mở `/issuer/certificates`, bấm **Tạo chứng chỉ**.

**Nhập dữ liệu mẫu:**

- Tên chứng chỉ: `Chứng chỉ Lập trình Web nâng cao`
- Người nhận: `Nguyễn Văn An`
- Email: `nguyen.van.an@example.local`
- Mô tả: `Hoàn thành khóa học và đạt yêu cầu đánh giá cuối khóa.`

**Lời nói:**

> “Issuer nhập thông tin người nhận và nội dung chứng chỉ. Ở bước tạo mới, hệ thống chỉ lưu bản nháp. Điều này giúp Issuer có thể kiểm tra lại dữ liệu trước khi phát hành chính thức.”

**Thao tác:** bấm **Tạo chứng chỉ**, chọn bản ghi vừa tạo và bấm **Xem chi tiết**.

**Lời nói:**

> “Chứng chỉ hiện ở trạng thái bản nháp. Tôi kiểm tra lại người nhận, ngày tạo và nội dung trước khi phát hành. Việc tách hai bước Draft và Issue giúp tránh phát hành nhầm dữ liệu.”

### Bước 4 — Phát hành và ghi nhận Blockchain (1–2 phút)

**Thao tác:** quay về danh sách chứng chỉ, tại bản ghi `DRAFT` bấm **Phát hành**. Chờ thông báo thành công, sau đó mở lại **Xem chi tiết**.

**Lời nói:**

> “Khi bấm Phát hành, backend sinh nội dung PDF, tính SHA-256, ký hash bằng RSA-PSS-SHA256 và gửi hash lên Smart Contract. Chứng chỉ chỉ được chuyển sang Đã cấp sau khi giao dịch Blockchain có receipt thành công.”

**Chỉ vào các trường trên chi tiết:**

- Trạng thái chứng chỉ: **Đã cấp / ISSUED**.
- Chữ ký số: đã ký.
- Trạng thái Blockchain: **CONFIRMED**.
- **TxHash**, block và thời điểm xác nhận nếu giao diện hiển thị.

**Lời nói:**

> “TxHash là bằng chứng giao dịch đã được gửi lên chain. Backend vẫn lưu bản ghi nghiệp vụ trong PostgreSQL để phục vụ giao diện, tìm kiếm và phân quyền; Blockchain đóng vai trò lưu dấu vết độc lập.”

### Bước 5 — Tải PDF và kiểm tra QR (1 phút)

**Thao tác:** trong chi tiết chứng chỉ, tải PDF hoặc QR. Mở liên kết QR ở tab mới.

**Lời nói:**

> “PDF chứa mã chứng chỉ và liên kết xác thực. Người nhận có thể gửi file hoặc quét QR cho đơn vị tuyển dụng kiểm tra. Liên kết này đưa tới trang verify công khai, không yêu cầu đăng nhập.”

### Bước 6 — Xác thực chứng chỉ hợp lệ (1 phút)

**Thao tác:** tại `/verify`, chọn tab xác thực bằng mã, nhập mã chứng chỉ rồi bấm **Xác thực**. Có thể lặp lại bằng tab xác thực PDF và chọn file vừa tải.

**Lời nói:**

> “Trang xác thực đối chiếu mã hoặc hash của file với dữ liệu hệ thống, kiểm tra chữ ký RSA và truy vấn bản ghi trên Blockchain. Kết quả hợp lệ phải đồng thời cho thấy chứng chỉ hợp lệ, chữ ký hợp lệ và Blockchain ở trạng thái CONFIRMED.”

**Điểm cần chỉ:**

- Kết quả **VALID**.
- Thông tin người nhận, đơn vị cấp và ngày cấp.
- Kết quả chữ ký số.
- Trạng thái Blockchain **CONFIRMED**, TxHash và block.

### Bước 7 — Thu hồi và xác thực lại (1 phút)

**Thao tác:** quay lại `/issuer/certificates`, tại chứng chỉ `ISSUED` bấm **Thu hồi**, xác nhận bằng nút **Thu hồi**. Sau đó quay lại `/verify`, nhập lại mã.

**Lời nói trước khi bấm:**

> “Nếu phát hiện chứng chỉ cấp sai hoặc cần vô hiệu hóa, Issuer có thể thu hồi chứng chỉ. Đây là thao tác nghiệp vụ có ảnh hưởng trực tiếp đến kết quả xác thực nên hệ thống yêu cầu xác nhận.”

**Lời nói sau khi bấm:**

> “Sau khi thu hồi, trạng thái chuyển thành REVOKED. Tôi xác thực lại cùng mã để chứng minh kết quả không còn là VALID. Trên Blockchain, bản ghi tương ứng cũng được đánh dấu revoked, nên trạng thái không chỉ phụ thuộc vào giao diện.”

> Nếu cần giữ chứng chỉ hợp lệ cho các bước sau, hãy thực hiện bước này bằng một bản ghi demo riêng hoặc tạo lại chứng chỉ sau khi trình diễn.

### Bước 8 — Issuer đăng học liệu (1–2 phút)

**Thao tác:** mở `/issuer/materials`, chọn tab **Đăng tải học liệu**. Nhập tiêu đề, tác giả, chọn PDF gốc rồi bấm **Tải lên học liệu**.

**Lời nói:**

> “Học liệu được upload theo từng phiên bản. Ngay sau khi upload, hệ thống tính SHA-256 cho file và đặt trạng thái Chờ duyệt — PENDING. Issuer chưa thể xem đây là học liệu đã được công bố.”

**Điểm cần chỉ:** tên file, version `v1`, SHA-256 và badge **Chờ duyệt (PENDING)**.

### Bước 9 — Admin duyệt học liệu (1 phút)

**Thao tác:** đăng xuất, đăng nhập `admin-demo`, mở `/dashboard/materials`, tìm học liệu vừa upload và bấm **Duyệt**.

**Lời nói:**

> “Admin là lớp kiểm duyệt độc lập. Khi bấm Duyệt, học liệu chuyển sang APPROVED. Version mới nhất được ký RSA và hash của version được ghi lên Blockchain với kind dành cho học liệu.”

**Điểm cần chỉ:** trạng thái **Đã duyệt**, version, chữ ký và thông tin Blockchain nếu hiển thị trong chi tiết.

### Bước 10 — Student xem học liệu đã được duyệt (1 phút)

**Thao tác:** đăng xuất, đăng nhập `student-demo`, mở `/student/dashboard`, sau đó `/student/materials`.

**Lời nói:**

> “Student chỉ nhìn thấy học liệu đã được Admin duyệt và đang hoạt động. Student có thể xem chi tiết, tải phiên bản mới nhất và kiểm tra trạng thái chữ ký hoặc Blockchain của học liệu.”

**Thao tác:** mở **Thư viện học liệu số**, tìm học liệu vừa duyệt và bấm **Tải xuống**.

### Bước 11 — Chứng minh kiểm tra toàn vẹn (1 phút)

**Thao tác:** tại `/verify`, chọn xác thực bằng PDF và upload bản sao đã thay đổi.

**Lời nói:**

> “Bây giờ tôi dùng một file có cùng tên nhưng đã bị thay đổi. Chỉ cần nội dung file thay đổi, SHA-256 sẽ thay đổi. Vì hash, chữ ký hoặc dữ liệu Blockchain không còn khớp, hệ thống không được trả về VALID.”

**Điểm cần chỉ:** kết quả thất bại, hash không khớp hoặc chữ ký/Blockchain không hợp lệ tùy thông báo trả về.

### Bước 12 — Kiểm tra phân quyền và kết luận (1 phút)

**Thao tác:** khi đang đăng nhập bằng `student-demo`, nhập trực tiếp `/dashboard` hoặc `/dashboard/users` vào thanh địa chỉ.

**Lời nói:**

> “Frontend có route guard để điều hướng người dùng về đúng không gian của mình, nhưng lớp bảo vệ chính vẫn nằm ở backend. Student không được truy cập các chức năng quản trị như quản lý người dùng, duyệt học liệu hay quản lý chứng chỉ của toàn hệ thống.”

**Kết luận:**

> “Qua demo, ta đã đi qua toàn bộ quy trình: Issuer tạo và phát hành chứng chỉ, hệ thống ký RSA và ghi hash lên Blockchain, bên thứ ba xác thực công khai, Issuer có thể thu hồi, còn học liệu phải qua Admin duyệt trước khi Student được tải. Thiết kế này giữ PDF và dữ liệu cá nhân ở hệ thống ứng dụng, chỉ đưa hash và metadata kỹ thuật lên Blockchain để tăng khả năng kiểm chứng và bảo toàn dữ liệu.”

## 4. Câu trả lời ngắn cho câu hỏi thường gặp

**Blockchain có lưu file PDF không?**
Không. Blockchain chỉ lưu hash, loại bản ghi, version, issuer và trạng thái revoked. PDF nằm ở storage của ứng dụng.

**Nếu Blockchain tạm thời không hoạt động thì sao?**
Backend báo trạng thái `UNAVAILABLE` hoặc `PENDING_BLOCKCHAIN`, không tạo transaction/hash giả. Khi hạ tầng hoạt động lại, bản ghi có thể được retry theo quy trình.

**Chữ ký RSA dùng để làm gì?**
RSA ký hash do hệ thống tạo ra. Khi xác thực, public key được dùng để kiểm tra file và dữ liệu có đúng do hệ thống phát hành hay không.

**Student có thể tự duyệt học liệu không?**
Không. Student chỉ xem học liệu đã được Admin duyệt và đang ở trạng thái hoạt động.

**Có thể chỉnh sửa chứng chỉ sau khi phát hành không?**
Không nên chỉnh sửa trực tiếp bản đã phát hành. Nếu dữ liệu sai, quy trình an toàn là thu hồi bản cũ và tạo bản ghi mới để giữ lịch sử rõ ràng.

## 5. Phương án dự phòng khi demo lỗi

- Nếu Blockchain chưa sẵn sàng: kiểm tra `BLOCKCHAIN_ENABLED`, RPC, contract address và signer; không tuyên bố `CONFIRMED` nếu màn hình không hiển thị trạng thái đó.
- Nếu giao dịch chậm: giữ màn hình chi tiết, giải thích trạng thái `PENDING_BLOCKCHAIN`, chờ receipt rồi refresh.
- Nếu thiếu dữ liệu: chạy lại seed trong database demo riêng hoặc dùng bản ghi đã chuẩn bị sẵn.
- Nếu thao tác thu hồi làm mất bản ghi hợp lệ cho bước sau: dùng certificate demo thứ hai hoặc tạo lại một certificate mới.
- Nếu không thể mở QR trong cùng trình duyệt: sao chép mã chứng chỉ và nhập trực tiếp tại `/verify`.

## 6. Bằng chứng local đã kiểm chứng

Trong lần chạy local ngày 22/12/2026 trên Hardhat chain `31337`:

- Certificate demo đã được ghi thật với transaction `0x61516ee7265f62d41b9ebaecc374684dfe51090816b672e156a136132e5c3d6d`, block 2; public verify trả `VALID/CONFIRMED`.
- Sau revoke, truy vấn contract trả `registered=true`, `revoked=true`.
- Material version demo đã được ghi thật với transaction `0x4d44190fee88aff469b3c8b858cf15eced7f081c3ff9e6c64235ebd2b30c83df`, block 4; public verify trả `VALID/CONFIRMED`.

Deploy lại node sẽ tạo transaction hash và block mới; các giá trị trên chỉ là bằng chứng của lần chạy trước, không phải credential.
