# Tết 2077: Giải Cứu Nồi Bánh Chưng — TikTok Live Interactive Game

Phiên bản tái cấu trúc hoàn chỉnh cho **TikTok Live thật + OBS Studio 1080×1920**, tách biệt rõ giữa:
- **Backend Node.js (`server/`)**: kết nối TikTok Live thật (`tiktok-live-connector`), proxy & cache Avatar người xem an toàn chống SSRF (`/api/avatar`), proxy Gemini TTS bảo mật `GEMINI_API_KEY` (`/api/tts`), và đồng bộ realtime qua Socket.IO.
- **OBS Overlay (`/overlay`)**: sân khấu 3D dọc `1080×1920` (Three.js, WebGL2) với kịch bản 5 hồi, avatar người xem thật trên dân làng, Boss, Múa Lân, Cá Chép, Rồng Vàng; hỗ trợ nền trong suốt AR (`?transparent=1`).
- **Bảng Đạo Diễn (`/dashboard`)**: kết nối `@username` TikTok Live, xem trước 9:16 theo thời gian thực, kích hoạt quà/Boss thủ công, điều khiển giọng AI MC, và chỉnh sửa bảng ánh xạ quà TikTok.

**Kịch bản dẫn live, lời thoại và cách mời khán giả: xem [KICH-BAN-LIVE.md](KICH-BAN-LIVE.md).**

## Cách chơi

- Bánh chín dần từ 0% tới 100% qua 5 hồi (18:00 tới Giao Thừa). Không có đồng hồ đếm giờ: lửa càng to thì càng nhanh chín. Nồi hết máu thì thua.
- Miễn phí: thả tim tiếp củi, gõ `1`/`2` chọn phe, `A`/`B`/`C` trả lời câu đố, `LỘC` rút quẻ, follow và chia sẻ live.
- Quà: 5 hiệu ứng Giữ Bếp và 5 hiệu ứng Phá Bếp, tên và giá theo danh sách quà của chính phòng live. Combo được tính từng món ngay khi người xem đang bấm.
- Độ khó tự chỉnh theo số trận thắng thua và số người trong sân.

## 1. Cài đặt & Khởi chạy

```powershell
cd C:\Users\Vu\.gemini\antigravity\scratch\tet-2077-tiktok-live
npm.cmd install
```

Mở file `.env` và điền khóa Gemini API (nếu để trống, hệ thống tự dùng giọng đọc trình duyệt dự phòng):

```env
PORT=3000
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_TTS_MODEL=gemini-3.8-flash-tts
```

Khởi chạy server:

```powershell
npm.cmd start
```

## 2. Đường dẫn chính

- **Bảng Đạo Diễn**: `http://localhost:3000/dashboard`
- **OBS Overlay (1080×1920)**: `http://localhost:3000/overlay`
- **Khung điện thoại xem thử**: `http://localhost:3000/preview`

### Tùy chọn query cho `/overlay` trong OBS

| Tham số | Tác dụng |
|---|---|
| `?transparent=1` | Ẩn nền sân gạch & bầu trời để chồng AR trực tiếp lên webcam thật trong OBS |
| `?chat=1` | Hiện khung bình luận nổi phía dưới |
| `?safeTop=10` | Đẩy HUD xuống `10%` tránh đè cụm avatar/mắt xem của app TikTok |
| `?auto=1` | Tự động chạy phòng Live giả lập ngay khi mở |
| `?muted=1` | Tắt âm thanh (dùng cho iframe xem trước để không vọng tiếng) |
| `?quality=high` | Ép chất lượng hình 3D: `auto`, `high`, `medium`, `low` (mặc định theo Bảng Đạo Diễn) |

## 3. Cấu hình nhanh trong OBS Studio

1. Tạo **Browser Source** mới.
2. Dán URL: `http://localhost:3000/overlay` (hoặc `http://localhost:3000/overlay?transparent=1`).
3. Đặt **Width = `1080`**, **Height = `1920`**.
4. Tick **Control audio via OBS** để nhận âm thanh pháo, trống lân và giọng AI MC trực tiếp qua mixer của OBS.
5. Mở `http://localhost:3000/dashboard` trên trình duyệt phụ để kết nối `@username` đang livestream và điều khiển trận đấu.

Sân khấu 3D cần WebGL2 và tăng tốc phần cứng. Trong OBS: **Settings → Advanced → Enable Browser Source Hardware Acceleration**. Chế độ `auto` tự giảm chất lượng khi hình dưới khoảng 42 FPS; Bảng Đạo Diễn hiện FPS và mức đang dùng.

## 4. Sửa nội dung

| Muốn đổi | Sửa ở |
|---|---|
| Lời MC, câu đố, quẻ lộc, lời thoại Boss, lời nhắc người dẫn | `public/js/storyScript.js` |
| Độ khó, sát thương, đợt quái | `BALANCE`, `MOBS`, `BOSSES` trong `public/js/gameEngine.js` |
| Quà nào gọi hiệu ứng nào | Bảng Đạo Diễn (lưu vào `server/config/gift-map.local.json`) |
| Hình 3D | `public/js/stage3d/` |

Trang chạy sau Cloudflare: mỗi lần sửa file trong `public/js` hoặc `public/css`, tăng số `?v=30` ở **mọi** nơi (test sẽ báo nếu sót).

## 5. Kiểm thử

```powershell
npm.cmd test
```

Kiểm tra cách tính quà và combo, luật chơi, độ khó (mô phỏng nhiều kiểu phòng) và các trang. Test dùng thư mục cấu hình tạm nên không đụng tới cài đặt của bạn; có thể tự đổi thư mục bằng biến môi trường `TET_CONFIG_DIR`.

Three.js r188 (giấy phép MIT) nằm sẵn trong `public/vendor/`, không cần bước build.
