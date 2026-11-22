# AI-181 — Hiển thị kết quả upload trùng tên

Materials và syllabus unit dùng chung hợp đồng upload theo từng file. Client giữ thứ tự kết quả và đọc cờ `duplicate`, đối tượng `document` và thông báo `error`.

| Kết quả trong batch | Hành vi giao diện |
|---|---|
| File mới | Thêm bản vừa tạo vào danh sách phù hợp, cập nhật số lượng và tải lại dữ liệu liên quan. |
| File trùng | Hiện tên file đã chọn, thông báo đã tồn tại và nút **Open existing** (Mở bản hiện có). |
| File lỗi | Hiện tên file cùng lý do từ API. Trong Materials, file lỗi vẫn nằm trong danh sách để thử lại. |

Nút **Open existing** mở hộp thoại cho bản mà backend trả về, kể cả khi tài liệu nằm ở trang khác, bị ẩn bởi bộ lọc hoặc thuộc một unit khác. Hộp thoại hiển thị tên, phiên bản, trạng thái và unit nếu có. Thao tác tải file sử dụng ID của bản này cùng token đăng nhập. Bản đã bị thay thế vẫn xem được thông tin.

Upload thường ở cả hai màn hình dùng giá trị mặc định của API. Riêng thao tác **Replace** gửi `replace=true`. Giáo viên duyệt bản pending theo AI-39. Việc trả về tài liệu trùng ở màn hình unit giữ nguyên liên kết và số lượng tài liệu của từng unit.
