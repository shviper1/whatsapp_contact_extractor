import { defineConfig } from 'vite';

export default defineConfig({
    build: {
        lib: {
            entry: {
                'popup-bundle': 'popup-main.js'
            },
            formats: ['es']
        },
        rollupOptions: {
            output: {
                dir: 'dist',
                entryFileNames: '[name].js',
                format: 'es'
            }
        }
    }
});
