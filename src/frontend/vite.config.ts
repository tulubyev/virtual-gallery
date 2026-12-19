import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'spa-html-redirect',
      configureServer(server) {
        const spaRoutes = ['admin', 'curator', 'auction', 'gallery-3d', 'artwiki', 'rag',
          'staff', 'user', 'auction-participant', 'about', 'galleries', 'galleries-list', 'tours', 'tour-guide',
          'artworks', 'collections', 'partners', 'login', 'register', 'torgi', 'cards', 'rooms', 'legal', 'vr-gallery', 'virtual-gallery', 'new-features'];
        server.middlewares.use((req, _res, next) => {
          const clean = (req.url ?? '/').split('?')[0].replace(/\/$/, '');
          if (clean === '' || spaRoutes.some(r => clean === `/${r}` || clean === `/${r}.html` || clean.startsWith(`/${r}/`))) {
            req.url = '/react-app.html';
          }
          next();
        });
      },
    },
  ],
  publicDir: path.resolve(__dirname, '../../public'),
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5000,
    strictPort: true,
    host: true,
    allowedHosts: true,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/socket.io': {
        target: 'http://localhost:3001',
        ws: true,
      }
    },
  },
  build: {
    rollupOptions: {
      input: path.resolve(__dirname, 'react-app.html'),
      output: {
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
        manualChunks: {
          'vendor-router': ['react-router-dom'],
          'vendor-styled': ['styled-components'],
          'vendor-icons': ['lucide-react'],
          'vendor-charts': ['chart.js', 'react-chartjs-2'],
          'vendor-radix': [
            '@radix-ui/react-avatar',
            '@radix-ui/react-dialog',
            '@radix-ui/react-dropdown-menu',
            '@radix-ui/react-menubar',
            '@radix-ui/react-navigation-menu',
            '@radix-ui/react-select',
            '@radix-ui/react-slot',
          ],
          'vendor-motion': ['framer-motion'],
          'vendor-http': ['axios'],
          'vendor-three': ['three'],
          'vendor-r3f': ['@react-three/fiber'],
        },
      }
    }
  }
})
