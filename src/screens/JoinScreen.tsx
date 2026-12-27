import { useId, useState } from 'react';
import { go, replaceWith, roomHash } from '../app/route';
import { formatRoomCode, parseRoomCode } from '../domain/room';

export function JoinScreen() {
  const id = useId();
  const [text, setText] = useState('');
  const [tried, setTried] = useState(false);
  const code = parseRoomCode(text);
  const digits = text.replace(/\D/g, '').slice(0, 6);

  return (
    <main className="page">
      <header className="bar">
        <button type="button" className="back" onClick={() => go('#/')}>
          Voltar
        </button>
        <h1>Entrar numa sala</h1>
      </header>
      <form
        className="join"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (code) replaceWith(roomHash(code));
          else setTried(true);
        }}
      >
        <div className="field">
          <label htmlFor={id}>Código da sala</label>
          <input
            id={id}
            className="join-code"
            inputMode="numeric"
            autoComplete="off"
            autoFocus
            placeholder="000 000"
            value={digits.length > 3 ? formatRoomCode(digits) : digits}
            aria-invalid={tried && !code}
            onChange={(event) => {
              setText(event.target.value.replace(/\D/g, '').slice(0, 6));
              setTried(false);
            }}
          />
          {tried && !code && <p className="field-error">O código tem 6 números.</p>}
        </div>
        <button type="submit" className="button button-primary button-large">
          Entrar
        </button>
        <p className="hint">
          Tem um QR code? Aponte a câmera do celular para ele, fora do app, e a sala abre sozinha.
        </p>
      </form>
    </main>
  );
}
