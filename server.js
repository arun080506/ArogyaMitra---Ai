import 'dotenv/config';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@libsql/client';
import { generateAiAssistantReply, resolveAiConfig } from './server/aiAssistant.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, 'dist');
const port = Number(process.env.PORT ?? 8787);
const MAX_BODY_BYTES = 6 * 1024 * 1024;
const RATE_LIMIT_WINDOW_MS = Math.max(10_000, Number(process.env.API_RATE_LIMIT_WINDOW_MS) || 60_000);
const RATE_LIMIT_MAX = Math.max(1, Number(process.env.API_RATE_LIMIT_MAX) || 20);
const assistantRateLimits = new Map();

function applySecurityHeaders(response) {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('X-Frame-Options', 'DENY');
  response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');
  response.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  if (process.env.NODE_ENV === 'production') {
    response.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
}

function isAssistantRateLimited(request, response) {
  const forwardedFor = request.headers['x-forwarded-for'];
  const clientIp = typeof forwardedFor === 'string'
    ? forwardedFor.split(',').pop().trim()
    : request.socket.remoteAddress || 'unknown';
  const now = Date.now();
  let bucket = assistantRateLimits.get(clientIp);

  if (!bucket || now - bucket.startedAt >= RATE_LIMIT_WINDOW_MS) {
    bucket = { startedAt: now, count: 0 };
    assistantRateLimits.set(clientIp, bucket);
  }

  bucket.count += 1;
  if (bucket.count > RATE_LIMIT_MAX) {
    const retryAfter = Math.max(1, Math.ceil((bucket.startedAt + RATE_LIMIT_WINDOW_MS - now) / 1000));
    response.setHeader('Retry-After', String(retryAfter));
    sendJson(response, 429, { error: 'Too many assistant requests. Please wait and try again.' });
    return true;
  }

  if (assistantRateLimits.size > 5000) {
    for (const [ip, entry] of assistantRateLimits) {
      if (now - entry.startedAt > RATE_LIMIT_WINDOW_MS * 2) assistantRateLimits.delete(ip);
    }
    while (assistantRateLimits.size > 5000) {
      const oldestIp = assistantRateLimits.keys().next().value;
      if (oldestIp === undefined) break;
      assistantRateLimits.delete(oldestIp);
    }
  }
  return false;
}

const databaseConfigured = Boolean(process.env.TURSO_DATABASE_URL && process.env.TURSO_AUTH_TOKEN);
const client = databaseConfigured
  ? createClient({ url: process.env.TURSO_DATABASE_URL, authToken: process.env.TURSO_AUTH_TOKEN })
  : null;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  response.end(JSON.stringify(payload));
}

function cacheControlForPath(urlPath) {
  if (urlPath === '/sw.js' || urlPath === '/index.html' || urlPath === '/manifest.webmanifest' || urlPath === '/') {
    return 'no-cache';
  }
  if (urlPath.startsWith('/assets/')) {
    return 'public, max-age=31536000, immutable';
  }
  return 'public, max-age=3600';
}

async function resolveStaticFile(urlPath) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(urlPath);
  } catch {
    return null;
  }

  const relativePath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
  const candidate = path.resolve(DIST_DIR, relativePath);
  if (candidate !== DIST_DIR && !candidate.startsWith(`${DIST_DIR}${path.sep}`)) {
    return null;
  }

  try {
    const info = await stat(candidate);
    if (info.isFile()) {
      return { filePath: candidate, size: info.size, requestPath: decodedPath };
    }
  } catch {
    // Fall through to SPA index.html fallback below.
  }

  // Only fall back to index.html for navigation-like paths without a file extension.
  if (!path.extname(relativePath)) {
    const indexPath = path.join(DIST_DIR, 'index.html');
    try {
      const info = await stat(indexPath);
      if (info.isFile()) {
        return { filePath: indexPath, size: info.size, requestPath: '/index.html' };
      }
    } catch {
      return null;
    }
  }
  return null;
}

