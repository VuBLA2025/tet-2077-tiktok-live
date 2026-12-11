# Tết 2077: Giải Cứu Nồi Bánh Chưng — TikTok Live Interactive Game

Phiên bản tái cấu trúc hoàn chỉnh cho **TikTok Live thật + OBS Studio 1080×1920**, tách biệt rõ giữa:
- **Backend Node.js (`server/`)**: kết nối TikTok Live thật (`tiktok-live-connector`), proxy & cache Avatar người xem an toàn chống SSRF (`/api/avatar`), proxy Gemini TTS bảo mật `GEMINI_API_KEY` (`/api/tts`), và đồng bộ realtime qua Socket.IO.
- **OBS Overlay (`/overlay`)**: khung dọc chuẩn `1080×1920` sắc nét, không khung điện thoại thừa, hỗ trợ nền trong suốt AR (`?transparent=1`), hiển thị avatar người xem thật trên dân làng, Boss, Múa Lân, Cá Chép và thông báo quà tặng.
- **Bảng Đạo Diễn (`/dashboard`)**: kết nối `@username` TikTok Live, xem trước 9:16 theo thời gian thực, kích hoạt quà/Boss thủ công, điều khiển giọng AI MC, và chỉnh sửa bảng ánh xạ quà TikTok.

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

## 3. Cấu hình nhanh trong OBS Studio

1. Tạo **Browser Source** mới.
2. Dán URL: `http://localhost:3000/overlay` (hoặc `http://localhost:3000/overlay?transparent=1`).
3. Đặt **Width = `1080`**, **Height = `1920`**.
4. Tick **Control audio via OBS** để nhận âm thanh pháo, trống lân và giọng AI MC trực tiếp qua mixer của OBS.
5. Mở `http://localhost:3000/dashboard` trên trình duyệt phụ để kết nối `@username` đang livestream và điều khiển trận đấu.
