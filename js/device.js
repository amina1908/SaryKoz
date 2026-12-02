/**
 * SaryKoz device connection layer.
 * Transports: Web Bluetooth (BLE, Nordic UART-style service), Web Serial (USB), Demo.
 * Every transport delivers text lines; each line is one JSON message (see DEVICE_API.md).
 * Scan messages are validated by scan-format.js and saved through storage.js.
 */
import { config } from './config.js';
import { normalizeScan, demoMessage, ScanFormatError } from './scan-format.js';
import { storage } from './storage.js';

export const support = {
  bluetooth: typeof navigator !== 'undefined' && 'bluetooth' in navigator,
  serial: typeof navigator !== 'undefined' && 'serial' in navigator,
};

/** Splits an incoming text stream into lines (newline-delimited JSON). */
class LineBuffer {
  constructor(onLine) { this.buf = ''; this.onLine = onLine; }
  push(text) {
    this.buf += text;
    let i;
    while ((i = this.buf.indexOf('\n')) >= 0) {
      const line = this.buf.slice(0, i).trim();
      this.buf = this.buf.slice(i + 1);
      if (line) this.onLine(line);
    }
    if (this.buf.length > 600000) this.buf = ''; // protection from garbage
  }
}

/**
 * DeviceConnection — emits events via callbacks:
 *   onStatus(status: 'disconnected'|'connecting'|'connected', info)
 *   onLog(text)
 *   onScan(savedScan)
 *   onError(error)
 */
export class DeviceConnection {
  constructor(handlers = {}) {
    this.h = handlers;
    this.kind = null;
    this.info = null;
    this.lines = new LineBuffer((l) => this.handleLine(l));
    this.decoder = new TextDecoder();
    this.encoder = new TextEncoder();
  }

  log(s) { this.h.onLog?.(s); }
  status(s) { this.h.onStatus?.(s, this.info); }

  /* ---------------- Bluetooth ---------------- */
  async connectBluetooth() {
    if (!support.bluetooth) throw new Error('bluetooth_unsupported');
    const { serviceUUID, txCharUUID, rxCharUUID, namePrefix } = config.ble;
    this.status('connecting');
    const device = await navigator.bluetooth.requestDevice({
      filters: [{ namePrefix }, { services: [serviceUUID] }],
      optionalServices: [serviceUUID],
    });
    device.addEventListener('gattserverdisconnected', () => this.onDisconnected());
    this.log(`BLE: ${device.name || device.id}`);
    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(serviceUUID);
    const tx = await service.getCharacteristic(txCharUUID);
    try { this.rx = await service.getCharacteristic(rxCharUUID); } catch (_) { this.rx = null; }
    await tx.startNotifications();
    tx.addEventListener('characteristicvaluechanged', (e) => this.lines.push(this.decoder.decode(e.target.value, { stream: true })));
    this.ble = device; this.kind = 'bluetooth';
    this.info = { kind: 'bluetooth', name: device.name || 'SaryKoz' };
    this.status('connected');
    await this.send({ type: 'hello', site: 'sarykoz-web', protocol: 1 });
  }

  /* ---------------- Serial (USB) ---------------- */
  async connectSerial() {
    if (!support.serial) throw new Error('serial_unsupported');
    this.status('connecting');
    const port = await navigator.serial.requestPort();
    await port.open({ baudRate: config.serial.baudRate });
    this.port = port; this.kind = 'serial';
    this.info = { kind: 'serial', name: 'USB' };
    this.status('connected');
    this.log(`USB: ${config.serial.baudRate} baud`);
    this.writer = port.writable ? port.writable.getWriter() : null;
    await this.send({ type: 'hello', site: 'sarykoz-web', protocol: 1 });
    this.readLoop();
  }

  async readLoop() {
    while (this.port && this.port.readable) {
      this.reader = this.port.readable.getReader();
      try {
        for (;;) {
          const { value, done } = await this.reader.read();
          if (done) break;
          this.lines.push(this.decoder.decode(value, { stream: true }));
        }
      } catch (e) {
        this.log(`USB read error: ${e.message}`);
        break;
      } finally {
        this.reader.releaseLock();
      }
    }
    this.onDisconnected();
  }

  /* ---------------- Demo ---------------- */
  async connectDemo() {
    this.status('connecting');
    await new Promise((r) => setTimeout(r, 700));
    this.kind = 'demo';
    this.info = { kind: 'demo', name: 'SaryKoz Demo' };
    this.status('connected');
    this.log('DEMO: virtual device SK-DEMO-001 connected');
    this.handleLine(JSON.stringify({ type: 'hello', deviceId: 'SK-DEMO-001', firmware: '0.1.0-demo', battery: 87, protocol: 1 }));
  }

  /* ---------------- common ---------------- */

  /** Asks the device to scan. In demo mode generates a fake result. */
  async requestScan(eye = 'both') {
    if (this.kind === 'demo') {
      this.log('→ {"type":"scan_request"}');
      await new Promise((r) => setTimeout(r, 2200));
      const msg = demoMessage();
      msg.eye = eye === 'both' ? msg.eye : eye;
      this.handleLine(JSON.stringify(msg));
      return;
    }
    await this.send({ type: 'scan_request', eye });
  }

  async send(obj) {
    const line = `${JSON.stringify(obj)}\n`;
    try {
      if (this.kind === 'bluetooth' && this.rx) await this.rx.writeValue(this.encoder.encode(line));
      else if (this.kind === 'serial' && this.writer) await this.writer.write(this.encoder.encode(line));
      else return;
      this.log(`→ ${line.trim()}`);
    } catch (e) { this.log(`send error: ${e.message}`); }
  }

  async handleLine(line) {
    this.log(`← ${line.length > 160 ? `${line.slice(0, 160)}…` : line}`);
    let msg;
    try { msg = JSON.parse(line); } catch (_) { this.h.onError?.(new ScanFormatError('bad_json')); return; }
    if (msg.type === 'hello' || msg.type === 'status') {
      this.info = { ...this.info, deviceId: msg.deviceId, firmware: msg.firmware, battery: msg.battery };
      this.status('connected');
      if (msg.deviceId && storage.currentUser()) await storage.saveDevice({ deviceId: msg.deviceId, firmware: msg.firmware, kind: this.kind });
      return;
    }
    if (msg.type === 'error') { this.h.onError?.(new Error(msg.message || 'device_error')); return; }
    if (msg.type === 'scan' || msg.metrics) {
      try {
        const scan = normalizeScan(msg, ['demo', 'manual'].includes(this.kind) ? this.kind : 'device');
        if (!storage.currentUser()) { this.h.onScan?.(scan, false); return; }
        const saved = await storage.addScan(scan);
        this.h.onScan?.(saved, true);
        await this.send({ type: 'ack', id: msg.id || null });
      } catch (e) { this.h.onError?.(e); }
    }
  }

  onDisconnected() {
    if (!this.kind) return;
    this.log('Disconnected');
    this.kind = null; this.port = null; this.ble = null; this.writer = null;
    this.status('disconnected');
  }

  async disconnect() {
    try {
      if (this.kind === 'bluetooth' && this.ble?.gatt.connected) this.ble.gatt.disconnect();
      if (this.kind === 'serial' && this.port) {
        const port = this.port; this.port = null;
        try { await this.reader?.cancel(); } catch (_) { /* ignore */ }
        try { this.writer?.releaseLock(); } catch (_) { /* ignore */ }
        await port.close();
      }
    } finally { this.onDisconnected(); }
  }
}