function readJsonBody(request, maxBytes = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    let totalBytes = 0;
    const chunks = [];
    let tooLarge = false;
    request.on('data', (chunk) => {
      if (tooLarge) return;
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        tooLarge = true;
        chunks.length = 0;
        const err = new Error('Request payload exceeds the 6 MB limit.');
        err.code = 'PAYLOAD_TOO_LARGE';
        reject(err);
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => {
      if (tooLarge) return;
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        const err = new Error('Invalid JSON request body.');
        err.code = 'INVALID_JSON';
        reject(err);
      }
    });
    request.on('error', reject);
  });
}

const server = createServer(async (request, response) => {
  applySecurityHeaders(response);
  const urlPath = (request.url || '/').split('?')[0];

  if (request.method === 'GET' && (urlPath === '/api/health' || urlPath === '/healthz')) {
    const aiConfig = resolveAiConfig();
    if (!client) {
      sendJson(response, 200, {
        status: 'ok',
        databaseConfigured: false,
        aiConfigured: aiConfig.configured,
        aiProvider: aiConfig.provider,
        syncEnabled: false,
      });
      return;
    }

    try {
      await client.execute('SELECT 1');
      sendJson(response, 200, {
        status: 'ok',
        databaseConfigured: true,
        aiConfigured: aiConfig.configured,
        aiProvider: aiConfig.provider,
        syncEnabled: false,
      });
    } catch (error) {
      console.error('Turso health check failed.', error);
      sendJson(response, 503, {
        status: 'database_unavailable',
        databaseConfigured: true,
        aiConfigured: aiConfig.configured,
        aiProvider: aiConfig.provider,
        syncEnabled: false,
      });
    }
    return;
  }

  if (request.method === 'GET' && urlPath === '/api/assistant/status') {
    const config = resolveAiConfig();
    sendJson(response, 200, {
      configured: config.configured,
      provider: config.provider,
      availableProviders: config.availableProviders,
      models: {
        gemini: config.geminiModel,
        openai: config.openaiModel,
      },
    });
    return;
  }

  if (request.method === 'POST' && urlPath === '/api/assistant') {
    if (isAssistantRateLimited(request, response)) return;
    try {
      const payload = await readJsonBody(request);
      const reply = await generateAiAssistantReply(payload);
      sendJson(response, 200, reply);
    } catch (error) {
      const code = error && typeof error === 'object' ? error.code : undefined;
      if (code === 'PAYLOAD_TOO_LARGE') {
        sendJson(response, 413, { error: error.message });
        return;
      }
      if (code === 'INVALID_JSON' || code === 'INVALID_INPUT') {
        sendJson(response, 400, { error: error.message });
        return;
      }
      if (code === 'AI_NOT_CONFIGURED') {
        sendJson(response, 503, { error: error.message, code: 'AI_NOT_CONFIGURED' });
        return;
      }
      console.error('AI assistant request failed.', error);
      sendJson(response, 502, {
        error: 'The AI provider request failed. Please retry or use offline mode.',
      });
    }
    return;
  }

  if (request.method === 'POST' && urlPath === '/api/sync') {
    request.resume();
    sendJson(response, 503, {
      error: 'Cloud sync is disabled until authenticated access is configured.',
      syncEnabled: false,
    });
    return;
  }

  if ((request.method === 'GET' || request.method === 'HEAD') && !urlPath.startsWith('/api/')) {
    const resolved = await resolveStaticFile(urlPath);
    if (resolved) {
      const ext = path.extname(resolved.filePath).toLowerCase();
      response.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Content-Length': resolved.size,
        'Cache-Control': cacheControlForPath(resolved.requestPath),
      });
      if (request.method === 'HEAD') {
        response.end();
        return;
      }
      createReadStream(resolved.filePath).pipe(response);
      return;
    }
  }

  sendJson(response, 404, { error: 'Not found.' });
});

server.listen(port, () => {
  const aiConfig = resolveAiConfig();
  const aiLabel = aiConfig.configured ? `AI ready (${aiConfig.provider})` : 'AI not configured (set GEMINI_API_KEY or OPENAI_API_KEY in .env)';
  console.log(`ArogyaMitra server listening on port ${port} — ${aiLabel}.`);
});

function closeServer() {
  server.close();
  void client?.close();
}

process.on('SIGINT', closeServer);
process.on('SIGTERM', closeServer);
