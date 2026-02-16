import { app, BrowserWindow, desktopCapturer, shell } from "electron";
import { join } from "path";

let mainWindow: BrowserWindow | null = null;

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    title: "DeepGram Transcription",
    webPreferences: {
      preload: join(__dirname, "../preload/preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.on("ready-to-show", () => {
    mainWindow!.show();
  });

  // Open external links in the system browser, not in Electron
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });

  // ------------------------------------------------------------------ //
  //  System audio capture via WASAPI loopback (Windows)                 //
  //                                                                      //
  //  When the renderer calls getDisplayMedia({ audio: true }), Electron //
  //  intercepts it here and returns loopback audio — no OS dialog shown. //
  // ------------------------------------------------------------------ //
  mainWindow.webContents.session.setDisplayMediaRequestHandler(
    async (request, callback) => {
      try {
        const sources = await desktopCapturer.getSources({ types: ["screen"] });
        if (sources.length > 0) {
          // audio: 'loopback' → WASAPI loopback = everything playing through speakers
          callback({ video: sources[0], audio: "loopback" });
        } else {
          callback({});
        }
      } catch {
        callback({});
      }
    },
    { useSystemPicker: false } // suppress OS screen-picker dialog
  );

  // Load renderer: dev server in development, built file in production
  if (!app.isPackaged && process.env["ELECTRON_RENDERER_URL"]) {
    mainWindow.loadURL(process.env["ELECTRON_RENDERER_URL"]);
    mainWindow.webContents.openDevTools({ mode: "detach" });
  } else {
    mainWindow.loadFile(join(__dirname, "../renderer/index.html"));
  }
}

app.whenReady().then(() => {
  // Set Windows app user model ID (for taskbar grouping / notifications)
  if (process.platform === "win32") {
    app.setAppUserModelId("com.deepgram.transcription");
  }

  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
