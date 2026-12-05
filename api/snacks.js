const { askSnackIdeas } = require('../ai-client');

function sendError(res, status, error) {
  console.error('Snack request fix:', error.fix || 'Check the server logs.');
  return res.status(status).json({ error: { message: error.message || 'I could not make snack ideas right now.', fix: error.fix || 'Check the server logs.' } });
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return sendError(res, 405, Object.assign(new Error('Use the snack form to ask for ideas.'), { fix: 'Send a POST request to /api/snacks.' }));
  try {
    const input = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const available = String(input.available || '').trim().slice(0, 300);
    const preferences = String(input.preferences || '').trim().slice(0, 300);
    const ideas = await askSnackIdeas({ available, preferences });
    return res.status(200).json(ideas);
  } catch (error) {
    return sendError(res, 502, error);
  }
};
