# DragonBoy 252 — bản nano đã vá mạng + cầu nối (relay)

Kho này **không chứa game**. Nó chỉ làm 2 việc:

1. **Build bản nano_j2me có mạng** (file `nj2me.js` + `nj2me.wasm` đã vá):
   tab **Actions** → lần chạy mới nhất → mục **Artifacts: nj2me-patched** → tải về, lấy 2 file đó.
2. **Chạy cầu nối relay** (`relay/`, một file Node): trình duyệt không có TCP trần,
   nên game nối qua WebSocket tới relay này, relay nối tiếp tới máy chủ game thật
   (Vũ trụ 2 đang sống: 210.211.109.199:14445; Vũ trụ 1 đã chết nên trang game tự chuyển sang Vũ trụ 2).

## Cách lấy bản build (1 phút, làm trên điện thoại)

1. Mở tab **Actions** của repo này.
2. Bấm vào lần chạy có dấu xanh (vòng tròn ✓).
3. Kéo xuống mục **Artifacts**, bấm `nj2me-patched` để tải (được 1 file zip).
4. Giải nén bằng app quản lý file, lấy `nj2me.js` và `nj2me.wasm` gửi lại vào đoạn chat Perchance.

## Cách mở cầu nối trên Render (không cần máy tính)

1. Đăng nhập [render.com](https://render.com) bằng nút **Sign in with GitHub**.
2. Bấm **New → Blueprint**, chọn repo này, bấm **Apply**.
3. Đợi vài phút, Render cấp 1 địa chỉ kiểu `https://dragonboy-relay.onrender.com`.
   Địa chỉ cầu nối để dán vào game là: `wss://dragonboy-relay.onrender.com`
4. Lấy mã cầu: vào service vừa tạo → mục **Environment** → `RELAY_TOKEN`
   (Render tự sinh ngẫu nhiên). Dán cả địa chỉ + mã vào 2 ô "Địa chỉ cầu nối"
   ở trang game Perchance rồi bấm **Lưu cầu nối**, tải lại trang, chọn vũ trụ trong game.

Lưu ý: gói miễn phí của Render có thể ngủ sau ~15 phút không có ai dùng;
lần nối đầu tiên sau khi ngủ có thể chờ 30–60 giây.

## File nào làm gì

| File | Việc |
|---|---|
| `patch/nj_web.c` | nano_j2me đã vá: thêm 5 hook socket gọi sang JS (`window.__njTcp*`) |
| `.github/workflows/build-patched-wasm.yml` | Tự build wasm trên GitHub Actions, kiểm tra bản vá nằm trong file JS, đóng gói artifact |
| `relay/relay.mjs` | Cầu WebSocket→TCP một file (Node ≥18), đặt `RELAY_TOKEN` để không bị người lạ dùng chung |
| `render.yaml` | Cấu hình deploy relay 1-click trên Render |

Ghi chú bảo mật: nếu từng gửi token GitHub cho AI/hỗ trợ để đẩy giúp file
vào repo này, hãy **thu hồi token ngay sau khi xong** (GitHub → Settings →
Developer settings → Fine-grained tokens → xoá token đó). Token không nằm trong repo này.
