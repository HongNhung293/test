# AI Trainer – Dạy Robot Biết Suy Nghĩ

Web game giáo dục tương tác dành cho học sinh lớp 6–9, được viết hoàn toàn bằng HTML5, CSS3 và Vanilla JavaScript.

## Chạy game

Không cần cài đặt thư viện hay khởi động máy chủ:

1. Mở thư mục `demo`.
2. Nhấp đúp vào `index.html`.
3. Game chạy trực tiếp trong trình duyệt.

Trước khi chơi, nhập tên để tạo hoặc mở hồ sơ. Điểm, XP, sao, accuracy và kết quả từng nhiệm vụ được lưu riêng cho mỗi người bằng `localStorage` trên trình duyệt hiện tại.

Cả 5 nhiệm vụ luôn mở để người chơi có thể chọn tự do. Nút **RESTART GAME** trên bản đồ và trong màn chơi chỉ đặt lại kết quả của hồ sơ đang dùng; hồ sơ của người khác không bị ảnh hưởng.

## Cấu trúc

```text
demo/
├── index.html
├── README.md
├── assets/
├── css/
│   └── style.css
└── js/
    ├── levels.js
    └── game.js
```

## Đưa lên GitHub Pages

1. Tạo một repository mới trên GitHub.
2. Tải toàn bộ nội dung trong thư mục `demo` lên nhánh `main`.
3. Vào **Settings → Pages**.
4. Trong **Build and deployment**, chọn **Deploy from a branch**.
5. Chọn nhánh `main`, thư mục `/ (root)`, rồi nhấn **Save**.
6. Sau ít phút, mở đường dẫn GitHub Pages hiển thị trong phần này.

Vì mọi đường dẫn trong game đều là đường dẫn tương đối, game có thể chạy ngay cả khi repository được xuất bản dưới một đường dẫn con.
