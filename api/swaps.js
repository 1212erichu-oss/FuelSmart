const { askFoodSwap } = require('../ai-client');

function sendError(res, status, error) {
  console.error('Swap request fix:', error.fix || 'Check the server logs.');
  return res.status(status).json({ error: { message: error.message || 'I could not suggest a swap right now.', fix: error.fix || 'Check the server logs.' } });
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return sendError(res, 405, Object.assign(new Error('Use the swap form to ask for an alternative.'), { fix: 'Send a POST request to /api/swaps.' }));
  try {
    const input = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const food = String(input.food || '').trim().slice(0, 120);
    if (!food) return sendError(res, 400, Object.assign(new Error('Tell me which food you want to swap.'), { fix: 'Enter one food in the swap form.' }));
    const answer = await askFoodSwap({ food, available: String(input.available || '').trim().slice(0, 300), preferences: String(input.preferences || '').trim().slice(0, 300) });
    return res.status(200).json(answer);
  } catch (error) {
    return sendError(res, 502, error);
  }
};
