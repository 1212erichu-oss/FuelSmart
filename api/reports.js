const allowedKinds = new Set(['lunch', 'snack', 'swap', 'other']);

function sendError(res, status, message, fix) {
  return res.status(status).json({ error: { message, fix } });
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return sendError(res, 405, 'Use the report form to send feedback.', 'Send a POST request to /api/reports.');
  try {
    const input = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const kind = allowedKinds.has(input.kind) ? input.kind : 'other';
    const details = String(input.details || '').trim().slice(0, 500);
    if (!details) return sendError(res, 400, 'Tell us what seemed wrong with the advice.', 'Write a short description before sending.');
    const advice = String(input.advice || '').trim().slice(0, 500);
    console.info('FuelSmart report:', JSON.stringify({ kind, details, advice }));
    return res.status(201).json({ ok: true, message: 'Thanks. Your report was sent for review.' });
  } catch {
    return sendError(res, 400, 'The report could not be sent.', 'Try again with a short description.');
  }
};
