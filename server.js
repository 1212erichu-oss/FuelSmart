const http = require('http');
const fs = require('fs');
const path = require('path');
const { askOpenAI, askSnackIdeas, askFoodSwap } = require('./ai-client');

const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const PORT = Number(process.env.PORT || 3000);

function sendJson(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(body));
}

function serveFile(request, response) {
  const requested = request.url === '/' ? '/index.html' : request.url;
  const safePath = path.normalize(requested).replace(/^([.][.][\\/])+/, '');
  const file = path.join(PUBLIC, safePath);
  if (!file.startsWith(PUBLIC) || !fs.existsSync(file)) { response.writeHead(404); response.end('Not found'); return; }
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  response.writeHead(200, { 'Content-Type': `${types[path.extname(file)] || 'text/plain'}; charset=utf-8` });
  response.end(fs.readFileSync(file));
}

const server = http.createServer((request, response) => {
  if (request.method === 'POST' && request.url === '/api/check') {
    let body = '';
    request.on('data', (chunk) => { body += chunk; if (body.length > 10000) request.destroy(); });
    request.on('end', async () => {
      try {
        const input = JSON.parse(body);
        const options = Array.isArray(input.options) ? input.options.filter(Boolean).slice(0, 20) : [];
        if (!options.length) return sendJson(response, 400, { error: { message: 'Add at least one lunch option.', fix: 'Enter one or more foods separated by commas.' } });
        const answer = await askOpenAI({ options, preferences: String(input.preferences || '').slice(0, 300), budget: String(input.budget || '').slice(0, 100) });
        sendJson(response, 200, answer);
      } catch (error) {
        console.error('Request fix:', error.fix || 'Check the server logs.');
        sendJson(response, 502, { error: { message: error.message || 'I could not answer right now.', fix: error.fix || 'Check the server logs.' } });
      }
    });
    return;
  }
  if (request.method === 'POST' && request.url === '/api/snacks') {
    let body = '';
    request.on('data', (chunk) => { body += chunk; if (body.length > 10000) request.destroy(); });
    request.on('end', async () => {
      try {
        const input = JSON.parse(body);
        const ideas = await askSnackIdeas({ available: String(input.available || '').trim().slice(0, 300), preferences: String(input.preferences || '').trim().slice(0, 300) });
        sendJson(response, 200, ideas);
      } catch (error) {
        console.error('Snack request fix:', error.fix || 'Check the server logs.');
        sendJson(response, 502, { error: { message: error.message || 'I could not make snack ideas right now.', fix: error.fix || 'Check the server logs.' } });
      }
    });
    return;
  }
  if (request.method === 'POST' && request.url === '/api/swaps') {
    let body = '';
    request.on('data', (chunk) => { body += chunk; if (body.length > 10000) request.destroy(); });
    request.on('end', async () => {
      try {
        const input = JSON.parse(body);
        const food = String(input.food || '').trim().slice(0, 120);
        if (!food) return sendJson(response, 400, { error: { message: 'Tell me which food you want to swap.', fix: 'Enter one food in the swap form.' } });
        const answer = await askFoodSwap({ food, available: String(input.available || '').trim().slice(0, 300), preferences: String(input.preferences || '').trim().slice(0, 300) });
        sendJson(response, 200, answer);
      } catch (error) {
        console.error('Swap request fix:', error.fix || 'Check the server logs.');
        sendJson(response, 502, { error: { message: error.message || 'I could not suggest a swap right now.', fix: error.fix || 'Check the server logs.' } });
      }
    });
    return;
  }
  if (request.method === 'POST' && request.url === '/api/reports') {
    let body = '';
    request.on('data', (chunk) => { body += chunk; if (body.length > 12000) request.destroy(); });
    request.on('end', () => {
      try {
        const input = JSON.parse(body);
        const allowedKinds = new Set(['lunch', 'snack', 'swap', 'other']);
        const kind = allowedKinds.has(input.kind) ? input.kind : 'other';
        const details = String(input.details || '').trim().slice(0, 500);
        if (!details) return sendJson(response, 400, { error: { message: 'Tell us what seemed wrong with the advice.', fix: 'Write a short description before sending.' } });
        const advice = String(input.advice || '').trim().slice(0, 500);
        console.info('FuelSmart report:', JSON.stringify({ kind, details, advice }));
        sendJson(response, 201, { ok: true, message: 'Thanks. Your report was sent for review.' });
      } catch {
        sendJson(response, 400, { error: { message: 'The report could not be sent.', fix: 'Try again with a short description.' } });
      }
    });
    return;
  }
  serveFile(request, response);
});

server.listen(PORT, () => console.log(`FuelSmart is running at http://localhost:${PORT}`));
