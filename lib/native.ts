// Small helpers for the iOS Capacitor bundle.
export function isNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  const protocol = window.location.protocol;
  return protocol === "capacitor:" || protocol === "ionic:";
}

// Open a link outside the WebView. Capacitor maps "_system" to Safari, where
// the user can play, download or share the file. On the web, use a new tab.
export function openExternalUrl(url: string): void {
  if (typeof window === "undefined" || !url) return;
  if (isNativeApp()) {
    window.open(url, "_system");
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}
