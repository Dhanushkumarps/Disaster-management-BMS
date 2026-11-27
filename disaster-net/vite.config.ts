import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import basicSsl from '@vitejs/plugin-basic-ssl'
import type { PluginOption } from 'vite'

function simpleSignalingHub(): PluginOption {
  let clients: import('http').ServerResponse[] = [];
  
  // Keep-alive to prevent phones/browsers from dropping inactive connections
  setInterval(() => {
    clients.forEach(c => {
      try {
        c.write(': ping\n\n');
      } catch { /* client disconnected */ }
    });
  }, 15000);

  return {
    name: 'simple-signaling-hub',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        // Automatically handle CORS preflight for mobile browsers
        if (req.url?.startsWith('/api/mesh/')) {
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
          res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
          if (req.method === 'OPTIONS') {
            res.writeHead(204);
            res.end();
            return;
          }
        }

        // SSE Subscription Endpoint
        if (req.url?.startsWith('/api/mesh/subscribe')) {
          res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
          });
          // Immediately flush headers so browser EventSource transitions to OPEN
          res.write('retry: 5000\n\n');
          
          clients.push(res);
          req.on('close', () => {
            clients = clients.filter(c => c !== res);
          });
          return;
        }
        
        // SSE Broadcast Endpoint
        if (req.url?.startsWith('/api/mesh/broadcast') && req.method === 'POST') {
          let body = '';
          req.on('data', chunk => body += chunk);
          req.on('end', () => {
            clients.forEach(c => {
              try {
                c.write(`data: ${body}\n\n`);
              } catch { /* client disconnected */ }
            });
            res.end('ok');
          });
          return;
        }
        next();
      });
    }
  };
}

export default defineConfig({
  server: {
    host: true,
  },
  plugins: [
    basicSsl(),
    react(),
    simpleSignalingHub(),
    VitePWA({
      registerType: 'prompt', // Use prompt instead of autoUpdate to ensure the install prompt fires
      injectRegister: 'auto',
      includeAssets: ['favicon.ico', 'favicon.svg', 'apple-touch-icon.png'],
      devOptions: {
        enabled: true,
      },
      manifest: {
        name: 'DisasterNet Emergency Systems',
        short_name: 'DisasterNet',
        description: 'Offline-first disaster communication mesh network',
        theme_color: '#0a0f1a',
        background_color: '#0a0f1a',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/',
        start_url: '/',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        maximumFileSizeToCacheInBytes: 15 * 1024 * 1024, // 15MB to allow large model/assets to cache
        // Clean up old caches on update
        cleanupOutdatedCaches: true,
        // Make sure it takes control instantly
        clientsClaim: true,
        skipWaiting: true,
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/[abc]\.tile\.openstreetmap\.org\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'osm-tiles',
              expiration: {
                maxEntries: 2000,
                maxAgeSeconds: 60 * 60 * 24 * 30
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts',
              expiration: {
                maxEntries: 20,
                maxAgeSeconds: 60 * 60 * 24 * 365
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          }
        ]
      }
    })
  ],
})
