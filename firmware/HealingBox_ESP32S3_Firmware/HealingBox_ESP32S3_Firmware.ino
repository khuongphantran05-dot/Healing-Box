/**
 * ============================================================================
 * DỰ ÁN HEALING BOX — FIRMWARE TỔNG HỢP ESP32-S3-DevKitC-1 N16R8
 * ============================================================================
 * Tương thích phần cứng PCB thực tế (01.MODULE BRAIN.SchDoc & 1.PcbDoc):
 *  - MCU:       ESP32-S3-DevKitC-1 N16R8 (16MB Flash, 8MB Octal PSRAM)
 *  - TFT J2:    ILI9341 320x240 SPI (BL=7, RST=8, DC=9, CS=10, MOSI=11, SCK=12)
 *  - Joystick:  COM-09032 (X=GPIO1, Y=GPIO2, Nút nhấn SEL=GPIO41 INPUT_PULLUP)
 *  - Nút ENTER: Omron B3F-4050 S2 (GPIO15 INPUT_PULLUP)
 *  - Nút RESET: Omron B3F-4050 S1 (Chân phần cứng RST/EN -> Reset cả TFT & Web!)
 *
 * Tính năng song song (Dual-Engine):
 *  1. Lưu trữ & phát trực tiếp toàn bộ bộ Web Pixel từ bộ nhớ Flash ESP32-S3,
 *     đồng thời truyền tín hiệu Joystick + Nút ENTER thời gian thực sang Web
 *     (qua cả Wi-Fi SSE '/events' lẫn cáp USB-C Serial).
 *  2. Xuất hình ảnh Đồ Họa Pixel trực tiếp ra màn hình TFT ILI9341 (không nháy):
 *     - Chế độ Đồng Hồ Gấu Trúc Giờ Việt Nam (GMT+7) + Tự ẩn nút sau 5 giây.
 *     - Chế độ Game 2D Lớp Học 4 Term x 5 Môn: Gấu Trúc Cơ Bắp quật Laptop
 *       vào quái Deadline, đánh Boss Thi Cuối Kì & mở Cửa Sáng qua màn!
 *
 * Thư viện cần cài trên Arduino IDE (Library Manager):
 *  - "Adafruit GFX Library"
 *  - "Adafruit ILI9341"
 * ============================================================================
 */

#include <Arduino.h>
#include <SPI.h>
#include <WiFi.h>
#include <WebServer.h>
#include <time.h>
#include <Adafruit_GFX.h>
#include <Adafruit_ILI9341.h>

#include "pins_healing_box.h"
#include "web_assets.h"

// Kích thước màn hình TFT ngang
static const int TFT_W = 320;
static const int TFT_H = 240;

// Khởi tạo màn hình TFT ILI9341 trên bus SPI phần cứng
Adafruit_ILI9341 tft(&SPI, PIN_TFT_DC, PIN_TFT_CS, PIN_TFT_RST);
GFXcanvas16* canvas = nullptr; // Bộ đệm khung hình 16-bit chống nháy tuyệt đối

// Web Server cổng 80 + Danh sách kết nối SSE thời gian thực cho trình duyệt
WebServer server(80);
static const int MAX_SSE_CLIENTS = 4;
WiFiClient sseClients[MAX_SSE_CLIENTS];
String bootIdStr;
String ipDisplayStr = "OFFLINE";
bool ntpSynced = false;

// ============================================================================
// BẢNG MÀU RGB565 PIXEL ART CHO MÀN HÌNH TFT
// ============================================================================
static inline uint16_t rgb565(uint8_t r, uint8_t g, uint8_t b) {
  return ((r & 0xF8) << 8) | ((g & 0xFC) << 3) | (b >> 3);
}

struct ClockPalette565 {
  uint16_t bg;
  uint16_t ink;
  uint16_t muted;
  uint16_t secCol;
  uint16_t patchBorder;
  uint16_t patchFill;
  uint16_t sclera;
  uint16_t blush;
  uint16_t panelBg;
};

const ClockPalette565 PAL_PANDA = {
  rgb565(239, 234, 221), rgb565(24, 26, 34),   rgb565(95, 102, 122),
  rgb565(217, 30, 42),   rgb565(13, 15, 20),   rgb565(26, 30, 40),
  rgb565(255, 255, 255), rgb565(242, 140, 163), rgb565(252, 250, 242)
};

const ClockPalette565 PAL_OLED = {
  rgb565(9, 11, 17),     rgb565(238, 243, 251), rgb565(125, 140, 163),
  rgb565(94, 234, 212),  rgb565(62, 74, 98),    rgb565(30, 38, 54),
  rgb565(248, 250, 252), rgb565(251, 113, 133), rgb565(18, 24, 38)
};

const ClockPalette565 PAL_GAMEBOY = {
  rgb565(196, 207, 161), rgb565(19, 43, 27),   rgb565(57, 87, 66),
  rgb565(36, 71, 47),    rgb565(15, 36, 22),   rgb565(24, 52, 34),
  rgb565(220, 230, 200), rgb565(92, 122, 88),  rgb565(211, 222, 192)
};

const uint8_t SEG7_TABLE[10][7] = {
  {1,1,1,1,1,1,0}, {0,1,1,0,0,0,0}, {1,1,0,1,1,0,1}, {1,1,1,1,0,0,1}, {0,1,1,0,0,1,1},
  {1,0,1,1,0,1,1}, {1,0,1,1,1,1,1}, {1,1,1,0,0,0,0}, {1,1,1,1,1,1,1}, {1,1,1,1,0,1,1}
};

// ============================================================================
// TRẠNG THÁI JOYSTICK, NÚT NHẤN & GIAO DIỆN HỆ THỐNG
// ============================================================================
struct HardwareInput {
  int centerX = 2048;
  int centerY = 2048;
  bool dirLeft = false;
  bool dirRight = false;
  bool dirUp = false;
  bool dirDown = false;
  uint32_t lastNavRepeatMs = 0;

  bool enterRaw = false;
  bool enterStable = false;
  uint32_t enterDebounceMs = 0;

  bool selRaw = false;
  bool selStable = false;
  bool selLongHandled = false;
  uint32_t selDebounceMs = 0;
  uint32_t selPressedAtMs = 0;
} hw;

enum AppMode { MODE_CLOCK = 0, MODE_GAME = 1 };
enum GameScreen { GS_SELECTOR = 0, GS_PLAYING = 1, GS_LOST = 2, GS_GRADUATED = 3 };

struct ClockState {
  int themeIdx = 0;      // 0: Panda, 1: OLED, 2: Gameboy
  int motionIdx = 0;     // 0: Qua lai, 1: Tinh nghich, 2: Cham diu
  bool is24h = true;
  bool showDate = true;
  bool isIdle = false;
  uint32_t lastActivityMs = 0;
  int menuRow = 1;       // 0: Thanh cong cu (6 nut), 1: Nut do Che Do Game
  int menuCol = 0;       // 0..5

  float gazeX = 0.0f;
  uint32_t nextBlinkMs = 2500;
  int32_t blinkStartMs = -1;
  uint32_t nextPlayfulMs = 3000;
  float playfulTarget = 0.0f;
} clk;

// Cấu trúc dữ liệu Game 4 Term x 5 Môn trên TFT (320x240)
struct DeskRect { int16_t x, y, w, h; };
struct FoodObj  { float x, y; uint8_t kind; uint8_t val; bool active; };
struct MonsterObj {
  float x, y, vx, vy;
  uint8_t type;
  int8_t hp, maxHp;
  uint8_t radius;
  bool isBoss;
  uint32_t hurtUntilMs;
  uint32_t armorUntilMs;
  float aiTimer;
  float shootTimer;
  bool active;
};
struct PaperShot { float x, y, vx, vy; bool active; };

struct GameState {
  GameScreen screen = GS_SELECTOR;
  int selectorRow = 0;   // 0: 4 Term, 1: 5 Mon, 2: Quay ve Dong Ho
  int selTerm = 0;       // 0..3
  int selSubj = 0;       // 0..4
  int modalCol = 0;      // 0..2

  int curTerm = 0;
  int curSubj = 0;
  bool cleared[4][5];
  bool doorOpen = false;
  int score = 0;

  // Nhân vật Gấu Trúc Swinburne
  float px = 160, py = 135;
  int8_t facing = 1;
  int8_t hp = 4, maxHp = 4;
  int foodPts = 0, foodGoal = 7;
  bool isBuff = false;
  uint32_t invulnUntilMs = 0;
  uint32_t boostUntilMs = 0;
  uint32_t slowMonstersUntilMs = 0;
  uint32_t laptopSwingUntilMs = 0;
  float smackTx = 0, smackTy = 0;
  float walkPhase = 0;

