import { createRoot } from "react-dom/client";
import { App } from "./App";
import { initializeJoinOrigin } from "./lan-origin";

// A classic comparison is intentionally available without a second build.
if (new URLSearchParams(location.search).get("theme") === "classic") {
  document.documentElement.dataset.opgTheme = "classic";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#FBF8F1");
}

const container = document.getElementById("root");
if (!container) throw new Error("Missing #root element");

void initializeJoinOrigin().finally(() => createRoot(container).render(<App defaultLocale="ru" />));

// HTTP on a private IPv4 LAN is intentionally still supported as a regular
// browser app. Install/offline shell caching is enabled only on secure origins.
if (import.meta.env.PROD && window.isSecureContext && "serviceWorker" in navigator) {
  void navigator.serviceWorker.register("/sw.js").catch(() => {
    // The game remains an ordinary web application if installation is denied.
  });
}
