import { defineConfig } from 'vite';
import https from 'https';
import http from 'http';

// Plugin customizado para contornar qualquer bug de SNI ou CORS 
// fazendo o download nativo via NodeJS
const simpleProxyPlugin = () => ({
  name: 'simple-proxy',
  configureServer(server) {
    server.middlewares.use('/api/download', (req, res) => {
      try {
        const urlStr = req.url.split('?url=')[1];
        if (!urlStr) {
          res.statusCode = 400;
          res.end('Missing url');
          return;
        }
        const targetUrl = decodeURIComponent(urlStr);
        const protocol = targetUrl.startsWith('https') ? https : http;
        
        protocol.get(targetUrl, (proxyRes) => {
          res.setHeader('Access-Control-Allow-Origin', '*'); // Garante que o navegador aceite
          res.writeHead(proxyRes.statusCode, proxyRes.headers);
          proxyRes.pipe(res);
        }).on('error', (err) => {
          res.statusCode = 502;
          res.end('Proxy Error: ' + err.message);
        });
      } catch (err) {
        res.statusCode = 500;
        res.end(err.message);
      }
    });
  }
});

export default defineConfig({
  root: '.',
  publicDir: 'public',
  plugins: [simpleProxyPlugin()],
  build: {
    outDir: 'dist',
  },
  server: {
    port: 3000,
    open: true,
    proxy: {
      '/api/tripo': {
        target: 'https://api.tripo3d.ai/v2/openapi',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/tripo/, ''),
      },
    },
  },
});
