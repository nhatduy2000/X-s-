# Thử dự đoán vé số

Trang thống kê và thử nghiệm dự đoán xổ số miền Nam, Mega 6/45 và Power 6/55. Chạy trên GitHub Pages, không cần thuê hosting.

## Đưa lên GitHub

1. Tạo kho mã mới ở chế độ **Public**, ví dụ `ve-so`, không thêm README.
2. Trong thư mục này, chạy các lệnh sau (thay `TEN_BAN` bằng tên tài khoản):

   ```bash
   git init -b main
   git config user.name "ve-so"
   git config user.email "TEN_BAN@users.noreply.github.com"
   git add .
   git commit -m "Bản đầu tiên"
   git remote add origin https://github.com/TEN_BAN/ve-so.git
   git push -u origin main
   ```

   Hai dòng `git config` giúp tên thật và email cá nhân không hiện trong lịch sử commit công khai.

3. Vào **Settings > Pages**, mục **Source** chọn **GitHub Actions**.
4. Vào tab **Actions**, mở "Cập nhật kết quả và đăng trang", bấm **Run workflow**. Lần chạy đầu ngay sau khi push có thể báo lỗi vì Pages chưa bật.
5. Trang nằm tại `https://TEN_BAN.github.io/ve-so/`. Trên điện thoại, dùng "Thêm vào màn hình chính" để mở như ứng dụng.

Nếu tải lên bằng trình duyệt thay vì lệnh, hãy kiểm tra thư mục `.github` có lên cùng không, vì máy tính thường ẩn thư mục này.

## Tự cập nhật

Có ba lớp, lớp này hỏng thì còn lớp kia:

1. **Khi bạn mở trang:** nếu thiếu kỳ mới, trang hỏi thẳng các kho dữ liệu công khai rồi hiện ngay, không cần chờ GitHub Actions.
2. **GitHub Actions:** mỗi tối có nhiều lượt lấy kết quả, đối chiếu và lưu vào `data/`. Lịch của GitHub thường trễ, có hôm nhiều giờ. Muốn có ngay, vào **Actions > Run workflow**.
3. **Nhập tay:** dán kết quả ở mục "Nhập kết quả còn thiếu" (tab Kết quả).

Lượt 09:07 sáng kiểm tra kỳ hôm trước. Nếu thiếu, lượt chạy báo lỗi và GitHub gửi email cho bạn (nếu bạn bật thông báo Actions). Dịp Tết nghỉ quay thì có thể báo nhầm.

| Loại | Nguồn trong `scripts/update.py` | Gốc dữ liệu |
|---|---|---|
| Miền Nam | `minhngoc` (đọc thẳng) | minhngoc.net.vn |
| Miền Nam | `kho_mn_1`, `kho_mn_2` (kho GitHub) | minhngoc |
| Miền Nam | `kho_mn_3` (kho GitHub) | xoso.com.vn |
| Vietlott | `kho_vietlott` (kho GitHub) | vietlott.vn |
| Vietlott | `ketquadientoan` (đọc thẳng) | ketquadientoan.com |

Hai nguồn cho số khác nhau thì kỳ đó không được ghi. Địa chỉ các kho nằm ở đầu `scripts/update.py` và trong hàm `sources` của `index.html`.

| File | Việc |
|---|---|
| `index.html`, `engine.js` | Giao diện và phần tính toán |
| `data/` | Kết quả của 21 đài, Mega và Power |
| `scripts/update.py` | Tải và kiểm tra kết quả mới |
| `scripts/scan.js` | Chấm độ lệch chữ số của 21 đài |
| `.github/workflows/update.yml` | Lịch chạy và đăng trang |

## Khoảng dữ liệu dùng để dự đoán

Mặc định trang chỉ học từ 2 năm ngay trước ngày quay. Mỗi khi có kỳ mới, kỳ đó được thêm vào và kỳ quá 2 năm tự bị loại. Dữ liệu cũ hơn vẫn nằm trong `data/` nhưng chỉ dùng để kiểm tra cách dự đoán ở mục Thống kê và để tra kết quả.

## Lưu ý

- Toàn bộ lịch sử nằm trong `data/` của bạn, nên nguồn ngoài có mất thì dữ liệu cũ vẫn còn.
- Nhật ký dự đoán lưu trong trình duyệt của từng máy, không đồng bộ giữa các máy và mất khi xóa dữ liệu trang.
- Trang để thử nghiệm và giải trí, không bảo đảm trúng thưởng.
