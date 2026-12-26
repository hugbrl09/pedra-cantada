import { useEffect, useSyncExternalStore } from 'react';

export function vibrate(pattern: number | number[]): void {
  // O iPhone não oferece vibração para apps web.
  navigator.vibrate?.(pattern);
}

/** Mantém a tela acesa enquanto a partida está aberta. */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;

    const acquire = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (cancelled) void next.release();
        else lock = next;
      } catch {
        // Bateria fraca ou permissão negada: o jogo segue normalmente.
      }
    };

    void acquire();
    document.addEventListener('visibilitychange', acquire);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', acquire);
      void lock?.release();
    };
  }, [active]);
}

export type Platform = 'ios' | 'android' | 'outro';

export function detectPlatform(
  userAgent: string,
  maxTouchPoints: number,
): Platform {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return 'ios';
  // O iPad se apresenta como Mac, mas tem tela de toque.
  if (/Macintosh/i.test(userAgent) && maxTouchPoints > 1) return 'ios';
  return /Android/i.test(userAgent) ? 'android' : 'outro';
}

function runsInstalled(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>;
}

interface InstallState {
  installed: boolean;
  /** Pedido guardado do navegador. O iPhone nunca oferece um. */
  request: InstallPromptEvent | null;
}

let installState: InstallState = { installed: runsInstalled(), request: null };
const installListeners = new Set<() => void>();

function setInstallState(next: Partial<InstallState>): void {
  installState = { ...installState, ...next };
  installListeners.forEach((listener) => listener());
}

// O navegador avisa uma vez só, talvez antes de a tela existir.
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  setInstallState({ request: event as InstallPromptEvent });
});
window.addEventListener('appinstalled', () =>
  setInstallState({ installed: true, request: null }),
);

export interface Install {
  installed: boolean;
  /** Abre o popup de instalação do navegador, ou null se ele não oferecer. */
  openPopup: (() => void) | null;
}

export function useInstall(): Install {
  const { installed, request } = useSyncExternalStore(
    (listener) => {
      installListeners.add(listener);
      return () => installListeners.delete(listener);
    },
    () => installState,
  );
  return {
    installed,
    openPopup:
      request &&
      (() => {
        // Cada pedido só vale uma vez, mesmo se a pessoa cancelar.
        setInstallState({ request: null });
        request.prompt().catch(() => undefined);
      }),
  };
}
