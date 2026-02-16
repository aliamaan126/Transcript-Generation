import { contextBridge } from "electron";

// Expose platform info to the renderer securely.
// The renderer uses Web APIs (WebSocket, AudioContext, getDisplayMedia)
// directly — no extra IPC is needed for this app.
contextBridge.exposeInMainWorld("electronBridge", {
  platform: process.platform,
  isElectron: true,
});
