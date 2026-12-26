import { useState } from 'react';
import { detectPlatform, hasInstallPopup, openInstallPopup, useInstall } from '../app/device';
import { Dialog } from './Dialog';

/** Abre o popup de instalação do próprio navegador. */
export function InstallButton() {
  const { installed, request, status } = useInstall();
  if (installed) return null;
  if (!hasInstallPopup()) return <InstallSteps />;

  const waiting = status === 'esperando';
  return (
    <div className="install">
      <button
        type="button"
        className="button button-large"
        disabled={waiting}
        onClick={openInstallPopup}
      >
        {waiting ? 'Abrindo a instalação…' : 'Instalar o app'}
      </button>
      {status === 'demorou' && (
        <p className="hint" role="status">
          {request
            ? 'Instalação liberada. Toque em Instalar o app.'
            : 'O navegador ainda não liberou a instalação. Se o app já está neste aparelho, abra pelo ícone dele. Se não, espere meio minuto ou recarregue a página e toque de novo.'}
        </p>
      )}
    </div>
  );
}

const IPHONE_STEPS = [
  'Abra esta página no Safari.',
  'Toque em Compartilhar (quadrado com seta para cima). Se não aparecer, toque antes nos três pontos.',
  'Role a lista e toque em Adicionar à Tela de Início.',
  'Confirme em Adicionar.',
];
const OTHER_STEPS = ['Abra esta página no Chrome.', 'Toque em Instalar o app.'];

/** Só para navegadores sem popup de instalação, como os do iPhone. */
function InstallSteps() {
  const [open, setOpen] = useState(false);
  const iphone = detectPlatform(navigator.userAgent, navigator.maxTouchPoints) === 'ios';
  return (
    <>
      <button type="button" className="button button-large" onClick={() => setOpen(true)}>
        {iphone ? 'Como instalar no iPhone' : 'Como instalar'}
      </button>
      {open && (
        <Dialog title="Como instalar" onClose={() => setOpen(false)}>
          <ol className="steps">
            {(iphone ? IPHONE_STEPS : OTHER_STEPS).map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {iphone && (
            <p className="hint">
              Instale antes de começar a partida: o que foi marcado no Safari pode não aparecer no app
              instalado.
            </p>
          )}
          <div className="dialog-actions">
            <button type="button" className="button" onClick={() => setOpen(false)}>
              Fechar
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
