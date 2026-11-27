# Hướng Dẫn Nạp Firmware & Kết Nối Web — Dự Án Healing Box (ESP32-S3 N16R8)

Tài liệu này được đối chiếu trực tiếp từ sơ đồ nguyên lý `01.MODULE BRAIN.SchDoc`, mạch in `1.PcbDoc` và file `PINMAP_HEALING_BOX_GPIO_CHI_TIET.txt`.

---

## 1. Bảng Đối Chiếu Chân Phần Cứng Thực Tế Trên PCB

| Ngoại vi trên PCB | Ký hiệu Linh kiện | Chân ESP32-S3 (`J1`) | Lưu ý kỹ thuật từ Netlist PCB |
|---|---|---|---|
| **TFT ILI9341 — BL** | `J2-8` | **GPIO7** | Điều khiển đèn nền (`HIGH` = sáng) |
| **TFT ILI9341 — RST** | `J2-7` | **GPIO8** | Reset màn hình |
| **TFT ILI9341 — DC** | `J2-6` | **GPIO9** | Data / Command |
| **TFT ILI9341 — CS** | `J2-5` | **GPIO10** | Chip Select SPI |
| **TFT ILI9341 — MOSI** | `J2-3` | **GPIO11** | Dữ liệu SPI ra màn hình |
| **TFT ILI9341 — SCK** | `J2-4` | **GPIO12** | Xung nhịp SPI (chạy phần cứng 40 MHz) |
| **Joystick Trục X** | `U1-H2` (`COM-09032`) | **GPIO1** | `ADC1_CH0` — không xung đột với Wi-Fi |
| **Joystick Trục Y** | `U1-V2` (`COM-09032`) | **GPIO2** | `ADC1_CH1` — tự động hiệu chuẩn tâm khi bật nguồn |
| **Nút nhấn Joystick (SEL)**| `U1-B1A` (`COM-09032`) | **GPIO41** | Nối thẳng xuống `GND` → dùng `INPUT_PULLUP` |
| **Nút ENTER** | `S2` (`Omron B3F-4050`) | **GPIO15** | Nối thẳng xuống `GND` → bắt buộc `INPUT_PULLUP` |
| **Nút RESET** | `S1` (`Omron B3F-4050`) | **Chân `RST/EN`** | Reset phần cứng ESP32-S3 & tự đồng bộ Reset cả trang Web! |
| **Khuếch đại âm thanh** | `U2` (`MAX98357A`) | **GPIO16 / 17 / 18** | `BCLK=16`, `LRCLK=17`, `DIN=18` |

---

## 2. Cài Đặt Arduino IDE Để Nạp Mạch

1. **Cài Board ESP32**:
   - Trong Arduino IDE: vào **Tools → Board → Boards Manager**, tìm `esp32` (của *Espressif Systems*) và cài đặt.
2. **Cài 2 Thư Viện Màn Hình** (vào **Sketch → Include Library → Manage Libraries**):
   - Tìm và cài **`Adafruit GFX Library`**
   - Tìm và cài **`Adafruit ILI9341`**
   *(Không cần sửa bất kỳ file cấu hình ngoài nào vì chân GPIO7–12 đã được khai báo sẵn trong `pins_healing_box.h`)*.
3. **Chọn Thông Số Board Chuẩn Cho `ESP32-S3-DevKitC-1 N16R8`** (Menu **Tools**):
   - **Board**: `ESP32S3 Dev Module`
   - **Flash Size**: `16MB (128Mb)`
   - **PSRAM**: **`OPI PSRAM`** *(Quan trọng: bản N16R8 dùng Octal PSRAM)*
   - **USB CDC On Boot**: `Enabled` *(nếu nạp qua cổng USB gốc `GPIO19/20` trên PCB)*
4. **Điền tên Wi-Fi (Tùy chọn)**:
   - Mở `pins_healing_box.h`, điền `WIFI_STA_SSID` và `WIFI_STA_PASSWORD` để đồng bộ giờ thực Việt Nam (`GMT+7`) qua Internet.
   - Nếu chưa có Wi-Fi nhà, mạch **tự động phát Wi-Fi riêng** tên **`HealingBox-S3`** (mật khẩu `12345678`, địa chỉ Web: `http://192.168.4.1`).
5. **Nhấn Upload**:
   - Mở `HealingBox_ESP32S3_Firmware.ino` và bấm **Upload**. Toàn bộ giao diện Web (`Healing_Box_Web`) đã được nén Gzip tích hợp sẵn trong `web_assets.h` nên chỉ cần nạp 1 lần duy nhất!

---

## 3. Cách Dùng Joystick & Nút Phần Cứng Trên Cả TFT Và Web

- **Cách 1 — Qua Wi-Fi (Không dây)**:
  - Nhìn địa chỉ IP hiển thị góc trái trên màn hình TFT (ví dụ `192.168.1.x` hoặc `192.168.4.1`), nhập địa chỉ đó vào trình duyệt máy tính / điện thoại.
  - Mọi thao tác gạt **Joystick (`GPIO1, GPIO2`)**, bấm **Nút ENTER (`GPIO15`)**, nhấn **Joystick SEL (`GPIO41` — nhấn nhanh để đập Laptop, giữ 0.65 giây để quay lại)** và bấm **Nút RESET (`S1`)** trên mạch đều điều khiển trực tiếp cả màn hình TFT lẫn giao diện Web theo thời gian thực!
- **Cách 2 — Qua Cáp USB-C Trực Tiếp Trên Máy Tính (Không cần Wi-Fi)**:
  - Mở trực tiếp file `Healing_Box_Web/index.html` bằng trình duyệt Chrome hoặc Edge trên máy tính đang cắm cáp USB với ESP32-S3.
  - Nhấn phím **`U`** trên bàn phím, chọn cổng COM của ESP32-S3 → bạn có thể dùng ngay Joystick & các nút trên PCB để chơi game và chỉnh đồng hồ ngay trên file HTML máy tính!

---

## 4. Khi Bạn Sửa Giao Diện Web Trong `Healing_Box_Web`

Mỗi khi bạn chỉnh sửa file HTML/CSS/JS trong `Healing_Box_Web`, chỉ cần chạy lệnh PowerShell sau để cập nhật lại `web_assets.h` trước khi nạp lại ESP32:

```powershell
powershell -ExecutionPolicy Bypass -File .\HealingBox_ESP32S3_Firmware\pack_web.ps1
```
