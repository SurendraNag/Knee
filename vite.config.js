import { defineConfig } from 'vite';
import { resolve } from 'node:path';
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 900, rollupOptions: { input: { main: resolve(__dirname, 'index.html'), leg: resolve(__dirname, 'leg.html'), body: resolve(__dirname, 'body.html'), exercises: resolve(__dirname, 'exercises.html'), hand: resolve(__dirname, 'hand.html'), shoulder: resolve(__dirname, 'shoulder.html'), spine: resolve(__dirname, 'spine.html'), head: resolve(__dirname, 'head.html'), pain: resolve(__dirname, 'pain.html'), spineMove: resolve(__dirname, 'spine-move.html'), kneeMove: resolve(__dirname, 'knee-move.html'), backMove: resolve(__dirname, 'back-move.html'), liver: resolve(__dirname, 'liver.html'), heart: resolve(__dirname, 'heart.html'), embed: resolve(__dirname, 'embed.html'), privacy: resolve(__dirname, 'privacy.html') } } },
});
