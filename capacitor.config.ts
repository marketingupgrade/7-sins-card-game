import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.sevensinscardgame.app",
  appName: "7 Deadly Sins",
  webDir: "dist/app",
  backgroundColor: "#0d0a12",
  android: { allowMixedContent: false },
  ios: { contentInset: "never" },
  plugins: {
    SplashScreen: { launchAutoHide: false, backgroundColor: "#0d0a12", showSpinner: false },
    SystemBars: { insetsHandling: "native", initialViewportFitValueHint: "cover", style: "DARK" },
  },
};

export default config;
