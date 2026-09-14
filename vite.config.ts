import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
export default defineConfig({
  plugins: [react(), VitePWA({
    registerType: 'prompt', includeAssets: ['icon.svg', 'icon-192.png', 'icon-512.png'],
    manifest: { name: 'Device Tycoon · 裝置大亨', short_name: 'Device Tycoon', lang: 'zh-TW', start_url: '/', scope: '/', display: 'standalone', orientation: 'landscape', theme_color: '#101923', background_color: '#101923', icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }] },
    workbox: { globPatterns: ['**/*.{js,css,html,png,svg,woff2}'], maximumFileSizeToCacheInBytes: 5_000_000, navigateFallback: '/index.html' }
  })],
  build: { rollupOptions: { output: { manualChunks: { react: ['react', 'react-dom'], three: ['three', '@react-three/fiber', '@react-three/drei'] } } } }
});
