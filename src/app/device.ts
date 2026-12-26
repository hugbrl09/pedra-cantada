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

export function isInstalled(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
}

let installPrompt: InstallPromptEvent | null = null;
const installListeners = new Set<() => void>();

function setInstallPrompt(event: InstallPromptEvent | null): void {
  installPrompt = event;
  installListeners.forEach((listener) => listener());
}

// O navegador avisa uma vez só, antes de a tela de instalação existir.
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  setInstallPrompt(event as InstallPromptEvent);
});
window.addEventListener('appinstalled', () => setInstallPrompt(null));

/** Função que abre a instalação do navegador, ou null se não houver. */
export function useInstallPrompt(): (() => Promise<void>) | null {
  const event = useSyncExternalStore(
    (listener) => {
      installListeners.add(listener);
      return () => installListeners.delete(listener);
    },
    () => installPrompt,
  );
  if (!event) return null;
  return async () => {
    await event.prompt();
    setInstallPrompt(null);
  };
}
