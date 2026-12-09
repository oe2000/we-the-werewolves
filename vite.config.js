import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
// Relative asset paths, so one build runs from anywhere: the root of a domain,
// a GitHub Pages project sub-path, a CDN proxy, or a folder on disk. The app is
// a single screen state machine with no router and no sub-paths of its own,
// which is what makes a relative base safe here.
export default defineConfig({
    base: './',
    plugins: [react()],
    server: { host: true },
    test: {
        environment: 'node',
        include: ['src/**/*.test.ts'],
    },
});