  DeskRect desks[6];
  int deskCount = 0;
  FoodObj foods[7];
  MonsterObj monsters[15];
  PaperShot shots[10];
} gm;

// ============================================================================
// TRUYỀN SỰ KIỆN PHẦN CỨNG SANG WEB (SSE WI-FI + USB SERIAL)
// ============================================================================
void broadcastToWeb(const char* token) {
  // 1. Gửi qua cáp USB-C Serial (cho chế độ Web Serial trực tiếp)
  Serial.print("HB:");
  Serial.println(token);

  // 2. Đẩy tức thời qua SSE '/events' tới mọi trình duyệt đang mở Web ESP32
  for (int i = 0; i < MAX_SSE_CLIENTS; i++) {
    if (sseClients[i] && sseClients[i].connected()) {
      sseClients[i].print("data: ");
      sseClients[i].print(token);
      sseClients[i].print("\n\n");
    }
  }
}

void sendSecurityHeaders() {
  server.sendHeader("X-Content-Type-Options", "nosniff");
  server.sendHeader("X-Frame-Options", "DENY");
  server.sendHeader("Content-Security-Policy", "frame-ancestors 'none'");
  server.sendHeader("Cache-Control", "no-cache");
}

void serveGzipProgmem(const char* mime, const uint8_t* data, size_t len) {
  sendSecurityHeaders();
  server.sendHeader("Content-Encoding", "gzip");
  server.send_P(200, mime, reinterpret_cast<const char*>(data), len);
}

void handleSseSubscribe() {
  WiFiClient client = server.client();
  if (!client) return;

  client.println("HTTP/1.1 200 OK");
  client.println("Content-Type: text/event-stream");
  client.println("Cache-Control: no-cache");
  client.println("Connection: keep-alive");
  client.println("X-Content-Type-Options: nosniff");
  client.println();
  client.print("data: BOOT:");
  client.print(bootIdStr);
  client.print("\n\n");

  for (int i = 0; i < MAX_SSE_CLIENTS; i++) {
    if (!sseClients[i] || !sseClients[i].connected()) {
      sseClients[i] = client;
      return;
    }
  }
  sseClients[0].stop();
  sseClients[0] = client;
}

void setupWebServerAndWifi() {
  bootIdStr = String((uint32_t)esp_random(), HEX);

  WiFi.mode(WIFI_AP_STA);
  if (strlen(WIFI_AP_PASSWORD) >= 8) {
    WiFi.softAP(WIFI_AP_SSID, WIFI_AP_PASSWORD);
  } else {
    WiFi.softAP(WIFI_AP_SSID);
  }
  ipDisplayStr = WiFi.softAPIP().toString();

  if (strlen(WIFI_STA_SSID) > 0) {
    WiFi.begin(WIFI_STA_SSID, WIFI_STA_PASSWORD);
    uint32_t t0 = millis();
    while (WiFi.status() != WL_CONNECTED && (millis() - t0) < 6500) {
      delay(200);
    }
    if (WiFi.status() == WL_CONNECTED) {
      ipDisplayStr = WiFi.localIP().toString();
      // Đồng bộ thời gian thực chuẩn Giờ Việt Nam (UTC+7)
      configTime(7 * 3600, 0, "pool.ntp.org", "time.google.com", "time.nist.gov");
      ntpSynced = true;
    }
  }

  // Đăng ký các route GET an toàn cho bộ Web Pixel
  server.on("/", HTTP_GET, []() {
    serveGzipProgmem("text/html; charset=utf-8", ASSET_INDEX_HTML, ASSET_INDEX_HTML_LEN);
  });
  server.on("/index.html", HTTP_GET, []() {
    serveGzipProgmem("text/html; charset=utf-8", ASSET_INDEX_HTML, ASSET_INDEX_HTML_LEN);
  });
  server.on("/style.css", HTTP_GET, []() {
    serveGzipProgmem("text/css; charset=utf-8", ASSET_STYLE_CSS, ASSET_STYLE_CSS_LEN);
  });
  server.on("/script.js", HTTP_GET, []() {
    serveGzipProgmem("application/javascript; charset=utf-8", ASSET_SCRIPT_JS, ASSET_SCRIPT_JS_LEN);
  });
  server.on("/game.js", HTTP_GET, []() {
    serveGzipProgmem("application/javascript; charset=utf-8", ASSET_GAME_JS, ASSET_GAME_JS_LEN);
  });
  server.on("/esp32-bridge.js", HTTP_GET, []() {
    serveGzipProgmem("application/javascript; charset=utf-8", ASSET_BRIDGE_JS, ASSET_BRIDGE_JS_LEN);
  });
  server.on("/events", HTTP_GET, handleSseSubscribe);

  server.begin();
}

// ============================================================================
// LOGIC GAME 4 TERM x 5 MÔN TRÊN MÀN HÌNH TFT 320x240
// ============================================================================
static const int TFT_WALL_TOP = 34;
static const int TFT_DOOR_X = 278;
static const int TFT_DOOR_Y = 16;
static const int TFT_DOOR_W = 20;
static const int TFT_DOOR_H = 18;

AppMode appMode = MODE_CLOCK;

bool circleHitsDesk(float cx, float cy, float r) {
  for (int i = 0; i < gm.deskCount; i++) {
    const DeskRect& d = gm.desks[i];
    float nx = constrain(cx, (float)d.x, (float)(d.x + d.w));
    float ny = constrain(cy, (float)d.y, (float)(d.y + d.h));
    float dx = cx - nx;
    float dy = cy - ny;
    if (dx * dx + dy * dy < r * r) return true;
  }
  return false;
}

void pushOutFromDesks(float& x, float& y, float r) {
  for (int i = 0; i < gm.deskCount; i++) {
    const DeskRect& d = gm.desks[i];
    float nx = constrain(x, (float)d.x, (float)(d.x + d.w));
    float ny = constrain(y, (float)d.y, (float)(d.y + d.h));
    float dx = x - nx;
    float dy = y - ny;
    float d2 = dx * dx + dy * dy;
    if (d2 < r * r && d2 > 0.001f) {
      float dist = sqrtf(d2);
      float push = r - dist;
      x += (dx / dist) * push;
      y += (dy / dist) * push;
    }
  }
}

void spawnTftFood(int idx) {
  for (int tries = 0; tries < 25; tries++) {
    float fx = random(22, TFT_W - 22);
    float fy = random(TFT_WALL_TOP + 16, TFT_H - 16);
    if (hypot(fx - gm.px, fy - gm.py) < 32) continue;
    if (circleHitsDesk(fx, fy, 8)) continue;
    gm.foods[idx].x = fx;
    gm.foods[idx].y = fy;
    gm.foods[idx].kind = random(0, 4); // 0: Tra sua, 1: Snack, 2: Khoai, 3: Dong ho Healing
    gm.foods[idx].val = (gm.foods[idx].kind == 0 || gm.foods[idx].kind == 1) ? 2 : 1;
    gm.foods[idx].active = true;
    return;
  }
  gm.foods[idx] = {30.0f, (float)(TFT_WALL_TOP + 20), 0, 2, true};
}

