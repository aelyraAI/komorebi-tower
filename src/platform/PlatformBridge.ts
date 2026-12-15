export type RuntimePlatform = 'android_capacitor' | 'pc_desktop' | 'web';

interface CapacitorAppPlugin {
  addListener?(
    eventName: 'backButton',
    listenerFunc: (data: { canGoBack?: boolean }) => void,
  ): Promise<{ remove: () => Promise<void> | void }> | { remove: () => void };
  exitApp?(): Promise<void> | void;
}

interface CapacitorLike {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  platform?: string;
  Plugins?: {
    App?: CapacitorAppPlugin;
    AdMob?: {
      showRewardVideoAd?: () => Promise<{ rewarded?: boolean }>;
    };
    Share?: {
      share?: (opts: { title?: string; text?: string; url?: string }) => Promise<void>;
    };
  };
}

export interface PlatformEnvironment {
  capacitor?: CapacitorLike;
  isTauri?: boolean;
  isElectron?: boolean;
  userAgent?: string;
}

export function detectRuntimePlatform(env?: PlatformEnvironment): RuntimePlatform {
  const g = globalThis as unknown as {
    Capacitor?: CapacitorLike;
    __TAURI__?: unknown;
    __TAURI_INTERNALS__?: unknown;
    electronAPI?: unknown;
  };
  const cap = env?.capacitor ?? g.Capacitor;
  const ua = env?.userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');

  if (cap) {
    const isNative =
      typeof cap.isNativePlatform === 'function' ? cap.isNativePlatform() : Boolean(cap.Plugins);
    const plat = typeof cap.getPlatform === 'function' ? cap.getPlatform() : cap.platform;
    if (isNative && (plat === 'android' || /Android/i.test(ua))) {
      return 'android_capacitor';
    }
  }

  if (
    env?.isTauri ||
    env?.isElectron ||
    Boolean(g.__TAURI__) ||
    Boolean(g.__TAURI_INTERNALS__) ||
    Boolean(g.electronAPI) ||
    /Electron/i.test(ua)
  ) {
    return 'pc_desktop';
  }

  return 'web';
}

export class PlatformBridge {
  private readonly platform: RuntimePlatform;
  private readonly backHandlers = new Set<() => void>();
  private backListenerInitialized = false;
  private capacitorBackHandle: { remove: () => Promise<void> | void } | null = null;
  private adBusy = false;

  constructor(env?: PlatformEnvironment) {
    this.platform = detectRuntimePlatform(env);
  }

  getPlatform(): RuntimePlatform {
    return this.platform;
  }

  isAndroid(): boolean {
    return this.platform === 'android_capacitor';
  }

  isDesktop(): boolean {
    return this.platform === 'pc_desktop';
  }

  isRewardedAdAvailable(): boolean {
    // PC build & standard web remain 100% ad-free; only Android Capacitor may opt in.
    return this.isAndroid();
  }

  onBackPressed(handler: () => void): () => void {
    this.backHandlers.add(handler);
    this.ensureBackListeners();
    return () => {
      this.backHandlers.delete(handler);
    };
  }

  triggerBackPressed(): void {
    for (const handler of this.backHandlers) {
      handler();
    }
  }

  private ensureBackListeners(): void {
    if (this.backListenerInitialized || typeof window === 'undefined') return;
    this.backListenerInitialized = true;

    const cap = (globalThis as unknown as { Capacitor?: CapacitorLike }).Capacitor;
    const appPlugin = cap?.Plugins?.App;
    if (appPlugin && typeof appPlugin.addListener === 'function') {
      try {
        const maybeHandle = appPlugin.addListener('backButton', () => {
          this.triggerBackPressed();
        });
        if (maybeHandle && typeof (maybeHandle as Promise<{ remove: () => void }>).then === 'function') {
          void (maybeHandle as Promise<{ remove: () => Promise<void> | void }>).then((handle) => {
            this.capacitorBackHandle = handle;
          });
        } else if (maybeHandle) {
          this.capacitorBackHandle = maybeHandle as { remove: () => void };
        }
      } catch {
        // Ignore if plugin unavailable
      }
    }

    window.addEventListener('komorebi:back', this.boundCustomBack);
  }

  private readonly boundCustomBack = (): void => {
    this.triggerBackPressed();
  };

  async showOptionalRewardedAd(): Promise<boolean> {
    if (!this.isAndroid() || this.adBusy) {
      return false;
    }

    const cap = (globalThis as unknown as { Capacitor?: CapacitorLike }).Capacitor;
    const adMob = cap?.Plugins?.AdMob;
    if (!adMob || typeof adMob.showRewardVideoAd !== 'function') {
      // Offline or no ad SDK initialized: return false gracefully without blocking user
      return false;
    }

    this.adBusy = true;
    try {
      const result = await adMob.showRewardVideoAd();
      return Boolean(result?.rewarded);
    } catch {
      return false;
    } finally {
      this.adBusy = false;
    }
  }

  async exitApp(): Promise<void> {
    const cap = (globalThis as unknown as { Capacitor?: CapacitorLike }).Capacitor;
    try {
      await cap?.Plugins?.App?.exitApp?.();
    } catch {
      // Ignore
    }
    const electron = (globalThis as unknown as { electronAPI?: { quit?: () => void } })
      .electronAPI;
    try {
      electron?.quit?.();
    } catch {
      // Ignore
    }
  }

  async toggleFullscreen(): Promise<boolean> {
    if (typeof document === 'undefined') return false;
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        return true;
      }
      await document.exitFullscreen();
      return false;
    } catch {
      return false;
    }
  }

  async shareOrDownloadPostcard(dataUrl: string, filename = 'komorebi-tower-postcard.png'): Promise<boolean> {
    if (!dataUrl || typeof document === 'undefined') return false;

    const cap = (globalThis as unknown as { Capacitor?: CapacitorLike }).Capacitor;
    const capShare = cap?.Plugins?.Share?.share;
    if (this.isAndroid() && typeof capShare === 'function') {
      try {
        await capShare({
          title: 'Komorebi Tower',
          text: 'My Komorebi Tower Postcard!',
          url: dataUrl,
        });
        return true;
      } catch {
        // Fallback to download
      }
    }

    try {
      const anchor = document.createElement('a');
      anchor.href = dataUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      return true;
    } catch {
      return false;
    }
  }

  dispose(): void {
    this.backHandlers.clear();
    if (typeof window !== 'undefined') {
      window.removeEventListener('komorebi:back', this.boundCustomBack);
    }
    if (this.capacitorBackHandle) {
      try {
        void this.capacitorBackHandle.remove();
      } catch {
        // Ignore
      }
      this.capacitorBackHandle = null;
    }
  }
}
