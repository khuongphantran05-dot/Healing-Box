/**
 * Healing Box — ESP32-S3 Hardware Input Bridge (esp32-bridge.js)
 * Connects physical PCB controls to the Web Clock & 2D Pixel Game:
 *  - Joystick COM-09032 (GPIO1 X, GPIO2 Y) -> ArrowLeft / ArrowRight / ArrowUp / ArrowDown
 *  - ENTER Button S2 (GPIO15)              -> Enter (Select menu / Dash & Laptop Smack)
 *  - Joystick SEL Button (GPIO41)          -> Space (Short press) / Escape (Long press)
 *  - Hardware RESET Button S1 (RST/EN)     -> Detects new ESP32 bootId & reloads Web to Clock!
 *
 * Supports TWO connection modes automatically:
 *  1. Wi-Fi Hosted Mode: Real-time Server-Sent Events (/events) when opened from http://<ESP32_IP>/
 *  2. USB-C Direct Mode: Press [KeyU] in Chrome/Edge when opened locally on PC to pair via Web Serial (115200 baud)
 */
(() => {
  'use strict';

  const ALLOWED_CODES = new Set([
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'Enter',
    'Space',
    'Escape',
  ]);

  let knownBootId = null;

  function codeToKey(code) {
    if (code === 'Space') return ' ';
    return code;
  }

  /**
   * Dispatches a synthetic KeyboardEvent into window so both Clock Mode & Game Mode respond identically.
   */
  function emitKeyEvent(type, code) {
    if (!ALLOWED_CODES.has(code)) return;
    const ev = new KeyboardEvent(type, {
      key: codeToKey(code),
      code,
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(ev);
  }

  /**
   * Parses compact hardware event tokens from ESP32 SSE or USB Serial:
   *  - "BOOT:<id>"       -> Reloads page if ESP32 was hardware-reset via S1 (RST/EN)
   *  - "KD:<KeyCode>"    -> keydown (e.g. KD:ArrowLeft)
   *  - "KU:<KeyCode>"    -> keyup   (e.g. KU:ArrowLeft)
   *  - "TAP:<KeyCode>"   -> keydown + keyup tap (e.g. TAP:Enter, TAP:Escape)
   */
  function handleHardwareCommand(rawLine) {
    const line = String(rawLine || '').trim();
    if (!line) return;

    if (line.startsWith('BOOT:')) {
      const bootId = line.slice(5).trim();
      if (knownBootId !== null && bootId && bootId !== knownBootId) {
        // User pressed physical S1 RESET button on PCB -> reset Web UI back to Clock!
        window.location.reload();
        return;
      }
      knownBootId = bootId;
      return;
    }

    if (line.startsWith('KD:')) {
      emitKeyEvent('keydown', line.slice(3).trim());
    } else if (line.startsWith('KU:')) {
      emitKeyEvent('keyup', line.slice(3).trim());
    } else if (line.startsWith('TAP:')) {
      const code = line.slice(4).trim();
      emitKeyEvent('keydown', code);
      window.setTimeout(() => emitKeyEvent('keyup', code), 45);
    }
  }

  /**
   * 1. Automatic SSE Stream when page is served over HTTP from ESP32-S3
   */
  function startEsp32SseBridge() {
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') {
      return;
    }
    if (typeof window.EventSource !== 'function') {
      return;
    }

    let es = null;
    const connect = () => {
      try {
        es = new EventSource('/events');
        es.onmessage = (e) => {
          handleHardwareCommand(e.data);
        };
        es.onerror = () => {
          if (es) {
            es.close();
            es = null;
          }
          window.setTimeout(connect, 1500);
        };
      } catch (_err) {
        window.setTimeout(connect, 2500);
      }
    };

    connect();
  }

  /**
   * 2. Optional USB-C Web Serial Bridge (Press 'U' when opening index.html locally on PC)
   */
  let serialActive = false;

  async function connectUsbSerialBridge() {
    if (serialActive || !('serial' in navigator)) return;
    try {
      const port = await navigator.serial.requestPort();
      await port.open({ baudRate: 115200 });
      serialActive = true;

      const decoder = new TextDecoderStream();
      port.readable.pipeTo(decoder.writable).catch(() => {});
      const reader = decoder.readable.getReader();

      let buffer = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        let nlIdx = buffer.indexOf('\n');
        while (nlIdx >= 0) {
          const line = buffer.slice(0, nlIdx).trim();
          buffer = buffer.slice(nlIdx + 1);
          if (line.startsWith('HB:')) {
            handleHardwareCommand(line.slice(3));
          }
          nlIdx = buffer.indexOf('\n');
        }
      }
    } catch (_err) {
      serialActive = false;
    }
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyU' && !event.repeat && 'serial' in navigator) {
      connectUsbSerialBridge();
    }
  });

  startEsp32SseBridge();
})();
