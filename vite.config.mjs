import { defineConfig } from 'vite'

export default defineConfig({
  server: {
    proxy: { '/api': `http://127.0.0.1:${process.env.PORT || 3000}` },
  },
  plugins: [
    {
      name: 'application-entry',
      transformIndexHtml: {
        order: 'pre',
        handler: () => [
          {
            tag: 'script',
            attrs: { type: 'module', src: '/src/main.ts' },
            injectTo: 'body',
          },
        ],
      },
    },
  ],
})
