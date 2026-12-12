import 'dotenv/config';
import { createServer } from 'node:http';
import { createClient } from '@libsql/client';
import { generateAiAssistantReply, resolveAiConfig } from './server/aiAssistant.js';

const port = Number(process.env.PORT ?? 8787);
const MAX_BODY_BYTES = 6 * 1024 * 1024;
const databaseConfigured = Boolean(process.env.TURSO_DATABASE_URL && process.env.TURSO_AUTH_TOKEN);
const client = databaseConfigured
  ? createClient({ url: process.env.TURSO_DATABASE_URL, authToken: process.env.TURSO_AUTH_TOKEN })
  : null;

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  response.end(JSON.stringify(payload));
}

function readJsonBody(request, maxBytes = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    let totalBytes = 0;
    const chunks = [];
    request.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        const err = new Error('Request payload exceeds the 6 MB limit.');
        err.code = 'PAYLOAD_TOO_LARGE';
        reject(err);
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => {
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
  const urlPath = (request.url || '/').split('?')[0];

  if (request.method === 'GET' && urlPath === '/api/health') {
    if (!client) {
      sendJson(response, 503, { status: 'setup_required', databaseConfigured: false, syncEnabled: false });
      return;
    }

    try {
      await client.execute('SELECT 1');
      sendJson(response, 200, { status: 'ok', databaseConfigured: true, syncEnabled: false });
    } catch (error) {
      console.error('Turso health check failed.', error);
      sendJson(response, 503, { status: 'database_unavailable', databaseConfigured: true, syncEnabled: false });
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
        error: error instanceof Error ? error.message : 'AI assistant request failed.',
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

  sendJson(response, 404, { error: 'Not found.' });
});

server.listen(port, () => {
  const aiConfig = resolveAiConfig();
  const aiLabel = aiConfig.configured ? `AI ready (${aiConfig.provider})` : 'AI not configured (set GEMINI_API_KEY or OPENAI_API_KEY in .env)';
  console.log(`ArogyaMitra API listening on port ${port} — ${aiLabel}.`);
});

function closeServer() {
  server.close();
  void client?.close();
}

process.on('SIGINT', closeServer);
process.on('SIGTERM', closeServer);
