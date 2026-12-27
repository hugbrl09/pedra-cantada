import { useState } from 'react';
import { roomLink } from '../app/route';
import { hasRooms } from '../app/room/connection';
import { endRoom, openRoom, useHostRoom } from '../app/room/hostRoom';
import { plural } from '../app/format';
import { formatRoomCode } from '../domain/room';
import { Dialog } from './Dialog';
import { QrCode } from './QrCode';

/** Abre a sala ou mostra o convite dela. Some se não há servidor configurado. */
export function RoomButton() {
  const { code, link } = useHostRoom();
  const [open, setOpen] = useState(false);
  if (!hasRooms) return null;
  const down = code !== null && link !== 'ligada';
  return (
    <>
      <button
        type="button"
        className={`room-chip ${code ? (down ? 'room-chip-down' : 'room-chip-on') : ''}`}
        onClick={() => setOpen(true)}
      >
        {code === null ? 'Abrir sala' : down ? 'Sala sem sinal' : `Sala ${formatRoomCode(code)}`}
      </button>
      {open && (code ? <Invite code={code} onClose={() => setOpen(false)} /> : <OpenRoom onClose={() => setOpen(false)} />)}
    </>
  );
}

function OpenRoom({ onClose }: { onClose: () => void }) {
  const { status } = useHostRoom();
  const opening = status === 'abrindo';
  return (
    <Dialog title="Abrir uma sala" onClose={onClose}>
      <p>
        Quem entrar vê no próprio celular ou na TV cada bola que você marcar. Só você marca, e nomes e
        dinheiro não aparecem para ninguém.
      </p>
      {status === 'falhou' && (
        <p className="field-error" role="alert">
          Não deu para abrir a sala. Veja se há internet e tente de novo. A partida continua normal sem
          ela.
        </p>
      )}
      <div className="dialog-actions">
        <button type="button" className="button" onClick={onClose}>
          Agora não
        </button>
        <button type="button" className="button button-primary" disabled={opening} onClick={() => void openRoom()}>
          {opening ? 'Abrindo…' : 'Abrir sala'}
        </button>
      </div>
    </Dialog>
  );
}

function Invite({ code, onClose }: { code: string; onClose: () => void }) {
  const { link, people } = useHostRoom();
  const [ending, setEnding] = useState(false);
  const [copied, setCopied] = useState(false);
  const address = roomLink(code);

  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Pedra Cantada', text: `Sala ${formatRoomCode(code)}`, url: address });
      } else {
        await navigator.clipboard.writeText(address);
        setCopied(true);
      }
    } catch {
      // Fechou a janela de compartilhar.
    }
  };

  if (ending) {
    return (
      <Dialog key="encerrar" title="Encerrar a sala?" onClose={() => setEnding(false)}>
        <p>Quem está acompanhando sai, e este código deixa de valer. A partida continua neste celular.</p>
        <div className="dialog-actions">
          <button type="button" className="button" onClick={() => setEnding(false)}>
            Cancelar
          </button>
          <button
            type="button"
            className="button button-danger"
            onClick={() => {
              endRoom();
              onClose();
            }}
          >
            Encerrar sala
          </button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog key="convite" title="Entre na sala" onClose={onClose}>
      <p>Aponte a câmera do celular para o QR code, ou abra o app e digite o código.</p>
      <div className="invite">
        <QrCode text={address} label="QR code da sala" />
        <p className="room-code">{formatRoomCode(code)}</p>
        <p className="hint" role="status">
          {link === 'ligada'
            ? people === 0
              ? 'Ninguém entrou ainda.'
              : plural(people, 'pessoa acompanhando', 'pessoas acompanhando')
            : 'Sem sinal agora. Continue marcando: a sala se atualiza quando a internet voltar.'}
        </p>
      </div>
      <div className="dialog-actions invite-actions">
        <button type="button" className="link-danger" onClick={() => setEnding(true)}>
          Encerrar sala
        </button>
        <button type="button" className="button" onClick={() => void share()}>
          {copied ? 'Link copiado' : 'Enviar link'}
        </button>
        <button type="button" className="button button-primary" onClick={onClose}>
          Pronto
        </button>
      </div>
    </Dialog>
  );
}
