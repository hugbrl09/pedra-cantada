import { detectPlatform, useInstallPrompt } from '../app/device';
import { go } from '../app/route';

export function InstallScreen() {
  const platform = detectPlatform(navigator.userAgent, navigator.maxTouchPoints);
  const install = useInstallPrompt();

  const iphone = (
    <section className="group" key="ios">
      <h2>No iPhone</h2>
      <ol>
        <li>Abra esta página no Safari.</li>
        <li>Toque no botão Compartilhar (quadrado com seta para cima).</li>
        <li>Role a lista e toque em Adicionar à Tela de Início.</li>
        <li>Confirme em Adicionar.</li>
      </ol>
      <p className="hint">
        Instale antes de começar uma partida: o que foi marcado no Safari pode não aparecer no app
        instalado.
      </p>
    </section>
  );
  const android = (
    <section className="group" key="android">
      <h2>No Android</h2>
      {install ? (
        <button type="button" className="button button-primary button-large" onClick={() => void install()}>
          Instalar o app
        </button>
      ) : (
        <ol>
          <li>Abra esta página no Chrome.</li>
          <li>Toque no menu de três pontos.</li>
          <li>Toque em Instalar app ou Adicionar à tela inicial.</li>
        </ol>
      )}
    </section>
  );

  return (
    <main className="page">
      <header className="bar">
        <button type="button" className="back" onClick={() => go('#/')}>
          Voltar
        </button>
        <h1>Instalar no celular</h1>
      </header>
      <p>O app fica com ícone na tela inicial e, depois de aberto uma vez com internet, funciona sem ela.</p>
      {platform === 'ios' ? [iphone, android] : [android, iphone]}
    </main>
  );
}