void launchTftStage(int termIdx, int subjIdx) {
  gm.curTerm = termIdx;
  gm.curSubj = subjIdx;
  gm.selTerm = termIdx;
  gm.selSubj = subjIdx;
  gm.doorOpen = false;
  gm.screen = GS_PLAYING;

  bool isBoss = (subjIdx == 4);
  gm.foodGoal = 7 + termIdx * 2 + (isBoss ? 1 : subjIdx);
  int monsterCount = isBoss ? (4 + termIdx) : (5 + termIdx * 2 + subjIdx);
  if (monsterCount > 14) monsterCount = 14;
  float spdMult = 0.92f + termIdx * 0.14f + subjIdx * 0.05f;

  // Bố trí bàn ghế lớp học làm vật cản
  if (isBoss) {
    gm.deskCount = 4;
    gm.desks[0] = {46, 74, 34, 15};
    gm.desks[1] = {240, 74, 34, 15};
    gm.desks[2] = {46, 182, 34, 15};
    gm.desks[3] = {240, 182, 34, 15};
  } else {
    gm.deskCount = 6;
    gm.desks[0] = {42, 74, 34, 15};
    gm.desks[1] = {143, 72, 34, 15};
    gm.desks[2] = {244, 76, 34, 15};
    gm.desks[3] = {42, 182, 34, 15};
    gm.desks[4] = {143, 186, 34, 15};
    gm.desks[5] = {244, 182, 34, 15};
  }

  gm.px = TFT_W / 2;
  gm.py = 136;
  gm.facing = 1;
  gm.hp = 4;
  gm.foodPts = 0;
  gm.isBuff = false;
  gm.invulnUntilMs = millis() + 1400;
  gm.boostUntilMs = 0;
  gm.slowMonstersUntilMs = 0;
  gm.laptopSwingUntilMs = 0;

  for (int i = 0; i < 7; i++) gm.foods[i].active = false;
  for (int i = 0; i < 5; i++) spawnTftFood(i);
  for (int i = 0; i < 10; i++) gm.shots[i].active = false;
  for (int i = 0; i < 15; i++) gm.monsters[i].active = false;

  for (int i = 0; i < monsterCount; i++) {
    MonsterObj& m = gm.monsters[i];
    m.active = true;
    m.isBoss = false;
    m.type = i % 4;
    m.radius = 7;
    m.hp = 1;
    m.maxHp = 1;
    m.hurtUntilMs = 0;
    m.armorUntilMs = 0;
    m.aiTimer = 0.5f;
    m.x = (i % 2 == 0) ? random(24, 90) : random(TFT_W - 90, TFT_W - 24);
    m.y = random(TFT_WALL_TOP + 16, TFT_H - 20);
    float ang = (random(0, 360) * PI) / 180.0f;
    float sp = 34.0f * spdMult;
    m.vx = cosf(ang) * sp;
    m.vy = sinf(ang) * sp;
  }

  if (isBoss) {
    MonsterObj& b = gm.monsters[monsterCount];
    b.active = true;
    b.isBoss = true;
    b.type = 9;
    b.radius = 14;
    b.hp = 5 + termIdx * 2;
    b.maxHp = b.hp;
    b.x = TFT_W / 2;
    b.y = 62;
    b.vx = 30.0f * spdMult;
    b.vy = 0;
    b.hurtUntilMs = 0;
    b.armorUntilMs = 0;
    b.aiTimer = 0.7f;
    b.shootTimer = 2.2f;
  }
}

int countActiveMonsters() {
  int c = 0;
  for (int i = 0; i < 15; i++) {
    if (gm.monsters[i].active) c++;
  }
  return c;
}

void unlockTftDoor() {
  if (gm.doorOpen) return;
  gm.doorOpen = true;
  gm.cleared[gm.curTerm][gm.curSubj] = true;
  for (int i = 0; i < 7; i++) gm.foods[i].active = false;
  for (int i = 0; i < 10; i++) gm.shots[i].active = false;
}

void smackTftMonster(int idx, uint32_t nowMs) {
  MonsterObj& m = gm.monsters[idx];
  if (!m.active || nowMs < m.armorUntilMs) return;

  gm.laptopSwingUntilMs = nowMs + 280;
  gm.smackTx = m.x;
  gm.smackTy = m.y;
  gm.facing = (m.x >= gm.px) ? 1 : -1;

  m.hp -= 1;
  m.hurtUntilMs = nowMs + 200;

  if (m.hp <= 0) {
    m.active = false;
    gm.score += m.isBoss ? 500 : 100;
    if (m.isBoss) {
      for (int k = 0; k < 15; k++) gm.monsters[k].active = false;
      unlockTftDoor();
      return;
    }
    if (countActiveMonsters() == 0) {
      unlockTftDoor();
    }
  } else {
    m.armorUntilMs = nowMs + 850;
    float dx = m.x - gm.px;
    float dy = m.y - gm.py;
    float dist = hypot(dx, dy);
    if (dist < 1.0f) dist = 1.0f;
    m.x = constrain(m.x + (dx / dist) * 28.0f, 24.0f, (float)(TFT_W - 24));
    m.y = constrain(m.y + (dy / dist) * 28.0f, (float)(TFT_WALL_TOP + 18), (float)(TFT_H - 20));
    pushOutFromDesks(m.x, m.y, m.radius);
    gm.invulnUntilMs = max(gm.invulnUntilMs, nowMs + 600);
  }
}

void triggerTftAction(uint32_t nowMs) {
  if (gm.screen != GS_PLAYING) return;
  gm.px = constrain(gm.px + gm.facing * 14.0f, 16.0f, (float)(TFT_W - 16));
  pushOutFromDesks(gm.px, gm.py, gm.isBuff ? 9.0f : 7.0f);

  if (gm.isBuff && !gm.doorOpen) {
    gm.laptopSwingUntilMs = nowMs + 240;
    gm.smackTx = gm.px + gm.facing * 18.0f;
    gm.smackTy = gm.py;
    for (int i = 0; i < 15; i++) {
      if (!gm.monsters[i].active) continue;
      if (hypot(gm.monsters[i].x - gm.px, gm.monsters[i].y - gm.py) <= 30.0f + gm.monsters[i].radius) {
        smackTftMonster(i, nowMs);
      }
    }
  }
}

// ============================================================================
// XỬ LÝ ĐIỀU KHIỂN CHUNG (ĐỒNG BỘ CẢ TFT VÀ WEB QUA JOYSTICK & NÚT BẤM)
// ============================================================================
void onMenuNavigate(int dx, int dy) {
  if (appMode == MODE_CLOCK) {
    if (clk.isIdle) {
      clk.isIdle = false;
      clk.lastActivityMs = millis();
      return;
    }
    clk.lastActivityMs = millis();
    if (dy != 0) {
      clk.menuRow = (clk.menuRow == 0) ? 1 : 0;
    } else if (dx != 0) {
      if (clk.menuRow == 1) {
        clk.menuRow = 0;
      } else {
        clk.menuCol = (clk.menuCol + dx + 6) % 6;
      }
    }
    return;
  }

  // MODE_GAME Menus
  if (gm.screen == GS_SELECTOR) {
    if (dy != 0) {
      gm.selectorRow = constrain(gm.selectorRow + dy, 0, 2);
    } else if (dx != 0) {
      if (gm.selectorRow == 0) gm.selTerm = (gm.selTerm + dx + 4) % 4;
      else if (gm.selectorRow == 1) gm.selSubj = (gm.selSubj + dx + 5) % 5;
    }
  } else if (gm.screen == GS_LOST || gm.screen == GS_GRADUATED) {
    gm.modalCol = (gm.modalCol + (dx != 0 ? dx : dy) + 3) % 3;
  }
}

void onEnterPressed() {
  uint32_t nowMs = millis();
  broadcastToWeb("TAP:Enter");

  if (appMode == MODE_CLOCK) {
    if (clk.isIdle) {
      clk.isIdle = false;
      clk.lastActivityMs = nowMs;
      return;
    }
    clk.lastActivityMs = nowMs;
    if (clk.menuRow == 1) {
      appMode = MODE_GAME;
      gm.screen = GS_SELECTOR;
      gm.selectorRow = 0;
    } else {
      if (clk.menuCol == 0) clk.themeIdx = 0;
      else if (clk.menuCol == 1) clk.themeIdx = 1;
      else if (clk.menuCol == 2) clk.themeIdx = 2;
      else if (clk.menuCol == 3) clk.motionIdx = (clk.motionIdx + 1) % 3;
      else if (clk.menuCol == 4) clk.is24h = !clk.is24h;
      else if (clk.menuCol == 5) clk.isIdle = true; // Ẩn nút ngay
    }
    return;
  }

  // MODE_GAME
  if (gm.screen == GS_SELECTOR) {
    if (gm.selectorRow == 0) gm.selectorRow = 1;
    else if (gm.selectorRow == 1) launchTftStage(gm.selTerm, gm.selSubj);
    else {
      appMode = MODE_CLOCK;
      clk.isIdle = false;
      clk.lastActivityMs = nowMs;
    }
  } else if (gm.screen == GS_LOST || gm.screen == GS_GRADUATED) {
    if (gm.modalCol == 0) launchTftStage(gm.curTerm, gm.curSubj);
    else if (gm.modalCol == 1) {
      gm.screen = GS_SELECTOR;
      gm.selectorRow = 1;
    } else {
      appMode = MODE_CLOCK;
      clk.isIdle = false;
      clk.lastActivityMs = nowMs;
    }
  } else if (gm.screen == GS_PLAYING) {
    triggerTftAction(nowMs);
  }
}

void onBackOrEscapePressed() {
  broadcastToWeb("TAP:Escape");
  if (appMode == MODE_CLOCK) {
    clk.isIdle = true;
  } else if (gm.screen == GS_PLAYING || gm.screen == GS_LOST || gm.screen == GS_GRADUATED) {
    gm.screen = GS_SELECTOR;
    gm.selectorRow = 1;
  } else {
    appMode = MODE_CLOCK;
    clk.isIdle = false;
    clk.lastActivityMs = millis();
  }
}

