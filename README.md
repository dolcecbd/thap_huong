# An Nhiên — Chùa Online 3D

Website cộng đồng chạy bằng Node.js, Three.js và Socket.IO.

## Chạy thử
Yêu cầu Node.js 18 trở lên.

```bash
npm install
npm start
```

Mở `http://localhost:3000`.

## Tính năng
- Khu vực tưởng niệm sử dụng ảnh `public/assets/Background.png` do chủ website cung cấp.
- Không gian chùa 3D dựng bằng Three.js: chính điện, mái chùa nhiều tầng, cột gỗ, tượng thiền định cách điệu, bàn thờ, lư hương, khói, nến, hoa, đèn lồng, cây cảnh và ánh sáng.
- Điều khiển camera: kéo để xoay, cuộn để zoom, nút +/- và đặt lại góc nhìn.
- Thắp 1 hoặc 3 nén hương, dâng hoa, thắp nến.
- Gửi lời nguyện và lời tưởng nhớ.
- Feed cộng đồng realtime qua Socket.IO.
- Lưu 250 hoạt động gần nhất vào `data/offerings.json`.
- Giới hạn tốc độ gửi ở mức cơ bản theo IP.

## Deploy lên Render
1. Đưa toàn bộ thư mục này lên GitHub.
2. Tạo Web Service trên Render, chọn đúng repository.
3. Build Command: `npm install`
4. Start Command: `npm start`
5. Nếu muốn dữ liệu không mất khi service restart/redeploy, tạo Persistent Disk và mount tại `/var/data`, sau đó thêm Environment Variable:
   - `DATA_DIR=/var/data`
6. Deploy. Render cấp biến `PORT` tự động.

## Cấu trúc
```text
chua-online-3d/
├── server.js
├── package.json
├── README.md
├── data/
│   └── offerings.json
└── public/
    ├── index.html
    ├── style.css
    └── app.js
```

## Lưu ý vận hành
- Three.js được tải từ jsDelivr CDN, Google Fonts từ Google Fonts; người truy cập cần kết nối Internet.
- Dữ liệu hiện được lưu bằng JSON file, phù hợp demo/website cộng đồng quy mô nhỏ hoặc vừa. Với lượng truy cập lớn, nên chuyển sang PostgreSQL/Redis và thêm CAPTCHA, kiểm duyệt nội dung, chính sách quyền riêng tư, điều khoản sử dụng và trang quản trị.
- Nội dung lời nguyện là công khai, không nên nhập thông tin cá nhân, số điện thoại, địa chỉ hoặc dữ liệu nhạy cảm.
- Dự án là không gian biểu trưng, không thay thế nghi lễ hoặc thực hành tôn giáo thực tế.


## Đưa thẳng lên GitHub và Render (không cần chạy localhost)
1. Giải nén ZIP.
2. Tạo repository GitHub mới.
3. Upload toàn bộ file và thư mục bên trong `chua-online-3d` lên repository (không upload file ZIP thay cho source).
4. Trên Render chọn **New → Web Service**, kết nối repository đó.
5. Đặt:
   - Build Command: `npm install`
   - Start Command: `npm start`
6. Deploy. Không cần chạy localhost.

Nếu muốn giữ lời nguyện sau mỗi lần deploy, gắn Persistent Disk vào Render tại `/var/data` và đặt `DATA_DIR=/var/data`.
