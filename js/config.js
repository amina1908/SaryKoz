/**
 * SaryKoz configuration.
 *
 * BACKEND:
 *   'local'    — everything is stored in the browser (localStorage). Works on GitHub Pages, no server.
 *   'supabase' — real cloud database (see js/backends/supabase.js and DEVICE_API.md).
 *   'firebase' — real cloud database (see js/backends/firebase.js and DEVICE_API.md).
 *
 * To switch, change BACKEND and fill in the keys below. The rest of the site does not change.
 */
export const config = {
  BACKEND: 'local',

  supabase: {
    url: '',        // e.g. 'https://xxxx.supabase.co'
    anonKey: '',    // public "anon" key (safe to publish when Row Level Security is enabled)
  },

  firebase: {
    apiKey: '',
    authDomain: '',
    projectId: '',
    appId: '',
  },

  /** Bluetooth Low Energy identifiers the SaryKoz device must advertise. See DEVICE_API.md */
  ble: {
    namePrefix: 'SaryKoz',
    serviceUUID: '6e400001-b5a3-f393-e0a9-e50e24dcca9e',   // Nordic UART Service (common on ESP32/nRF)
    txCharUUID: '6e400003-b5a3-f393-e0a9-e50e24dcca9e',    // device -> site (notify)
    rxCharUUID: '6e400002-b5a3-f393-e0a9-e50e24dcca9e',    // site -> device (write)
  },

  /** Photo server that ESP32-CAM uploads to (stage4/server, Flask on PythonAnywhere). */
  camera: {
    serverUrl: 'https://sarykoz.pythonanywhere.com',
  },

  /** USB serial settings. */
  serial: {
    baudRate: 115200,
  },
};
