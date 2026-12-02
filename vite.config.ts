import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/study-buddy/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      base: '/study-buddy/',
      includeAssets: ['icons/*.png'],
      manifest: {
        name: 'boddy 学习搭子',
        short_name: 'boddy',
        description: '学习搭子 - 你的学习伙伴',
        theme_color: '#4f46e5',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/study-buddy/',
        icons: [
          {
            src: '/study-buddy/icons/icon-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/study-buddy/icons/icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
        ],
      },
    }),
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    css: false,
  },
});
