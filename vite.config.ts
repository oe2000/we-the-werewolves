/// <reference types="node" />
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// GitHub Pages serves a project site from /<repo-name>/.
// Override with VITE_BASE=/other-name/ if the repo is named differently.
const base = process.env.VITE_BASE ?? '/we-the-werewolves/'

export default defineConfig({
  base,
  plugins: [react()],
  server: { host: true },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
