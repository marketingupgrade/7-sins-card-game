/**
 * The few things a phone app must do that a web page need not: answer
 * Android's back button, go quiet in the background, and hold the splash
 * screen until there is something to see. Loaded only in the app build.
 */
import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";

export async function startAppShell() {
  if (!Capacitor.isNativePlatform()) return;

  void App.addListener("backButton", ({ canGoBack }) => {
    // An open sheet or menu closes first: they all listen for Escape.
    if (document.querySelector('[role=dialog], [data-global-controls] [aria-expanded=true]')) {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      return;
    }
    if (window.location.pathname.startsWith("/game/") && !window.confirm("Leave this game?")) return;
    if (canGoBack && window.location.pathname !== "/") window.history.back();
    else void App.exitApp();
  });

  void App.addListener("appStateChange", ({ isActive }) => {
    void import("./musicEngine").then((m) => m.musicEngine.setBackground(!isActive));
  });

  await StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
  requestAnimationFrame(() => setTimeout(() => void SplashScreen.hide().catch(() => {}), 150));
}