// ============================================================================
// ĐỌC PHẦN CỨNG JOYSTICK COM-09032 (GPIO1, GPIO2, GPIO41) & NÚT ENTER (GPIO15)
// ============================================================================
void updateAxisHysteresis(int delta, bool& negFlag, bool& posFlag, const char* negCode, const char* posCode) {
  bool newNeg = negFlag ? (delta < -JOY_DEADZONE_RELEASE) : (delta < -JOY_DEADZONE_ACTIVATE);
  bool newPos = posFlag ? (delta > JOY_DEADZONE_RELEASE)  : (delta > JOY_DEADZONE_ACTIVATE);

  if (newNeg != negFlag) {
    negFlag = newNeg;
    char msg[24];
    snprintf(msg, sizeof(msg), "%s:%s", negFlag ? "KD" : "KU", negCode);
    broadcastToWeb(msg);
    if (negFlag) onMenuNavigate(strcmp(negCode, "ArrowLeft") == 0 ? -1 : 0, strcmp(negCode, "ArrowUp") == 0 ? -1 : 0);
    hw.lastNavRepeatMs = millis();
  }

  if (newPos != posFlag) {
    posFlag = newPos;
    char msg[24];
    snprintf(msg, sizeof(msg), "%s:%s", posFlag ? "KD" : "KU", posCode);
    broadcastToWeb(msg);
    if (posFlag) onMenuNavigate(strcmp(posCode, "ArrowRight") == 0 ? 1 : 0, strcmp(posCode, "ArrowDown") == 0 ? 1 : 0);
    hw.lastNavRepeatMs = millis();
  }
}

void pollHardwareInputs() {
  uint32_t nowMs = millis();

  // 1. Đọc ADC Joystick X (GPIO1) & Y (GPIO2)
  int rawX = analogRead(PIN_JOY_X);
  int rawY = analogRead(PIN_JOY_Y);
  int dx = rawX - hw.centerX;
  int dy = rawY - hw.centerY;
  if (INVERT_JOY_X) dx = -dx;
  if (INVERT_JOY_Y) dy = -dy;

  updateAxisHysteresis(dx, hw.dirLeft, hw.dirRight, "ArrowLeft", "ArrowRight");
  updateAxisHysteresis(dy, hw.dirUp, hw.dirDown, "ArrowUp", "ArrowDown");

  // Tự động lặp bước di chuyển menu khi gạt giữ Joystick
  bool inMenu = (appMode == MODE_CLOCK) || (gm.screen != GS_PLAYING);
  if (inMenu && (hw.dirLeft || hw.dirRight || hw.dirUp || hw.dirDown)) {
    if (nowMs - hw.lastNavRepeatMs >= 230) {
      hw.lastNavRepeatMs = nowMs;
      int stepX = hw.dirLeft ? -1 : (hw.dirRight ? 1 : 0);
      int stepY = hw.dirUp ? -1 : (hw.dirDown ? 1 : 0);
      onMenuNavigate(stepX, stepY);
      if (stepX < 0) broadcastToWeb("TAP:ArrowLeft");
      else if (stepX > 0) broadcastToWeb("TAP:ArrowRight");
      else if (stepY < 0) broadcastToWeb("TAP:ArrowUp");
      else if (stepY > 0) broadcastToWeb("TAP:ArrowDown");
    }
  }

  // 2. Đọc Nút ENTER S2 (GPIO15, Active-LOW)
  bool curEnter = (digitalRead(PIN_BTN_ENTER) == LOW);
  if (curEnter != hw.enterRaw) {
    hw.enterRaw = curEnter;
    hw.enterDebounceMs = nowMs;
  }
  if ((nowMs - hw.enterDebounceMs) >= 25 && hw.enterStable != hw.enterRaw) {
    hw.enterStable = hw.enterRaw;
    if (hw.enterStable) {
      onEnterPressed();
    }
  }

  // 3. Đọc Nút nhấn xuống Joystick SEL (GPIO41, Active-LOW)
  // Nhấn nhanh = Đập Laptop / Đánh thức; Giữ 0.65s = Quay lại (ESC)
  bool curSel = (digitalRead(PIN_JOY_SEL) == LOW);
  if (curSel != hw.selRaw) {
    hw.selRaw = curSel;
    hw.selDebounceMs = nowMs;
  }
  if ((nowMs - hw.selDebounceMs) >= 25 && hw.selStable != hw.selRaw) {
    hw.selStable = hw.selRaw;
    if (hw.selStable) {
      hw.selPressedAtMs = nowMs;
      hw.selLongHandled = false;
    } else if (!hw.selLongHandled) {
      broadcastToWeb("TAP:Space");
      if (appMode == MODE_CLOCK) {
        clk.isIdle = false;
        clk.lastActivityMs = nowMs;
      } else if (gm.screen == GS_PLAYING) {
        triggerTftAction(nowMs);
      } else {
        onEnterPressed();
      }
    }
  }
  if (hw.selStable && !hw.selLongHandled && (nowMs - hw.selPressedAtMs >= 650)) {
    hw.selLongHandled = true;
    onBackOrEscapePressed();
  }
}

// ============================================================================
// CẬP NHẬT VẬT LÝ GAME LỚP HỌC TRÊN TFT
// ============================================================================
void updateTftGame(float dt, uint32_t nowMs) {
  if (gm.screen != GS_PLAYING) return;

  float ix = (hw.dirRight ? 1.0f : 0.0f) - (hw.dirLeft ? 1.0f : 0.0f);
  float iy = (hw.dirDown ? 1.0f : 0.0f) - (hw.dirUp ? 1.0f : 0.0f);
  if (ix != 0 && iy != 0) {
    ix *= 0.7071f;
    iy *= 0.7071f;
  }
  if (ix != 0) gm.facing = (ix > 0) ? 1 : -1;

  float spd = (gm.isBuff ? 82.0f : 68.0f) * ((nowMs < gm.boostUntilMs) ? 1.25f : 1.0f);
  gm.px += ix * spd * dt;
  gm.py += iy * spd * dt;

  float footR = gm.isBuff ? 9.0f : 7.0f;
  bool nearDoor = fabsf(gm.px - (TFT_DOOR_X + TFT_DOOR_W / 2)) <= 15.0f;
  float minY = (gm.doorOpen && nearDoor) ? (TFT_WALL_TOP - 4) : (TFT_WALL_TOP + footR);

  gm.px = constrain(gm.px, 12.0f + footR, (float)(TFT_W - 12) - footR);
  gm.py = constrain(gm.py, minY, (float)(TFT_H - 10) - footR);
  pushOutFromDesks(gm.px, gm.py, footR);

  if (ix != 0 || iy != 0) gm.walkPhase += dt * 12.0f;

  // Kiểm tra bước qua Cửa Lớp Phát Sáng sang màn tiếp theo!
  if (gm.doorOpen && nearDoor && gm.py <= TFT_WALL_TOP + 12) {
    if (gm.curTerm == 3 && gm.curSubj == 4) {
      gm.screen = GS_GRADUATED;
      gm.modalCol = 1;
    } else if (gm.curSubj < 4) {
      launchTftStage(gm.curTerm, gm.curSubj + 1);
    } else {
      launchTftStage(gm.curTerm + 1, 0);
    }
    return;
  }

  // Thu thập Trà Sữa, Đồ Ăn Vặt & Đồng Hồ Healing
  if (!gm.doorOpen) {
    int activeFoods = 0;
    for (int i = 0; i < 7; i++) {
      if (!gm.foods[i].active) continue;
      activeFoods++;
      if (hypot(gm.foods[i].x - gm.px, gm.foods[i].y - gm.py) <= (gm.isBuff ? 15.0f : 11.0f)) {
        gm.foodPts += gm.foods[i].val;
        gm.score += gm.foods[i].val * 15;
        if (gm.foods[i].kind == 0) gm.boostUntilMs = nowMs + 3200;
        if (gm.foods[i].kind == 3) {
          if (gm.hp < gm.maxHp) gm.hp++;
          gm.slowMonstersUntilMs = nowMs + 3000;
        }
        gm.foods[i].active = false;
        if (!gm.isBuff && gm.foodPts >= gm.foodGoal) {
          gm.isBuff = true;
          gm.invulnUntilMs = nowMs + 1000;
        }
      }
    }
    if (activeFoods < (gm.isBuff ? 3 : 5)) {
      for (int i = 0; i < 7; i++) {
        if (!gm.foods[i].active) {
          spawnTftFood(i);
          break;
        }
      }
    }
  }

  // Đạn Đề Thi của Boss
  for (int i = 0; i < 10; i++) {
    if (!gm.shots[i].active) continue;
    gm.shots[i].x += gm.shots[i].vx * dt;
    gm.shots[i].y += gm.shots[i].vy * dt;
    if (gm.shots[i].x < 10 || gm.shots[i].x > TFT_W - 10 ||
        gm.shots[i].y < TFT_WALL_TOP || gm.shots[i].y > TFT_H - 8 ||
        circleHitsDesk(gm.shots[i].x, gm.shots[i].y, 3)) {
      gm.shots[i].active = false;
      continue;
    }
    if (nowMs >= gm.invulnUntilMs && hypot(gm.shots[i].x - gm.px, gm.shots[i].y - gm.py) < 9.0f) {
      gm.shots[i].active = false;
      gm.hp--;
      gm.invulnUntilMs = nowMs + 1300;
      if (gm.hp <= 0) {
        gm.screen = GS_LOST;
        gm.modalCol = 0;
        return;
      }
    }
  }

  // AI Quái Deadline & Boss Thi Cuối Kì
  float slowMul = (nowMs < gm.slowMonstersUntilMs) ? 0.42f : 1.0f;
  for (int i = 0; i < 15; i++) {
    MonsterObj& m = gm.monsters[i];
    if (!m.active) continue;

    if (m.isBoss) {
      m.shootTimer -= dt * slowMul;
      if (m.shootTimer <= 0) {
        m.shootTimer = 2.4f - gm.curTerm * 0.25f;
        float baseA = atan2f(gm.py - m.y, gm.px - m.x);
        int fired = 0;
        for (int s = 0; s < 10 && fired < 5; s++) {
          if (!gm.shots[s].active) {
            float a = baseA + fired * (2.0f * PI / 5.0f);
            gm.shots[s] = {m.x, m.y, cosf(a) * 65.0f, sinf(a) * 65.0f, true};
            fired++;
          }
        }
      }
    }

    m.aiTimer -= dt;
    float dx = gm.px - m.x;
    float dy = gm.py - m.y;
    float dist = hypot(dx, dy);
    if (dist < 1.0f) dist = 1.0f;

    if (m.aiTimer <= 0) {
      m.aiTimer = 0.4f + (random(0, 45) / 100.0f);
      float sp = hypot(m.vx, m.vy);
      if (sp < 20.0f) sp = 34.0f;
      float ang;
      if (gm.isBuff && !m.isBoss && dist < 120.0f) {
        ang = atan2f(-dy, -dx) + (random(-40, 40) / 100.0f);
      } else if (dist < 150.0f || m.isBoss) {
        ang = atan2f(dy, dx) + (random(-30, 30) / 100.0f);
      } else {
        ang = (random(0, 360) * PI) / 180.0f;
      }
      m.vx = cosf(ang) * sp;
      m.vy = sinf(ang) * sp;
    }

    m.x += m.vx * slowMul * dt;
    m.y += m.vy * slowMul * dt;

    if (m.x < 12 + m.radius) { m.x = 12 + m.radius; m.vx = fabsf(m.vx); }
    if (m.x > TFT_W - 12 - m.radius) { m.x = TFT_W - 12 - m.radius; m.vx = -fabsf(m.vx); }
    if (m.y < TFT_WALL_TOP + m.radius) { m.y = TFT_WALL_TOP + m.radius; m.vy = fabsf(m.vy); }
    if (m.y > TFT_H - 10 - m.radius) { m.y = TFT_H - 10 - m.radius; m.vy = -fabsf(m.vy); }

    float prevX = m.x, prevY = m.y;
    pushOutFromDesks(m.x, m.y, m.radius);
    if (fabsf(m.x - prevX) > 0.2f || fabsf(m.y - prevY) > 0.2f) {
      float t = m.vx; m.vx = -m.vy; m.vy = t;
    }

    if (hypot(m.x - gm.px, m.y - gm.py) < (gm.isBuff ? 12.0f : 8.0f) + m.radius) {
      if (gm.isBuff) {
        smackTftMonster(i, nowMs);
      } else if (nowMs >= gm.invulnUntilMs) {
        gm.hp--;
        gm.invulnUntilMs = nowMs + 1400;
        if (gm.hp <= 0) {
          gm.screen = GS_LOST;
          gm.modalCol = 0;
          return;
        }
      }
    }
  }
}

