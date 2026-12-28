import { app, BrowserWindow, net, protocol, session, shell } from "electron";
import { isAbsolute, join, relative } from "node:path";
import { pathToFileURL } from "node:url";

const root = join(import.meta.dirname, "..", "dist");

// A secure standard scheme gives Drawit a fixed origin, so the library kept in
// IndexedDB survives restarts, and PDF.js and OCR can start their workers.
protocol.registerSchemesAsPrivileged([
  {
    scheme: "drawit",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
]);

function openOutside(url) {
  if (/^https?:/.test(url)) void shell.openExternal(url);
}

// Without this, the app finds none of the voices Linux has for reading aloud.
if (process.platform === "linux")
  app.commandLine.appendSwitch("enable-speech-dispatcher");

// Two copies cannot share one library: a second launch shows the first window.
if (!app.requestSingleInstanceLock()) app.exit();
app.on("second-instance", () => {
  const [window] = BrowserWindow.getAllWindows();
  if (window?.isMinimized()) window.restore();
  window?.focus();
});

app.whenReady().then(() => {
  protocol.handle("drawit", (request) => {
    const name = decodeURIComponent(new URL(request.url).pathname);
    const file = join(root, name.endsWith("/") ? `${name}index.html` : name);
    const inside = relative(root, file);
    if (!inside || inside.startsWith("..") || isAbsolute(inside))
      return new Response(null, { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });

  // The page only ever holds Drawit. Without an answer here, Electron forgets
  // the backup folder at each start, and closes the app when someone picks a
  // folder Chrome protects, such as the home folder.
  session.defaultSession.setPermissionCheckHandler(() => true);
  session.defaultSession.on(
    "file-system-access-restricted",
    (event, details, answer) => answer("allow"),
  );

  const window = new BrowserWindow({
    width: 1280,
    height: 800,
    autoHideMenuBar: true,
  });
  window.webContents.setWindowOpenHandler(({ url }) => {
    openOutside(url);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event, url) => {
    if (url.startsWith("drawit://")) return;
    event.preventDefault();
    openOutside(url);
  });
  void window.loadURL("drawit://app/");
});

app.on("window-all-closed", () => app.quit());
