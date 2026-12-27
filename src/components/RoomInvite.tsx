import { useState } from 'react';
import { roomLink } from '../app/route';
import { hasRooms } from '../app/room/connection';
import { endRoom, giveUpRoom, openRoom, showInvite, useHostRoom } from '../app/room/hostRoom';
import { plural } from '../app/format';
import { formatRoomCode } from '../domain/room';
import { Dialog } from './Dialog';
import { QrCode } from './QrCode';

/** O código no alto da partida, para convidar quem chegar depois. */
export function RoomTag() {
  const { code, link } = useHostRoom();
  if (code === null) return null;
  const down = link !== 'ligada';
  return (
    <button type="button" className={`room-tag ${down ? 'room-tag-down' : ''}`} onClick={() => showInvite(true)}>
      {down ? 'Sala sem sinal' : `Sala ${formatRoomCode(code)}`}
    </button>
  );
}

/** Para quem começou sem sala e mudou de ideia. */
export function OpenRoomLink() {
  const { code } = useHostRoom();
  if (!hasRooms || code !== null) return null;
  return (
    <button type="button" className="link" onClick={() => void openRoom()}>
      Abrir sala para todos acompanharem
    </button>
  );
}

export function RoomInvite() {
  const { code, inviting } = useHostRoom();
  if (!inviting) return null;
  return code === null ? <Opening /> : <Invite code={code} onClose={() => showInvite(false)} />;
}

function Opening() {
  const failed = useHostRoom().status === 'falhou';
  return (
    <Dialog title={failed ? 'A sala não abriu' : 'Abrindo a sala…'} onClose={giveUpRoom}>
      <p role="status">
        {failed
          ? 'Veja se há internet. A partida já começou e funciona normal sem a sala.'
          : 'O QR code para os outros acompanharem já aparece.'}
      </p>
      <div className="dialog-actions">
        <button type="button" className="button" onClick={giveUpRoom}>
          Jogar sem sala
        </button>
        {failed && (
          <button type="button" className="button button-primary" onClick={() => void openRoom()}>
            Tentar de novo
          </button>
        )}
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
