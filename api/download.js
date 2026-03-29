import https from 'https';
import http from 'http';

/**
 * Vercel Serverless Function — /api/download
 * 
 * Faz o download de um arquivo GLB da Tripo3D e o retorna para o browser,
 * contornando CORS e problemas de SNI.
 * 
 * Uso: GET /api/download?url=<url_encoded>
 */
export default function handler(req, res) {
  // Apenas GET
  if (req.method !== 'GET') {
    res.status(405).end('Method Not Allowed');
    return;
  }

  const rawUrl = req.query.url;
  if (!rawUrl) {
    res.status(400).end('Missing url query param');
    return;
  }

  let targetUrl;
  try {
    targetUrl = decodeURIComponent(rawUrl);
  } catch {
    res.status(400).end('Invalid url encoding');
    return;
  }

  // Validar que é uma URL da Tripo3D
  if (!targetUrl.includes('tripo3d') && !targetUrl.startsWith('https://')) {
    res.status(403).end('URL not allowed');
    return;
  }

  const protocol = targetUrl.startsWith('https') ? https : http;

  const proxyReq = protocol.get(targetUrl, (proxyRes) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');

    // Repassar content-type e outros headers
    const passHeaders = ['content-type', 'content-length', 'content-disposition'];
    passHeaders.forEach(h => {
      if (proxyRes.headers[h]) {
        res.setHeader(h, proxyRes.headers[h]);
      }
    });

    res.writeHead(proxyRes.statusCode || 200);
    proxyRes.pipe(res);
  });

  proxyReq.on('error', (err) => {
    console.error('Download proxy error:', err.message);
    res.status(502).end('Proxy Error: ' + err.message);
  });

  proxyReq.setTimeout(30000, () => {
    proxyReq.destroy();
    res.status(504).end('Gateway Timeout');
  });
}