// ============================================================================
// BỘ VẼ ĐỒ HỌA PIXEL ART LÊN KHUNG ĐỆM TFT 320x240
// ============================================================================
void draw7SegDigitTft(int digit, int ox, int oy, int scale, uint16_t col, uint16_t ghostCol) {
  const int8_t rects[7][4] = {
    {1,0,5,2}, {5,1,2,4}, {5,7,2,4}, {1,10,5,2}, {0,7,2,4}, {0,1,2,4}, {1,5,5,2}
  };
  int d = constrain(digit, 0, 9);
  for (int s = 0; s < 7; s++) {
    uint16_t c = SEG7_TABLE[d][s] ? col : ghostCol;
    canvas->fillRect(
      ox + rects[s][0] * scale,
      oy + rects[s][1] * scale,
      rects[s][2] * scale,
      rects[s][3] * scale,
      c
    );
  }
}

void drawPandaEyeTft(int side, int cx, int cy, int scDx, int puDx, int blinkStep, const ClockPalette565& pal) {
  float tilt = (side == 0 ? 25.0f : -25.0f) * (PI / 180.0f);
  float cosA = cosf(tilt);
  float sinA = sinf(tilt);
  const int S = 3; // Mỗi điểm ảnh logic = khối vuông 3x3 sắc nét trên TFT!

  for (int py = -14; py <= 14; py++) {
    for (int px = -14; px <= 14; px++) {
      float lx = px * cosA + py * sinA;
      float ly = -px * sinA + py * cosA;
      float rx = 9.2f + max(-1.8f, ly * 0.14f);
      float ry = 11.6f;
      float dist = (lx * lx) / (rx * rx) + (ly * ly) / (ry * ry);
      if (dist <= 1.0f) {
        uint16_t col = (dist > 0.83f) ? pal.patchBorder : pal.patchFill;
        canvas->fillRect(cx + px * S, cy + py * S, S, S, col);
      }
    }
  }

  int ex = cx + (side == 0 ? S : -S) + scDx * S;
  int ey = cy;

  if (blinkStep >= 2) {
    canvas->fillRect(ex - 4 * S, ey, 9 * S, S, pal.sclera);
    return;
  }

  float rxS = 4.8f;
  float ryS = (blinkStep == 1) ? 2.6f : 5.4f;
  for (int oy = -6; oy <= 6; oy++) {
    for (int ox = -5; ox <= 5; ox++) {
      if ((ox * ox) / (rxS * rxS) + (oy * oy) / (ryS * ryS) > 1.0f) continue;
      int pdx = ox - puDx;
      int pdy = oy;
      float pDist = (pdx * pdx) / 9.5f + (pdy * pdy) / 10.5f;
      uint16_t c = pal.sclera;
      if (pDist <= 1.0f) {
        if ((pdx == -1 || pdx == -2) && (pdy == -1 || pdy == -2)) c = rgb565(255, 255, 255);
        else if (pdx == 1 && pdy == 1) c = rgb565(255, 255, 255);
        else c = rgb565(8, 10, 15);
      }
      canvas->fillRect(ex + ox * S, ey + oy * S, S, S, c);
    }
  }
}

