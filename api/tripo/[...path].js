import https from 'https';
import http from 'http';

/**
 * Vercel Serverless Function — /api/tripo/[...path]
 * 
 * Proxy reverso para a API Tripo3D (https://api.tripo3d.ai/v2/openapi).
 * Necessário para evitar CORS em produção.
 * 
 * Roteamento:
 *   POST /api/tripo/upload       → POST https://api.tripo3d.ai/v2/openapi/upload
 *   POST /api/tripo/task         → POST https://api.tripo3d.ai/v2/openapi/task
 *   GET  /api/tripo/task/:id     → GET  https://api.tripo3d.ai/v2/openapi/task/:id
 */
export default function handler(req, res) {
  // CORS preflight
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.status(200).end();
    return;
  }

  // Extrair o path após /api/tripo
  const fullPath = req.url || '/';
  const tripoPath = fullPath.replace(/^\/api\/tripo/, '');
  const targetUrl = `https://api.tripo3d.ai/v2/openapi${tripoPath}`;

  const targetParsed = new URL(targetUrl);

  // Headers a repassar (excluir host)
  const requestHeaders = { ...req.headers };
  delete requestHeaders['host'];

  const options = {
    hostname: targetParsed.hostname,
    port: 443,
    path: targetParsed.pathname + (targetParsed.search || ''),
    method: req.method,
    headers: requestHeaders,
  };

  const proxyReq = https.request(options, (proxyRes) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.writeHead(proxyRes.statusCode || 200, {
      'content-type': proxyRes.headers['content-type'] || 'application/json',
    });
    proxyRes.pipe(res);
  });

  proxyReq.on('error', (err) => {
    console.error('Tripo proxy error:', err.message);
    res.status(502).json({ error: 'Proxy Error', message: err.message });
  });

  proxyReq.setTimeout(60000, () => {
    proxyReq.destroy();
    res.status(504).json({ error: 'Timeout' });
  });

  // Repassar body da requisição
  req.pipe(proxyReq);
}
