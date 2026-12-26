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
  /** Pedido guardado, que o navegador entrega quando libera a instalação. */
  request: InstallPromptEvent | null;
  /** "esperando": a pessoa tocou antes de o navegador liberar. */
  status: 'livre' | 'esperando' | 'demorou';
}

/** O navegador só abre o popup até 5 segundos depois do toque. */
export const INSTALL_WAIT_MS = 4500;

let installState: InstallState = {
  installed: runsInstalled(),
  request: null,
  status: 'livre',
};
let installTimer: ReturnType<typeof setTimeout> | undefined;
const installListeners = new Set<() => void>();

function setInstallState(next: Partial<InstallState>): void {
  installState = { ...installState, ...next };
  installListeners.forEach((listener) => listener());
}

/** Abre o popup do próprio navegador, esperando por ele se for preciso. */
export function openInstallPopup(): void {
  const { request } = installState;
  clearTimeout(installTimer);
  if (!request) {
    setInstallState({ status: 'esperando' });
    installTimer = setTimeout(() => setInstallState({ status: 'demorou' }), INSTALL_WAIT_MS);
    return;
  }
  // Cada pedido só vale uma vez, mesmo se a pessoa cancelar.
  setInstallState({ request: null, status: 'livre' });
  // Recusado por demora: guarda de volta para o próximo toque.
  request.prompt().catch(() => setInstallState({ request }));
}

// O navegador avisa uma vez só, talvez antes de a tela existir.
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  const alreadyTapped = installState.status === 'esperando';
  setInstallState({ request: event as InstallPromptEvent });
  if (alreadyTapped) openInstallPopup();
});
window.addEventListener('appinstalled', () => {
  clearTimeout(installTimer);
  setInstallState({ installed: true, request: null, status: 'livre' });
});

/** Chrome, Edge e Samsung têm popup de instalação. iPhone e Firefox, não. */
export const hasInstallPopup = (): boolean => 'onbeforeinstallprompt' in window;

export function useInstall(): InstallState {
  return useSyncExternalStore(
    (listener) => {
      installListeners.add(listener);
      return () => installListeners.delete(listener);
    },
    () => installState,
  );
}