void renderClockModeTft(uint32_t nowMs) {
  // Tự động ẩn toàn bộ nút sau đúng 5000ms không thao tác!
  if (!clk.isIdle && (nowMs - clk.lastActivityMs >= 5000)) {
    clk.isIdle = true;
  }

  const ClockPalette565& pal = (clk.themeIdx == 1) ? PAL_OLED : ((clk.themeIdx == 2) ? PAL_GAMEBOY : PAL_PANDA);
  canvas->fillScreen(pal.bg);

  // Hoạt ảnh mắt Gấu Trúc liếc qua lại + chớp mắt
  float targetX = 0.0f;
  if (clk.motionIdx == 0) {
    targetX = sinf((nowMs / 3600.0f) * 2.0f * PI);
  } else if (clk.motionIdx == 1) {
    if (nowMs >= clk.nextPlayfulMs) {
      clk.playfulTarget = (random(-10, 11)) / 10.0f;
      clk.nextPlayfulMs = nowMs + random(900, 2100);
    }
    targetX = clk.playfulTarget;
  } else {
    targetX = sinf((nowMs / 6500.0f) * 2.0f * PI) * 0.65f;
  }
  clk.gazeX += (targetX - clk.gazeX) * 0.14f;

  if (clk.blinkStartMs < 0 && nowMs >= clk.nextBlinkMs) clk.blinkStartMs = nowMs;
  int blinkStep = 0;
  if (clk.blinkStartMs >= 0) {
    float bp = (nowMs - clk.blinkStartMs) / 200.0f;
    if (bp >= 1.0f) {
      clk.blinkStartMs = -1;
      clk.nextBlinkMs = nowMs + random(3200, 5800);
    } else {
      blinkStep = (bp < 0.3f || bp > 0.7f) ? 1 : 2;
    }
  }

  int eyeY = clk.isIdle ? 76 : 64;
  int patchDx = roundf(clk.gazeX * 2.0f);
  int scDx = roundf(clk.gazeX * 2.5f);
  int puDx = roundf(clk.gazeX * 2.0f);

  // Má hồng pixel + Cặp mắt Gấu Trúc
  canvas->fillRect(58 + patchDx * 2, eyeY + 34, 15, 6, pal.blush);
  canvas->fillRect(247 + patchDx * 2, eyeY + 34, 15, 6, pal.blush);
  drawPandaEyeTft(0, 108 + patchDx * 3, eyeY, scDx, puDx, blinkStep, pal);
  drawPandaEyeTft(1, 212 + patchDx * 3, eyeY, scDx, puDx, blinkStep, pal);

  // Lấy giờ thực Việt Nam (GMT+7)
  struct tm ti;
  int hh = 12, mm = 0, ss = 0, dd = 26, mo = 11, yr = 2026;
  if (getLocalTime(&ti, 5)) {
    hh = ti.tm_hour; mm = ti.tm_min; ss = ti.tm_sec;
    dd = ti.tm_mday; mo = ti.tm_mon + 1; yr = ti.tm_year + 1900;
  } else {
    uint32_t upSec = nowMs / 1000;
    hh = (upSec / 3600) % 24;
    mm = (upSec / 60) % 60;
    ss = upSec % 60;
  }
  if (!clk.is24h) {
    hh = hh % 12;
    if (hh == 0) hh = 12;
  }

  int clkY = clk.isIdle ? 132 : 114;
  uint16_t ghost = (clk.themeIdx == 1) ? rgb565(22, 28, 42) : rgb565(214, 208, 194);
  const int SC = 4; // 7*4 = 28px rộng mỗi chữ số
  int startX = 34;

  draw7SegDigitTft(hh / 10, startX,       clkY, SC, pal.ink, ghost);
  draw7SegDigitTft(hh % 10, startX + 34,  clkY, SC, pal.ink, ghost);
  if ((nowMs % 1000) < 650) {
    canvas->fillRect(startX + 70, clkY + 12, 6, 6, pal.ink);
    canvas->fillRect(startX + 70, clkY + 30, 6, 6, pal.ink);
  }
  draw7SegDigitTft(mm / 10, startX + 84,  clkY, SC, pal.ink, ghost);
  draw7SegDigitTft(mm % 10, startX + 118, clkY, SC, pal.ink, ghost);
  if ((nowMs % 1000) < 650) {
    canvas->fillRect(startX + 154, clkY + 12, 6, 6, pal.ink);
    canvas->fillRect(startX + 154, clkY + 30, 6, 6, pal.ink);
  }
  draw7SegDigitTft(ss / 10, startX + 168, clkY, SC, pal.secCol, ghost);
  draw7SegDigitTft(ss % 10, startX + 202, clkY, SC, pal.secCol, ghost);

  canvas->setTextSize(1);
  canvas->setTextColor(pal.muted);
  if (clk.showDate) {
    char dateBuf[40];
    snprintf(dateBuf, sizeof(dateBuf), "%02d/%02d/%04d - GIO VIET NAM GMT+7", dd, mo, yr);
    canvas->setCursor(66, clkY + 54);
    canvas->print(dateBuf);
  }

  // Nếu đang ở chế độ Màn Hình Hoàn Chỉnh (đã quá 5 giây không chạm nút) -> Ẩn sạch menu!
  if (clk.isIdle) return;

  // Thanh trạng thái trên cùng (kèm IP để mở Web + Thanh đếm ngược 5s)
  canvas->fillRect(6, 4, 176, 14, pal.panelBg);
  canvas->drawRect(6, 4, 176, 14, pal.ink);
  canvas->setTextColor(pal.ink);
  canvas->setCursor(11, 7);
  canvas->print("WEB: ");
  canvas->print(ipDisplayStr);

  float remRatio = max(0.0f, (5000.0f - (nowMs - clk.lastActivityMs)) / 5000.0f);
  canvas->fillRect(216, 4, 98, 14, pal.panelBg);
  canvas->drawRect(216, 4, 98, 14, pal.ink);
  int bars = ceilf(remRatio * 10.0f);
  for (int b = 0; b < 10; b++) {
    canvas->fillRect(221 + b * 9, 7, 6, 8, (b < bars) ? pal.secCol : ghost);
  }

  // Hàng 0: Thanh nút cài đặt đồng hồ
  const char* labels[6] = {"TRANG", "OLED", "XANH", "MAT", clk.is24h ? "24H" : "12H", "AN"};
  int bx = 8;
  for (int i = 0; i < 6; i++) {
    int bw = 49;
    bool focused = (clk.menuRow == 0 && clk.menuCol == i);
    canvas->fillRect(bx, 186, bw, 18, focused ? rgb565(24, 26, 34) : pal.panelBg);
    canvas->drawRect(bx, 186, bw, 18, focused ? rgb565(255, 209, 102) : pal.ink);
    if (focused) canvas->drawRect(bx - 1, 185, bw + 2, 20, rgb565(217, 30, 42));
    canvas->setTextColor(focused ? rgb565(255, 209, 102) : pal.ink);
    canvas->setCursor(bx + 8, 191);
    canvas->print(labels[i]);
    bx += bw + 2;
  }

  // Hàng 1: Nút Đỏ To "CHẾ ĐỘ GAME" ngay bên dưới thanh menu!
  bool gameBtnFocus = (clk.menuRow == 1);
  canvas->fillRect(16, 209, 288, 25, rgb565(217, 30, 42));
  canvas->drawRect(16, 209, 288, 25, gameBtnFocus ? rgb565(255, 209, 102) : rgb565(20, 22, 31));
  if (gameBtnFocus) {
    canvas->drawRect(14, 207, 292, 29, rgb565(255, 209, 102));
  }
  canvas->setTextColor(rgb565(255, 255, 255));
  canvas->setCursor(44, 218);
  canvas->print(gameBtnFocus ? ">> CHE DO GAME: VUOT 4 TERM <<" : "CHE DO GAME: VUOT 4 TERM");
}

