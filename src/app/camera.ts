/** Lê QR code pela câmera. Tudo acontece no aparelho: nenhuma imagem sai dele. */

export type CameraProblem = 'bloqueada' | 'sem-camera' | 'falhou';

const LOOK_MS = 100;
/** O que não se lê num tamanho às vezes se lê no outro, então alterna. */
const SIDES = [640, 960];

export const hasCamera = (): boolean => typeof navigator.mediaDevices?.getUserMedia === 'function';

function problemOf(error: unknown): CameraProblem {
  const name = error instanceof Error || error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'bloqueada';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'sem-camera';
  return 'falhou';
}

/**
 * Mostra a câmera no vídeo e chama `onText` a cada QR code lido, até desligar.
 * Devolve a função que desliga.
 */
export function scanQr(
  video: HTMLVideoElement,
  { onText, onProblem }: { onText: (text: string) => void; onProblem: (problem: CameraProblem) => void },
): () => void {
  let stopped = false;
  let stream: MediaStream | null = null;
  let timer = 0;
  const stop = () => {
    stopped = true;
    clearTimeout(timer);
    stream?.getTracks().forEach((track) => track.stop());
    video.srcObject = null;
  };

  const start = async () => {
    // Só pesa para quem abre o leitor.
    const loading = import('qr/decode.js');
    loading.catch(() => {});
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
    });
    // Fechou enquanto o celular pedia a permissão.
    if (stopped) return stop();
    stream.getVideoTracks()[0]?.addEventListener('ended', () => onProblem('falhou'));
    video.srcObject = stream;
    await video.play();
    const { decodeQR } = await loading;

    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    let turn = 0;
    const look = () => {
      if (stopped) return;
      const { videoWidth, videoHeight } = video;
      if (videoWidth > 0) {
        const scale = Math.min(1, SIDES[turn++ % SIDES.length]! / Math.max(videoWidth, videoHeight));
        canvas.width = Math.round(videoWidth * scale);
        canvas.height = Math.round(videoHeight * scale);
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        let text: string | null = null;
        try {
          text = decodeQR(context.getImageData(0, 0, canvas.width, canvas.height));
        } catch {
          // Nenhum QR code nesta imagem.
        }
        if (text !== null) onText(text);
      }
      timer = window.setTimeout(look, LOOK_MS);
    };
    look();
  };

  start().catch((error: unknown) => {
    if (stopped) return;
    stop();
    onProblem(problemOf(error));
  });
  return stop;
}
