import { useEffect, useState } from "react";

/** Window inner size, updated on resize (rAF-throttled). */
export function useViewportSize() {
  const [size, setSize] = useState(() => ({
    w: typeof window === "undefined" ? 1440 : window.innerWidth,
    h: typeof window === "undefined" ? 900 : window.innerHeight,
  }));
  useEffect(() => {
    let raf = 0;
    const onResize = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setSize({ w: window.innerWidth, h: window.innerHeight }));
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, []);
  return size;
}

/** Height taken by the phone's own bars in the app (0 in a browser). */
export function safeAreaHeight(): number {
  if (typeof document === "undefined") return 0;
  const root = document.getElementById("root");
  if (!root) return 0;
  const style = getComputedStyle(root);
  return (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0);
}
