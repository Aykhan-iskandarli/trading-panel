import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: {
            assets: path.resolve(__dirname, './src/assets'),
            core: path.resolve(__dirname, './src/core'),
            pages: path.resolve(__dirname, './src/pages'),
            router: path.resolve(__dirname, './src/router'),
            store: path.resolve(__dirname, './src/store'),
            journal: path.resolve(__dirname, './src/journal'),
        },
    },
    // The trading journal (src/journal) is written in SASS: its @use 'journal/...' paths start at src.
    css: {
        preprocessorOptions: {
            scss: {
                loadPaths: [path.resolve(__dirname, './src')],
            },
        },
    },
    server: {
        port: 3100,
        // A Cloudflare quick tunnel (testing the Telegram login on a public https address).
        allowedHosts: ['.trycloudflare.com'],
        // The FastAPI backend (npm start from the repo root, or uvicorn api.main:app --port 8001);
        // same origin, no CORS needed. API_PORT follows scripts/dev.mjs.
        proxy: {
            '/api': `http://127.0.0.1:${process.env.API_PORT ?? '8001'}`,
        },
    },
});
