import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relativo para funcionar tanto em usuario.github.io/pedra-cantada/ quanto na
  // raiz de um domínio.
  base: './',
  plugins: [
    react(),
    VitePWA({
      // "prompt": uma versão nova nunca recarrega o app no meio da partida.
      registerType: 'prompt',
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png', 'icon.svg'],
      manifest: {
        name: 'Pedra Cantada',
        short_name: 'Pedra Cantada',
        description: 'Controle das bolas chamadas no bingo da família.',
        lang: 'pt-BR',
        display: 'standalone',
        orientation: 'any',
        start_url: './',
        scope: './',
        theme_color: '#8fd0f3',
        background_color: '#8fd0f3',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webp,woff2}'],
        navigateFallback: 'index.html',
      },
    }),
  ],
  test: {
    projects: [
      {
        // Regras puras: sem navegador simulado, rodam bem mais rápido.
        extends: true,
        test: {
          name: 'regras',
          environment: 'node',
          include: ['src/domain/**/*.test.ts'],
        },
      },
      {
        // Roda o servidor das salas de verdade, no simulador da Cloudflare.
        extends: true,
        test: {
          name: 'servidor',
          environment: 'node',
          include: ['servidor/**/*.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'telas',
          environment: 'jsdom',
          // Reaproveita o navegador simulado, ainda isolando cada arquivo.
          pool: 'vmThreads',
          env: { VITE_ROOM_SERVER: 'http://sala.teste' },
          setupFiles: './src/test/setup.ts',
          include: ['src/**/*.test.{ts,tsx}'],
          exclude: ['src/domain/**'],
        },
      },
    ],
  },
});