void renderGameModeTft(uint32_t nowMs) {
  if (gm.screen == GS_SELECTOR) {
    canvas->fillScreen(rgb565(18, 24, 38));
    canvas->setTextSize(1);
    canvas->setTextColor(rgb565(255, 209, 102));
    canvas->setCursor(52, 8);
    canvas->print("SWINBURNE // CHON TERM & MON");

    // 4 Thẻ TERM (Hàng 0)
    for (int t = 0; t < 4; t++) {
      int tx = 8 + t * 77;
      bool sel = (t == gm.selTerm);
      bool foc = (gm.selectorRow == 0 && sel);
      canvas->fillRect(tx, 26, 73, 42, sel ? rgb565(190, 24, 35) : rgb565(32, 42, 68));
      canvas->drawRect(tx, 26, 73, 42, foc ? rgb565(255, 209, 102) : rgb565(148, 163, 184));
      if (foc) canvas->drawRect(tx - 1, 25, 75, 44, rgb565(255, 209, 102));

      canvas->setTextColor(rgb565(255, 255, 255));
      canvas->setCursor(tx + 8, 34);
      canvas->print("TERM ");
      canvas->print(t + 1);

      int clr = 0;
      for (int s = 0; s < 5; s++) if (gm.cleared[t][s]) clr++;
      canvas->setTextColor(rgb565(255, 209, 102));
      canvas->setCursor(tx + 8, 50);
      canvas->print("Qua: ");
      canvas->print(clr);
      canvas->print("/5");
    }

    // 5 Thẻ MÔN 1..MÔN 5 (Hàng 1 — Không ghi tên môn riêng)
    canvas->setTextColor(rgb565(94, 234, 212));
    canvas->setCursor(10, 78);
    canvas->print("CHON MON (JOYSTICK + ENTER):");

    for (int s = 0; s < 5; s++) {
      int sx = 8 + s * 61;
      bool isBoss = (s == 4);
      bool foc = (gm.selectorRow == 1 && s == gm.selSubj);
      bool done = gm.cleared[gm.selTerm][s];

      uint16_t bg = isBoss ? rgb565(58, 18, 28) : rgb565(15, 22, 38);
      uint16_t bd = foc ? rgb565(255, 209, 102) : (done ? rgb565(74, 222, 128) : rgb565(56, 189, 248));
      canvas->fillRect(sx, 94, 58, 92, bg);
      canvas->drawRect(sx, 94, 58, 92, bd);
      if (foc) canvas->drawRect(sx - 1, 93, 60, 94, rgb565(255, 209, 102));

      canvas->setTextColor(rgb565(255, 255, 255));
      canvas->setCursor(sx + 6, 106);
      canvas->print("MON ");
      canvas->print(s + 1);

      canvas->setTextColor(isBoss ? rgb565(255, 107, 107) : rgb565(148, 163, 184));
      canvas->setCursor(sx + 6, 128);
      canvas->print(isBoss ? "BOSS" : (done ? "DA QUA" : "VAO LOP"));
      if (isBoss) {
        canvas->setCursor(sx + 6, 142);
        canvas->print("CUOI KI");
      }
    }

    // Hàng 2: Nút Quay Về Đồng Hồ
    bool backFoc = (gm.selectorRow == 2);
    canvas->fillRect(70, 202, 180, 24, backFoc ? rgb565(217, 30, 42) : rgb565(39, 48, 74));
    canvas->drawRect(70, 202, 180, 24, backFoc ? rgb565(255, 209, 102) : rgb565(248, 250, 252));
    canvas->setTextColor(rgb565(255, 255, 255));
    canvas->setCursor(98, 210);
    canvas->print("QUAY VE DONG HO");
    return;
  }

  // === VẼ LỚP HỌC 2D PIXEL ===
  canvas->fillScreen(rgb565(218, 204, 182));
  for (int y = TFT_WALL_TOP; y < TFT_H; y += 16) {
    for (int x = 0; x < TFT_W; x += 16) {
      if (((x / 16) + (y / 16)) % 2 == 0) {
        canvas->fillRect(x, y, 16, 16, rgb565(206, 190, 166));
      }
    }
  }

  // Thanh HUD trên cùng (0..14) + Tường bảng lớp (14..34)
  canvas->fillRect(0, 0, TFT_W, 14, rgb565(20, 26, 42));
  canvas->setTextSize(1);
  canvas->setTextColor(rgb565(255, 209, 102));
  canvas->setCursor(4, 3);
  canvas->print("T"); canvas->print(gm.curTerm + 1);
  canvas->print("-M"); canvas->print(gm.curSubj + 1);

  canvas->setTextColor(rgb565(255, 77, 109));
  canvas->setCursor(52, 3);
  canvas->print("HP:"); canvas->print((int)gm.hp);

  canvas->setTextColor(gm.isBuff ? rgb565(74, 222, 128) : rgb565(255, 255, 255));
  canvas->setCursor(92, 3);
  if (gm.doorOpen) {
    canvas->print("VAO CUA SANG! ->");
  } else if (gm.isBuff) {
    canvas->print("CO BAP! QUAT LAPTOP!");
  } else {
    canvas->print("AN: ");
    canvas->print(gm.foodPts);
    canvas->print("/");
    canvas->print(gm.foodGoal);
  }

  canvas->setTextColor(rgb565(94, 234, 212));
  canvas->setCursor(238, 3);
  canvas->print("QUAI:");
  canvas->print(countActiveMonsters());

  // Tường trước lớp + Bảng xanh + Cửa Lớp Học góc trên phải!
  canvas->fillRect(0, 14, TFT_W, 20, rgb565(58, 50, 66));
  canvas->fillRect(72, 16, 176, 15, gm.doorOpen ? rgb565(20, 83, 45) : ((gm.curSubj == 4) ? rgb565(90, 18, 28) : rgb565(24, 66, 52)));
  canvas->drawRect(72, 16, 176, 15, rgb565(130, 82, 46));
  canvas->setTextColor(rgb565(254, 240, 138));
  canvas->setCursor(96, 20);
  if (gm.doorOpen) canvas->print("CUA MO! QUA MAN! ->");
  else if (gm.curSubj == 4) canvas->print("BOSS THI CUOI KI");
  else {
    canvas->print("TERM "); canvas->print(gm.curTerm + 1);
    canvas->print(" - MON "); canvas->print(gm.curSubj + 1);
  }

  // Vẽ Cửa Lớp (Đóng khi đang đánh, Phát sáng rực rỡ khi xong màn!)
  if (!gm.doorOpen) {
    canvas->fillRect(TFT_DOOR_X, TFT_DOOR_Y, TFT_DOOR_W, TFT_DOOR_H, rgb565(140, 88, 50));
    canvas->drawRect(TFT_DOOR_X, TFT_DOOR_Y, TFT_DOOR_W, TFT_DOOR_H, rgb565(36, 20, 9));
    canvas->fillRect(TFT_DOOR_X + 4, TFT_DOOR_Y + 3, 12, 6, rgb565(186, 230, 253));
  } else {
    canvas->fillRect(TFT_DOOR_X - 3, TFT_DOOR_Y - 1, TFT_DOOR_W + 6, TFT_DOOR_H + 14, rgb565(253, 224, 71));
    canvas->fillRect(TFT_DOOR_X + 2, TFT_DOOR_Y + 2, TFT_DOOR_W - 4, TFT_DOOR_H - 2, rgb565(255, 255, 255));
    canvas->fillRect(TFT_DOOR_X + 5, TFT_DOOR_Y + 5, TFT_DOOR_W - 10, TFT_DOOR_H - 5, rgb565(94, 234, 212));
  }

  // Vẽ Bàn Ghế Lớp Học (Vật cản)
  for (int i = 0; i < gm.deskCount; i++) {
    const DeskRect& d = gm.desks[i];
    canvas->fillRect(d.x + 4, d.y - 4, 8, 4, rgb565(217, 30, 42));
    canvas->fillRect(d.x + d.w - 12, d.y - 4, 8, 4, rgb565(217, 30, 42));
    canvas->fillRect(d.x, d.y, d.w, d.h, rgb565(184, 125, 75));
    canvas->drawRect(d.x, d.y, d.w, d.h, rgb565(42, 24, 12));
  }

  // Vẽ Trà Sữa, Đồ Ăn Vặt & Đồng Hồ Healing
  for (int i = 0; i < 7; i++) {
    if (!gm.foods[i].active) continue;
    int fx = roundf(gm.foods[i].x);
    int fy = roundf(gm.foods[i].y);
    if (gm.foods[i].kind == 0) {
      canvas->fillRect(fx - 4, fy - 5, 8, 10, rgb565(243, 207, 164));
      canvas->fillRect(fx - 4, fy - 6, 8, 2, rgb565(255, 255, 255));
      canvas->fillRect(fx, fy - 9, 2, 3, rgb565(255, 77, 109));
    } else if (gm.foods[i].kind == 3) {
      canvas->fillCircle(fx, fy, 6, rgb565(16, 185, 129));
      canvas->fillCircle(fx, fy, 4, rgb565(236, 253, 245));
    } else {
      canvas->fillRect(fx - 4, fy - 4, 9, 9, rgb565(239, 68, 68));
      canvas->fillRect(fx - 3, fy - 7, 7, 3, rgb565(250, 204, 21));
    }
  }

  // Vẽ Quái Vật Deadline & Boss Thi Cuối Kì
  for (int i = 0; i < 15; i++) {
    MonsterObj& m = gm.monsters[i];
    if (!m.active) continue;
    int mx = roundf(m.x);
    int my = roundf(m.y);
    bool flash = (nowMs < m.hurtUntilMs);

    if (m.isBoss) {
      uint16_t bc = flash ? rgb565(255, 255, 255) : (gm.isBuff ? rgb565(124, 58, 237) : rgb565(185, 28, 28));
      canvas->fillRect(mx - 14, my - 13, 28, 26, bc);
      canvas->fillRect(mx - 12, my - 5, 24, 16, rgb565(255, 241, 242));
      canvas->fillRect(mx - 16, my - 17, 32, 4, rgb565(15, 23, 42));
      canvas->fillRect(mx - 8, my - 2, 4, 4, rgb565(15, 23, 42));
      canvas->fillRect(mx + 4, my - 2, 4, 4, rgb565(15, 23, 42));
      // Thanh máu Boss
      canvas->fillRect(mx - 14, my - 22, 28, 3, rgb565(15, 23, 42));
      canvas->fillRect(mx - 14, my - 22, (28 * m.hp) / m.maxHp, 3, rgb565(239, 68, 68));
    } else {
      uint16_t mc = flash ? rgb565(255, 255, 255) : (gm.isBuff ? rgb565(56, 189, 248) : rgb565(225, 29, 72));
      canvas->fillRect(mx - 7, my - 7, 14, 14, mc);
      canvas->drawRect(mx - 7, my - 7, 14, 14, rgb565(15, 23, 42));
      canvas->fillRect(mx - 4, my - 2, 2, 2, rgb565(255, 255, 255));
      canvas->fillRect(mx + 2, my - 2, 2, 2, rgb565(255, 255, 255));
    }
  }

  for (int i = 0; i < 10; i++) {
    if (gm.shots[i].active) {
      canvas->fillRect(roundf(gm.shots[i].x) - 3, roundf(gm.shots[i].y) - 3, 6, 7, rgb565(255, 255, 255));
      canvas->drawRect(roundf(gm.shots[i].x) - 3, roundf(gm.shots[i].y) - 3, 6, 7, rgb565(220, 38, 38));
    }
  }

  // Vẽ Gấu Trúc Đồng Phục Đỏ Swinburne (Sinh viên -> Gấu Cơ Bắp cầm Laptop!)
  bool blinkInv = (nowMs < gm.invulnUntilMs) && ((nowMs / 80) % 2 == 1);
  if (!blinkInv) {
    int px = roundf(gm.px);
    int py = roundf(gm.py);
    if (!gm.isBuff) {
      canvas->fillRect(px - 6, py + 5, 4, 4, rgb565(15, 18, 25));
      canvas->fillRect(px + 2, py + 5, 4, 4, rgb565(15, 18, 25));
      canvas->fillRect(px - 7, py - 2, 14, 8, rgb565(220, 30, 40)); // Áo đỏ Swinburne
      canvas->fillRect(px - 2, py - 2, 4, 2, rgb565(255, 255, 255));
      canvas->fillRect(px - 8, py - 13, 4, 4, rgb565(15, 18, 25));
      canvas->fillRect(px + 4, py - 13, 4, 4, rgb565(15, 18, 25));
      canvas->fillRect(px - 7, py - 10, 14, 8, rgb565(255, 255, 255));
      canvas->fillRect(px - 5, py - 8, 3, 3, rgb565(15, 18, 25));
      canvas->fillRect(px + 2, py - 8, 3, 3, rgb565(15, 18, 25));
    } else {
      // GẤU TRÚC CƠ BẮP VẠM VỠ + CẦM LAPTOP!
      canvas->fillRect(px - 10, py + 6, 6, 6, rgb565(15, 18, 25));
      canvas->fillRect(px + 4, py + 6, 6, 6, rgb565(15, 18, 25));
      // Ngực rộng cơ bắp áo đỏ Swinburne + hai bắp tay cuồn cuộn
      canvas->fillRect(px - 12, py - 6, 24, 13, rgb565(220, 30, 40));
      canvas->fillRect(px - 18, py - 7, 6, 9, rgb565(25, 30, 45));
      canvas->fillRect(px + 12, py - 7, 6, 9, rgb565(25, 30, 45));
      // Đầu gấu đeo băng đô đỏ chiến binh
      canvas->fillRect(px - 9, py - 18, 4, 4, rgb565(15, 18, 25));
      canvas->fillRect(px + 5, py - 18, 4, 4, rgb565(15, 18, 25));
      canvas->fillRect(px - 8, py - 15, 16, 10, rgb565(255, 255, 255));
      canvas->fillRect(px - 8, py - 14, 16, 2, rgb565(220, 30, 40));
      canvas->fillRect(px - 6, py - 11, 4, 3, rgb565(15, 18, 25));
      canvas->fillRect(px + 2, py - 11, 4, 3, rgb565(15, 18, 25));
      // Laptop bạc cầm bên tay
      int lx = px + gm.facing * 15;
      canvas->fillRect(lx - 5, py - 12, 10, 7, rgb565(203, 213, 225));
      canvas->fillRect(lx - 3, py - 10, 6, 4, rgb565(56, 189, 248));
    }
  }

  // Hiệu ứng Vung Laptop Quật Chấn Động vào Deadline!
  if (nowMs < gm.laptopSwingUntilMs) {
    int sx = roundf(gm.smackTx);
    int sy = roundf(gm.smackTy);
    canvas->fillRect(sx - 12, sy - 2, 24, 4, rgb565(255, 209, 102));
    canvas->fillRect(sx - 2, sy - 12, 4, 24, rgb565(255, 209, 102));
    canvas->fillRect(sx - 9, sy - 8, 18, 11, rgb565(226, 232, 240));
    canvas->fillRect(sx - 7, sy - 6, 14, 7, rgb565(56, 189, 248));
    canvas->fillRect(sx - 11, sy + 3, 22, 4, rgb565(100, 116, 139));
  }

  // Bảng thông báo khi Thua / Phá Đảo 4 Term (chọn bằng Joystick + Enter)
  if (gm.screen == GS_LOST || gm.screen == GS_GRADUATED) {
    canvas->fillRect(26, 56, 268, 128, rgb565(22, 28, 46));
    canvas->drawRect(26, 56, 268, 128, rgb565(255, 255, 255));
    canvas->setTextColor(rgb565(255, 209, 102));
    canvas->setCursor(54, 72);
    canvas->print(gm.screen == GS_GRADUATED ? "TOT NGHIEP 4 TERM XUAT SAC!" : "CHUA QUA MAN! THU LAI NHE!");

    const char* opts[3] = {"CHOI LAI", "CHON TERM", "DONG HO"};
    for (int i = 0; i < 3; i++) {
      int ox = 36 + i * 84;
      bool foc = (gm.modalCol == i);
      canvas->fillRect(ox, 138, 78, 24, foc ? rgb565(217, 30, 42) : rgb565(39, 48, 74));
      canvas->drawRect(ox, 138, 78, 24, foc ? rgb565(255, 209, 102) : rgb565(203, 213, 225));
      canvas->setTextColor(rgb565(255, 255, 255));
      canvas->setCursor(ox + 10, 146);
      canvas->print(opts[i]);
    }
  }
}

