<div align="center">

<img src="docs/images/banner.svg" alt="Healing Box Banner" width="100%" />

<br/>

# 🐼 HEALING BOX
### Smart Pixel Panda Clock & 2D Classroom Game on Custom ESP32-S3 PCB

[![MCU](https://img.shields.io/badge/MCU-ESP32--S3%20N16R8-E7352C?style=for-the-badge&logo=espressif&logoColor=white)](#)
[![Display](https://img.shields.io/badge/Display-TFT%20ILI9341%20320x240-00979D?style=for-the-badge&logo=arduino&logoColor=white)](#)
[![PCB](https://img.shields.io/badge/Hardware-Altium%20Designer%20PCB-A5915F?style=for-the-badge)](#)
[![Live Demo](https://img.shields.io/badge/%F0%9F%8E%AE%20LIVE%20DEMO-CH%C6%A0I%20TH%E1%BB%AC%20TR%C3%8AN%20WEB-FFD166?style=for-the-badge&logo=html5&logoColor=black)](https://khuongphantran05-dot.github.io/Healing-Box/web/)

<p align="center">
  <b>Đồng hồ bàn học thông minh giờ Việt Nam (GMT+7)</b> kết hợp <b>Game 2D Pixel vượt 4 Học Kỳ</b>,<br/>
  chạy đồng thời trên màn hình <b>TFT phần cứng</b> và <b>Giao diện Web nhúng</b>, điều khiển bằng <b>Joystick &amp; Nút cơ trên PCB tự thiết kế</b>.
</p>

[✨ Tính Năng](#-tính-năng-nổi-bật) •
[🏗️ Kiến Trúc Hệ Thống](#️-sơ-đồ-kiến-trúc-hệ-thống) •
[🔌 Sơ Đồ Chân GPIO](#-bảng-pinmap--linh-kiện-phần-cứng-pcb) •
[🚀 Hướng Dẫn Chạy & Nạp](#-hướng-dẫn-cài-đặt--sử-dụng) •
[📂 Cấu Trúc Dự Án](#-cấu-trúc-thư-mục)

</div>

---

## ✨ Tính Năng Nổi Bật

| Phân hệ | Mô tả chi tiết |
| :--- | :--- |
| 🐼 **Đồng Hồ Gấu Trúc Pixel** | Hiển thị thời gian thực chuẩn **Giờ Việt Nam (`GMT+7`)** (`Giờ : Phút : Giây`) bên dưới cặp mắt Gấu Trúc Pixel liếc qua lại và chớp mắt tự nhiên. |
| ⏱️ **Tự Động Ẩn Nút Sau 5 Giây** | Khi không tác động vào Joystick/Phím trong đúng **5.0 giây**, toàn bộ menu điều khiển tự động ẩn đi mượt mà, biến màn hình thành mặt đồng hồ nguyên bản. |
| 💻 **Game 2D Vượt 4 Term × 5 Môn** | Lách qua bàn ghế lớp học, thu thập **Trà Sữa 🧋, Đồ Ăn Vặt 🍟, Đồng Hồ Healing ⏱️** để hóa **Gấu Trúc Cơ Bắp** mặc đồng phục đỏ Swinburne cầm **Laptop quật bay Deadline**! Môn 5 mỗi Term là màn **Đánh Boss Thi Cuối Kì** và mở **Cửa Sáng** qua màn. |
| 🕹️ **Đồng Bộ Phần Cứng ↔ Web** | Toàn bộ Web được nén Gzip (~30 KB) nhúng thẳng trong Flash `ESP32-S3`. Gạt **Joystick (`GPIO1/2`)**, nhấn **ENTER (`GPIO15`)** hay **RESET (`RST/EN`)** sẽ điều khiển trực tiếp cả màn hình TFT lẫn trình duyệt Web qua **Wi-Fi SSE (`/events`)** hoặc **USB-C Web Serial**. |

---

## 🏗️ Sơ Đồ Kiến Trúc Hệ Thống

```mermaid
flowchart LR
  subgraph Power["🔋 Khối Nguồn PCB"]
    BAT["Pin 18650 (1042P)\n+ Cầu chì 2A (0154002)"] --> SW["Công tắc gạt\nEG1218"]
    SW --> BOOST["IC Boost 5V\nTI TPS61023DRLT"]
  end

  subgraph Input["🕹️ Khối Điều Khiển"]
    JOY["Joystick COM-09032\nX: GPIO1 | Y: GPIO2\nSEL: GPIO41"]
    BTN_ENT["Nút ENTER (S2)\nOmron B3F-4050 -> GPIO15"]
    BTN_RST["Nút RESET (S1)\nOmron B3F-4050 -> RST/EN"]
  end

  subgraph Brain["🧠 Khối Trung Tâm"]
    MCU["ESP32-S3-DevKitC-1 N16R8\n(16MB Flash • 8MB OPI PSRAM)\nDual-Engine Firmware"]
  end

  subgraph Output["🖥️ Khối Hiển Thị & Âm Thanh"]
    TFT["Màn hình TFT ILI9341\n320x240 SPI @ 40MHz\n(GPIO7..GPIO12)"]
    WEB["Giao diện Pixel Web\nWi-Fi SSE (/events) &\nUSB-C Web Serial"]
    AMP["Khuếch đại I2S\nMAX98357A (GPIO16..18)"]
  end

  BOOST -->|5V Rail| MCU
  JOY --> MCU
  BTN_ENT --> MCU
  BTN_RST --> MCU
  MCU -->|GFXcanvas16 RGB565| TFT
  MCU -->|Gzip PROGMEM + SSE| WEB
  MCU -->|I2S Audio| AMP
```

---

## 🔌 Bảng Pinmap & Linh Kiện Phần Cứng PCB

Đối chiếu trực tiếp từ sơ đồ nguyên lý `pcb/01.MODULE BRAIN.SchDoc`, layout `pcb/1.PcbDoc` và `docs/PINMAP_HEALING_BOX_GPIO_CHI_TIET.txt`:

| Chân ESP32-S3 (`J1`) | Linh Kiện Trên PCB | Ký Hiệu | Chức Năng Chi Tiết |
| :--- | :--- | :---: | :--- |
| **`GPIO1`** | Thumb Joystick `COM-09032` | `U1-H2` | Đọc trục ngang **X** bằng `ADC1_CH0` (không xung đột Wi-Fi) |
| **`GPIO2`** | Thumb Joystick `COM-09032` | `U1-V2` | Đọc trục dọc **Y** bằng `ADC1_CH1` (tự hiệu chuẩn tâm khi bật) |
| **`GPIO41`** | Thumb Joystick `COM-09032` | `U1-B1A` | Nút nhấn giữa Joystick **SEL** (`INPUT_PULLUP`, giữ 0.65s = `ESC`) |
| **`GPIO15`** | Tactile Switch `Omron B3F-4050` | `S2` | Nút **ENTER** chọn menu / quật Laptop (`INPUT_PULLUP`) |
| **`RST / EN`** | Tactile Switch `Omron B3F-4050` | `S1` | Nút **RESET** phần cứng (tự động đồng bộ Reset cả trang Web) |
| **`GPIO7`** | Màn hình `TFT ILI9341` | `J2-8` | Điều khiển đèn nền **`BL`** (`HIGH` = Sáng) |
| **`GPIO8`** | Màn hình `TFT ILI9341` | `J2-7` | Chân **`RST`** reset màn hình |
| **`GPIO9`** | Màn hình `TFT ILI9341` | `J2-6` | Chân **`DC`** chọn dữ liệu / lệnh |
| **`GPIO10`** | Màn hình `TFT ILI9341` | `J2-5` | Chân **`CS`** chọn chip SPI |
| **`GPIO11`** | Màn hình `TFT ILI9341` | `J2-3` | Chân **`MOSI / DIN`** truyền dữ liệu SPI |
| **`GPIO12`** | Màn hình `TFT ILI9341` | `J2-4` | Chân **`SCK / CLK`** xung nhịp SPI phần cứng `40 MHz` |
| **`GPIO16 / 17 / 18`** | Module Class-D `MAX98357A` | `U2` | Giao tiếp âm thanh số I2S (`BCLK`, `LRCLK`, `DIN`) ra loa `J3` |
| **`GPIO19 / 20`** | USB Type-C + ESD `USBLC6-2SC6` | `J5, U4` | Cặp tín hiệu vi sai `USB D-` / `USB D+` gốc |

<details>
<summary><b>📋 Xem Danh Sách Linh Kiện Chính (Hardware BOM)</b></summary>
<br/>

- **Vi điều khiển (`J1`)**: `ESP32-S3-DevKitC-1-N16R8` (16MB Flash, 8MB Octal PSRAM)
- **Màn hình (`J2`)**: Module SPI TFT LCD `ILI9341` `320×240` (Header 1×8 2.54mm)
- **Cần điều khiển (`U1`)**: Analog Thumb Joystick `SparkFun COM-09032`
- **Nút nhấn cơ (`S1, S2`)**: Tactile Switch `Omron B3F-4050`
- **Công tắc nguồn (`S3`)**: Slide Switch SPDT `E-Switch EG1218`
- **Mạch nguồn (`BT1, F1, U3, L1`)**: Đế pin 18650 `Keystone 1042P` + Cầu chì `Littelfuse 0154002.DRT` + IC Boost 5V `TI TPS61023DRLT` + Cuộn cảm `Coilcraft XEL4030-102MEC` (1 µH)
- **Âm thanh (`U2`)**: Khuếch đại I2S `Adafruit 3006 (MAX98357A)`
- **Giao tiếp & Bảo vệ (`J5, U4`)**: Cổng `HRO TYPE-C-31-M-12` + TVS ESD `STMicroelectronics USBLC6-2SC6`

</details>

---

## 📂 Cấu Trúc Thư Mục

```text
Healing_Box/
├── README.md                                  # Trang chủ giới thiệu dự án
├── .gitignore                                 # Bộ lọc file tạm cho Git
├── docs/
│   ├── images/banner.svg                      # Banner đồ họa Pixel Vector của dự án
│   ├── PINMAP_HEALING_BOX_GPIO_CHI_TIET.txt   # Tài liệu phân bổ chân GPIO chi tiết
│   └── HUONG_DAN_NAP_ESP32_S3.md              # Hướng dẫn cấu hình & nạp Arduino IDE
├── web/                                       # Ứng dụng Web Đồ Họa Pixel (chạy độc lập hoặc nhúng)
│   ├── index.html                             # Giao diện chính (Đồng hồ + Game 4 Term)
│   ├── style.css                              # Thiết kế Pixel Art 8-bit / 16-bit
│   ├── script.js                              # Đồng hồ Giờ Việt Nam & Bộ đếm tự ẩn 5 giây
│   ├── game.js                                # Game 2D Lớp Học Swinburne vs Quái Deadline
│   └── esp32-bridge.js                        # Cầu nối nhận tín hiệu Joystick/Nút bấm từ ESP32
├── firmware/
│   └── HealingBox_ESP32S3_Firmware/           # Firmware Arduino C++ cho ESP32-S3 N16R8
│       ├── HealingBox_ESP32S3_Firmware.ino    # Chương trình chính (TFT + Web Server + Input)
│       ├── pins_healing_box.h                 # Cấu hình chân GPIO & Wi-Fi
│       ├── web_assets.h                       # Toàn bộ Web đã nén Gzip nhúng trong Flash
│       └── pack_web.ps1                       # Script tự động đóng gói lại web_assets.h
└── pcb/                                       # Thiết kế Mạch Nguyên Lý & Mạch In (Altium Designer)
    ├── Healing Box.PrjPcb                     # File Project Altium chính (khép kín đủ thư viện)
    ├── 00.TOP.SchDoc                          # Sơ đồ khối tổng quát
    ├── 01.MODULE BRAIN.SchDoc                 # Sơ đồ nguyên lý chi tiết toàn mạch
    ├── 1.PcbDoc                               # Thiết kế PCB hoàn chỉnh
    └── [Thư viện Schematic, Footprint & 3D]   # Đầy đủ .SchLib, .PcbLib, .STEP
```

---

## 🚀 Hướng Dẫn Cài Đặt & Sử Dụng

### 1️⃣ Chạy thử ngay Giao Diện Web (Không cần phần cứng)
- Mở trực tiếp file `web/index.html` trên trình duyệt (hoặc bật **GitHub Pages** để chơi online).
- Điều khiển hoàn toàn bằng bàn phím:
  - **`▲ ▼ ◀ ▶` (Phím Mũi Tên)**: Chọn nút cài đặt đồng hồ / chọn `TERM 1..4` & `MÔN 1..5` / di chuyển Gấu Trúc quanh bàn ghế lớp học.
  - **`ENTER`**: Xác nhận chọn menu / vào màn chơi / lướt & vung Laptop quật Deadline.
  - **`ESC`**: Ẩn ngay menu đồng hồ hoặc quay lại màn chọn Term.
  - **`Phím U`** *(trên Chrome/Edge)*: Ghép nối trực tiếp với cổng COM USB-C của mạch ESP32-S3 để điều khiển Web bằng Joystick thật không cần Wi-Fi!

### 2️⃣ Nạp Firmware vào Mạch `ESP32-S3-DevKitC-1 N16R8`
1. Cài **Arduino IDE** và gói board **esp32 by Espressif Systems**.
2. Vào **Library Manager**, cài 2 thư viện: **`Adafruit GFX Library`** và **`Adafruit ILI9341`**.
3. Mở file `firmware/HealingBox_ESP32S3_Firmware/HealingBox_ESP32S3_Firmware.ino`.
4. Trong menu **Tools**, chọn:
   - **Board**: `ESP32S3 Dev Module`
   - **Flash Size**: `16MB (128Mb)`
   - **PSRAM**: **`OPI PSRAM`**
5. *(Tùy chọn)* Điền tên và mật khẩu Wi-Fi trong `pins_healing_box.h` để đồng bộ giờ thực NTP Việt Nam (nếu để trống, mạch tự phát Wi-Fi **`HealingBox-S3`** truy cập tại `http://192.168.4.1`).
6. Nhấn **Upload** để nạp đồng thời cả giao diện TFT lẫn Web Server trong 1 lần duy nhất!

### 3️⃣ Xem & Chỉnh Sửa Mạch PCB
- Mở `pcb/Healing Box.PrjPcb` bằng **Altium Designer** để kiểm tra sơ đồ nguyên lý, đường mạch đồng và mô hình 3D STEP của toàn bộ linh kiện.
