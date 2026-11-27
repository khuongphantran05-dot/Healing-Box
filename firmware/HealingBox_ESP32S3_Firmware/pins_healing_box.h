#pragma once

/**
 * ============================================================================
 * PINMAP CHÍNH XÁC CỦA MẠCH PCB HEALING BOX — ESP32-S3-DevKitC-1 N16R8
 * Đối chiếu trực tiếp từ:
 *   1. PINMAP_HEALING_BOX_GPIO_CHI_TIET.txt
 *   2. Sơ đồ nguyên lý & PCB Altium: 01.MODULE BRAIN.SchDoc & 1.PcbDoc
 * ============================================================================
 */

// ---------------- 1. MÀN HÌNH TFT ILI9341 (Header 8 chân J2) ----------------
#define PIN_TFT_BL     7   // J2-8 -> GPIO7  (Đèn nền TFT, mức HIGH = Sáng)
#define PIN_TFT_RST    8   // J2-7 -> GPIO8  (Reset màn hình TFT)
#define PIN_TFT_DC     9   // J2-6 -> GPIO9  (Data / Command)
#define PIN_TFT_CS     10  // J2-5 -> GPIO10 (Chip Select SPI)
#define PIN_TFT_MOSI   11  // J2-3 -> GPIO11 (SPI MOSI / DIN)
#define PIN_TFT_SCK    12  // J2-4 -> GPIO12 (SPI SCK / CLK)
#define PIN_TFT_MISO   -1  // Module TFT 8 chân không dùng MISO

// Hướng xoay màn hình ngang 320x240 (Đổi giữa 1 hoặc 3 nếu màn lắp ngược chiều)
#define TFT_LANDSCAPE_ROTATION  1

// ---------------- 2. JOYSTICK ANALOG COM-09032 (Linh kiện U1) ----------------
#define PIN_JOY_X      1   // U1-H2   -> GPIO1  (ADC1_CH0 — hoạt động tốt cùng Wi-Fi)
#define PIN_JOY_Y      2   // U1-V2   -> GPIO2  (ADC1_CH1 — hoạt động tốt cùng Wi-Fi)
#define PIN_JOY_SEL    41  // U1-B1A  -> GPIO41 (Nút nhấn xuống của Joystick, nối GND -> cần INPUT_PULLUP)

// Tùy chỉnh đảo chiều trục nếu hướng lắp thực tế trên PCB bị ngược (true / false)
#define INVERT_JOY_X   false
#define INVERT_JOY_Y   false

// Ngưỡng vùng chết (Deadzone) trên thang ADC 12-bit (0..4095, tâm ~2048)
// Giúp chống nhiễu ADC tuyệt đối để bộ đếm tự ẩn menu 5 giây hoạt động chuẩn xác
#define JOY_DEADZONE_ACTIVATE  620
#define JOY_DEADZONE_RELEASE   380

// ---------------- 3. CÁC NÚT NHẤN OMRON B3F-4050 (S1 & S2) ----------------
#define PIN_BTN_ENTER  15  // S2 (Pin 1,2 -> GPIO15; Pin 3,4 -> GND) -> Bắt buộc dùng INPUT_PULLUP
// Lưu ý phần cứng cho S1 (Nút RESET):
// Trên PCB (1.PcbDoc), S1 nối trực tiếp chân RST/EN (J1-3) xuống GND.
// Khi nhấn S1, ESP32-S3 tự động Reset phần cứng về màn hình Đồng Hồ Gấu Trúc,
// đồng thời gửi mã BOOT_ID mới làm trang Web tự động Reset đồng bộ theo!

// ---------------- 4. NGOẠI VI KHÁC TRÊN PCB (Dự phòng mở rộng) ----------------
#define PIN_STATUS_LED 21  // GPIO21 (LED báo trạng thái dự kiến)
#define PIN_I2S_BCLK   16  // U2 MAX98357A BCLK  (GPIO16)
#define PIN_I2S_LRC    17  // U2 MAX98357A LRCLK (GPIO17)
#define PIN_I2S_DIN    18  // U2 MAX98357A DIN   (GPIO18)

// ---------------- 5. CẤU HÌNH WI-FI & ĐIỂM PHÁT SÓNG DỰ PHÒNG ----------------
// Điền Wi-Fi nhà/trường trước khi nạp để đồng bộ giờ thực NTP Việt Nam (GMT+7).
// Nếu để trống, mạch tự động phát Wi-Fi riêng "HealingBox-S3" (http://192.168.4.1).
#define WIFI_STA_SSID      ""
#define WIFI_STA_PASSWORD  ""

#define WIFI_AP_SSID       "HealingBox-S3"
#define WIFI_AP_PASSWORD   "" // Để trống = Wi-Fi mở, hoặc điền >= 8 ký tự để đặt mật khẩu WPA2
