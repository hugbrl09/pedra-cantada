import { useState } from 'react';
import { detectPlatform, useInstall, type Platform } from '../app/device';
import { Dialog } from './Dialog';

const STEPS: Record<Platform, string[]> = {
  ios: [
    'Abra esta página no Safari.',
    'Toque em Compartilhar (quadrado com seta para cima). Se não aparecer, toque antes nos três pontos.',
    'Role a lista e toque em Adicionar à Tela de Início.',
    'Confirme em Adicionar.',
  ],
  android: [
    'Abra esta página no Chrome.',
    'Toque no menu de três pontos.',
    'Toque em Instalar app ou Adicionar à tela inicial.',
  ],
  outro: [
    'Abra esta página no Chrome ou no Edge.',
    'Clique no ícone de instalar, na barra de endereço.',
  ],
};

/** Um toque abre a instalação do navegador; sem ela, mostra os passos. */
export function InstallButton() {
  const { installed, openPopup } = useInstall();
  const [showingSteps, setShowingSteps] = useState(false);
  if (installed) return null;

  const platform = detectPlatform(navigator.userAgent, navigator.maxTouchPoints);

  return (
    <>
      <button
        type="button"
        className="button button-large"
        onClick={openPopup ?? (() => setShowingSteps(true))}
      >
        Instalar o app
      </button>

      {showingSteps && (
        <Dialog title="Instalar o app" onClose={() => setShowingSteps(false)}>
          <ol className="steps">
            {STEPS[platform].map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {platform === 'ios' && (
            <p className="hint">
              Instale antes de começar a partida: o que foi marcado no Safari pode não aparecer no app
              instalado.
            </p>
          )}
          <div className="dialog-actions">
            <button type="button" className="button" onClick={() => setShowingSteps(false)}>
              Fechar
            </button>
            {openPopup && (
              // O navegador pode liberar a instalação com esta janela já aberta.
              <button
                type="button"
                className="button button-primary"
                onClick={() => {
                  setShowingSteps(false);
                  openPopup();
                }}
              >
                Instalar agora
              </button>
            )}
          </div>
        </Dialog>
      )}
    </>
  );
}
