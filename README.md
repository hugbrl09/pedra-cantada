# Pedra Cantada

Painel para acompanhar o bingo da família. Quem canta os números toca na bola que
saiu, e o app responde na hora se ela já tinha saído, quem bateu e quanto é o prêmio.

É um PWA: um site que se instala no Android e no iPhone e funciona sem internet
depois de aberto uma vez. As partidas ficam salvas só no próprio celular.

**Abrir ou instalar:** https://hugbrl09.github.io/pedra-cantada/

## O que faz

- **Painel:** marca as bolas chamadas, mostra cada uma em tela cheia, avisa quando uma repete e
  desfaz enganos
- **Conferir:** copia a linha da cartela numa 5x5 na tela e diz se bateu e em qual bola fechou
- **Bolas:** lista o que deve estar na mesa e no globo, para achar bola perdida
- **Ganhadores:** guarda quem bateu, aponta empates e desempata na pedra maior
- **Caixa:** soma as cartelas vendidas e divide o prêmio
- **Sala ao vivo:** quem marca abre uma sala, e os outros acompanham no celular ou na TV por
  um código de 6 números ou QR code

## Regras do jogo

- Cartela 5x5 com FREE no meio, de 1 a 75: B até 15, I até 30, N até 45, G até 60 e O até 75.
- O globo pode ter 75 ou 90 bolas. As de 76 a 90 não existem na cartela.
- Valem horizontal, vertical, cartela cheia e, se escolhido na criação, diagonal.
- Quantas linhas cada cartela pode ganhar também se escolhe: uma só, ou uma de cada (uma na
  horizontal e uma na vertical, em qualquer posição). Depois disso, só com cartela cheia. O
  limite é por cartela, não por pessoa.
- O número da cartela é opcional ao registrar. Se fizer falta para aplicar o limite, o app
  pergunta se é a mesma cartela.
- As duas escolhas podem mudar com a partida andando, em Ganhadores.
- As bolas da pedra maior não contam como chamadas.

O que vem pela frente está no [roadmap](ROADMAP.md).

## Sala ao vivo

- A sala abre junto com a partida, se quem marca quiser, e já mostra o QR code.
- Dá para entrar pela câmera do celular, pelo leitor de QR code do app ou digitando o código. A
  leitura acontece no aparelho, e nenhuma imagem é enviada.
- Só o celular que abriu a sala marca. Quem entra vê cada bola em tela cheia, as anteriores, o
  painel e o aviso de "Bateu!".
- A sala vale para várias partidas seguidas e se apaga depois de 12 horas sem bola marcada.
- O jogo não depende dela: sem internet, quem marca continua, e a sala se atualiza na volta.
- Só saem do celular os números chamados e o tipo de cada vitória. Nomes, cartelas e dinheiro
  ficam nele.

O servidor fica em `servidor/` e roda na Cloudflare, no plano grátis. O GitHub Pages não o
publica: depois de mudar algo ali, rode `npx wrangler login` (uma vez) e `npm run sala:publicar`.
O endereço dele fica em `VITE_ROOM_SERVER`, um segredo do GitHub Actions; sem isso, o app
esconde as salas. No computador, use arquivos `.env.development` (`http://localhost:8787`) e
`.env.production`, que não vão para o repositório. Se o app mudar de endereço, atualize
`ORIGINS` em `servidor/wrangler.jsonc`.

## Rodar

Precisa do Node 24.

```bash
npm install
npm run dev           # no computador
npm run sala          # servidor das salas, junto com o de cima
npm run dev:celular   # para abrir no celular pela mesma rede Wi-Fi
npm run check         # tipos, lint e testes
npm run build         # gera o site em dist/
```

O modo offline só existe na versão gerada (`npm run build && npm run preview`) e
precisa de HTTPS ou `localhost`.

## Publicar

Cada envio para a `main` roda as verificações e, se passarem, publica no GitHub Pages.
Quem já instalou vê o botão Atualizar na tela inicial do app.

## Organização

| Pasta | Conteúdo |
|---|---|
| `src/domain` | Regras do bingo, sem depender de tela |
| `src/storage` | Salvamento no celular |
| `src/app` | Estado, rotas, conexão com a sala e recursos do aparelho |
| `servidor` | Servidor das salas ao vivo |
| `src/screens` | Telas |
| `src/components` | Peças usadas em várias telas |
| `src/styles/tokens.css` | Todas as cores e medidas |

Para trocar o ícone, edite `public/icon.svg` e rode `npm run icons`. A textura de papel
sai de `npm run papel`.

As fontes Libre Baskerville e Work Sans são livres (SIL Open Font License 1.1).
