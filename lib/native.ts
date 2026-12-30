// Small helpers for the iOS Capacitor bundle.
// Custom URL scheme registered in Info.plist. Google OAuth returns here.
export const NATIVE_AUTH_REDIRECT = "gpt62sol://auth-callback";

export function isNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  const protocol = window.location.protocol;
  if (protocol === "capacitor:" || protocol === "ionic:") return true;
  // A remote server.url keeps https:// in the address bar, but Capacitor
  // still injects its native global into the WebView.
  const cap = (window as Window & {
    Capacitor?: { isNativePlatform?: () => boolean };
  }).Capacitor;
  return cap?.isNativePlatform?.() === true;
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

export type SaveVideoResult = "saved" | "downloaded" | "opened";

type MediaPlugin = { saveVideo(options: { path: string }): Promise<unknown> };

async function getMediaPlugin(): Promise<MediaPlugin | null> {
  if (!isNativeApp()) return null;
  try {
    const { Capacitor, registerPlugin } = await import("@capacitor/core");
    if (!Capacitor.isPluginAvailable("Media")) return null;
    return registerPlugin<MediaPlugin>("Media");
  } catch {
    return null;
  }
}

// On iOS, save the MP4 straight to Photos with the native Media plugin.
// Fall back to opening the file when the plugin is not available.
export async function saveVideoFile(url: string): Promise<SaveVideoResult> {
  if (typeof window === "undefined" || !url) {
    throw new Error("Video chưa có sẵn để lưu.");
  }
  if (isNativeApp()) {
    const media = await getMediaPlugin();
    if (media) {
      await media.saveVideo({ path: url });
      return "saved";
    }
    openExternalUrl(url);
    return "opened";
  }
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error("download_failed");
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = "video.mp4";
    anchor.rel = "noopener";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
    return "downloaded";
  } catch {
    openExternalUrl(url);
    return "opened";
  }
}