// ============================================================================
// KHỞI TẠO HỆ THỐNG & VÒNG LẶP CHÍNH
// ============================================================================
uint32_t lastFrameTickMs = 0;

void setup() {
  Serial.begin(115200);

  // Cấu hình GPIO theo đúng sơ đồ mạch PCB Healing Box
  pinMode(PIN_TFT_BL, OUTPUT);
  digitalWrite(PIN_TFT_BL, HIGH); // Bật sáng đèn nền TFT

  pinMode(PIN_BTN_ENTER, INPUT_PULLUP); // Nút S2 ENTER nối xuống GND
  pinMode(PIN_JOY_SEL, INPUT_PULLUP);   // Nút nhấn Joystick U1 nối xuống GND
  pinMode(PIN_STATUS_LED, OUTPUT);
  digitalWrite(PIN_STATUS_LED, HIGH);

  analogReadResolution(12);

  // Tự động hiệu chuẩn tâm thực tế của Joystick COM-09032 khi khởi động
  long sumX = 0, sumY = 0;
  for (int i = 0; i < 32; i++) {
    sumX += analogRead(PIN_JOY_X);
    sumY += analogRead(PIN_JOY_Y);
    delay(4);
  }
  int avgX = sumX / 32;
  int avgY = sumY / 32;
  if (avgX > 900 && avgX < 3200) hw.centerX = avgX;
  if (avgY > 900 && avgY < 3200) hw.centerY = avgY;

  // Khởi tạo SPI phần cứng & Màn hình TFT ILI9341
  SPI.begin(PIN_TFT_SCK, PIN_TFT_MISO, PIN_TFT_MOSI, PIN_TFT_CS);
  tft.begin(40000000);
  tft.setRotation(TFT_LANDSCAPE_ROTATION);
  tft.fillScreen(ILI9341_BLACK);

  canvas = new GFXcanvas16(TFT_W, TFT_H);
  memset(gm.cleared, 0, sizeof(gm.cleared));

  // Hiển thị thông báo khởi động ngắn trong lúc mở Wi-Fi & Web Server
  tft.setTextColor(ILI9341_CYAN);
  tft.setTextSize(2);
  tft.setCursor(36, 96);
  tft.println("HEALING BOX BOOTING");
  tft.setTextSize(1);
  tft.setTextColor(ILI9341_WHITE);
  tft.setCursor(44, 126);
  tft.println("Dang khoi tao Wi-Fi & Web Server...");

  setupWebServerAndWifi();

  clk.lastActivityMs = millis();
  lastFrameTickMs = millis();

  Serial.println("=========================================");
  Serial.println("HEALING BOX ESP32-S3 READY!");
  Serial.print("Web URL: http://");
  Serial.println(ipDisplayStr);
  Serial.print("BOOT_ID: ");
  Serial.println(bootIdStr);
  Serial.println("=========================================");
}

void loop() {
  server.handleClient();
  pollHardwareInputs();

  uint32_t nowMs = millis();
  if (nowMs - lastFrameTickMs >= 28) { // ~35 FPS mượt không nháy
    float dt = (nowMs - lastFrameTickMs) / 1000.0f;
    if (dt > 0.06f) dt = 0.06f;
    lastFrameTickMs = nowMs;

    if (appMode == MODE_CLOCK) {
      renderClockModeTft(nowMs);
    } else {
      updateTftGame(dt, nowMs);
      renderGameModeTft(nowMs);
    }

    if (canvas) {
      tft.drawRGBBitmap(0, 0, canvas->getBuffer(), TFT_W, TFT_H);
    }
  }
}
