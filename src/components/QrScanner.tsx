import { useEffect, useRef, useState } from 'react';
import { scanQr, type CameraProblem } from '../app/camera';
import { vibrate } from '../app/device';
import { roomCodeFromLink } from '../app/route';
import { Dialog } from './Dialog';

const PROBLEM: Record<CameraProblem, string> = {
  bloqueada:
    'A câmera está bloqueada para este app. Libere nas permissões do site, no navegador, ou digite o código.',
  'sem-camera': 'Não achei uma câmera neste aparelho. Digite o código.',
  falhou: 'A câmera não abriu. Veja se outro app está usando e tente de novo, ou digite o código.',
};

interface QrScannerProps {
  onCode: (code: string) => void;
  onClose: () => void;
}

/** A câmera em tela cheia, procurando o QR code de uma sala. */
export function QrScanner({ onCode, onClose }: QrScannerProps) {
  const video = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState<CameraProblem | null>(null);
  const [stranger, setStranger] = useState(false);
  // Sempre as funções da última renderização, sem religar a câmera.
  const latest = useRef({ onCode, onClose });
  useEffect(() => {
    latest.current = { onCode, onClose };
  });

  useEffect(() => {
    const element = video.current!;
    const stop = scanQr(element, {
      onProblem: setProblem,
      onText(text) {
        const code = roomCodeFromLink(text);
        if (code === null) return setStranger(true);
        stop();
        vibrate(60);
        latest.current.onCode(code);
      },
    });
    // Saiu do app com a câmera ligada: desliga, em vez de seguir filmando.
    const hide = () => {
      if (document.hidden && element.srcObject) latest.current.onClose();
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      stop();
    };
  }, []);

  return (
    <Dialog tone="camera" title="Ler QR code" onClose={onClose}>
      <video ref={video} muted playsInline aria-hidden="true" />
      {problem ? (
        <p role="alert">{PROBLEM[problem]}</p>
      ) : (
        <>
          <div className="camera-frame" aria-hidden="true" />
          <p role="status">
            {stranger ? 'Este QR code não é de uma sala. Aponte para o da sala.' : 'Aponte para o QR code da sala.'}
          </p>
        </>
      )}
      <button type="button" className="button button-large" onClick={onClose}>
        Digitar o código
      </button>
    </Dialog>
  );
}
