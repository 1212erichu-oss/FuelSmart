const $ = (selector) => document.querySelector(selector);
const saved = FuelStorage.read();
let lastAiAdvice = '';

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#039;', '"': '&quot;' }[character]));
}

function energyReason(food) {
  return food.energy || FuelStorage.sample.find((item) => item.name === food.name)?.energy || 'This food can be part of a balanced meal and provide fuel.';
}

function renderPlate() {
  const groups = new Set(saved.plate.map((food) => food.group));
  const needed = ['protein', 'grain', 'fruit', 'vegetable', 'dairy'];
  $('#plate-list').innerHTML = saved.plate.length
    ? saved.plate.map((food) => `<li><div><strong>${escapeHtml(food.name)}</strong><p class="food-energy"><b>Why it helps:</b> ${escapeHtml(energyReason(food))}</p></div><small>${escapeHtml(food.group)}</small></li>`).join('')
    : '<li class="muted">No foods added yet.</li>';
  $('#plate-status').innerHTML = needed.map((group) => `<span class="${groups.has(group) ? 'done' : ''}">${groups.has(group) ? '✓' : '○'} ${group}</span>`).join('');
  $('#plate-message').textContent = groups.size >= 3 ? 'Nice start. Add more groups when they are available.' : 'Try to include at least three different food groups.';
}

function renderFoodChoices() {
  $('#food-choices').innerHTML = FuelStorage.sample.map((food, index) => `<button class="food-choice" data-index="${index}" aria-label="Add ${escapeHtml(food.name)}. Why it helps: ${escapeHtml(energyReason(food))}"><strong>${escapeHtml(food.name)}</strong><span><b>Why it helps:</b> ${escapeHtml(energyReason(food))}</span></button>`).join('');
  document.querySelectorAll('.food-choice').forEach((button) => button.addEventListener('click', () => {
    const food = FuelStorage.sample[Number(button.dataset.index)];
    if (!saved.plate.some((item) => item.name === food.name)) saved.plate.push(food);
    FuelStorage.write({ plate: saved.plate }); renderPlate();
  }));
}

function showAnswer(answer) {
  lastAiAdvice = JSON.stringify({ kind: 'lunch', answer }).slice(0, 500);
  $('#report-kind').value = 'lunch';
  const pick = (answer.pick || []).map(escapeHtml).join(', ') || 'See the chart below';
  const chart = (answer.chart || []).map((item) => `<tr><td>${escapeHtml(item.food)}</td><td>${escapeHtml(item.role)}</td></tr>`).join('');
  const reasons = (answer.reasons || []).map((item) => `<li><strong>${escapeHtml(item.food)}:</strong> ${escapeHtml(item.why)}</li>`).join('');
  $('#answer').innerHTML = `<div class="pick"><span>Balanced pick</span><strong>${pick}</strong></div><table><thead><tr><th>Food</th><th>Why it helps</th></tr></thead><tbody>${chart}</tbody></table>${reasons ? `<ul class="reasons">${reasons}</ul>` : ''}<p class="note">${escapeHtml(answer.note || 'Choose what feels right for you. You do not need to skip meals.')}</p>`;
}

function showSnackAnswer(answer) {
  lastAiAdvice = JSON.stringify({ kind: 'snack', answer }).slice(0, 500);
  $('#report-kind').value = 'snack';
  const snacks = Array.isArray(answer.snacks) ? answer.snacks : [];
  const cards = snacks.map((snack) => `<article class="snack-idea"><h3>${escapeHtml(snack.name || 'Snack idea')}</h3><p><strong>Why it helps:</strong> ${escapeHtml(snack.why || 'It can be part of a balanced snack.')}</p><p><strong>How to pack it:</strong> ${escapeHtml(snack.pack || 'Pack it in a clean container.')}</p></article>`).join('');
  $('#snack-answer').innerHTML = `${cards ? `<div class="snack-results">${cards}</div>` : '<p class="error">The AI did not return snack ideas. Please try again.</p>'}<p class="note">${escapeHtml(answer.note || 'Choose foods that work for you. Ask a trusted adult about allergies or health concerns.')}</p>`;
}

function showSwapAnswer(answer) {
  lastAiAdvice = JSON.stringify({ kind: 'swap', answer }).slice(0, 500);
  $('#report-kind').value = 'swap';
  $('#swap-answer').innerHTML = `<div class="swap-result"><span class="swap-label-result">Try this instead</span><h3>${escapeHtml(answer.swap || 'A balanced alternative')}</h3><p><strong>Why it may help:</strong> ${escapeHtml(answer.why || 'It can add balance to your meal.')}</p><p><strong>Simple tip:</strong> ${escapeHtml(answer.try || 'Choose the option that works for you.')}</p></div><p class="note">${escapeHtml(answer.note || 'The original food can still fit sometimes. Ask a trusted adult about allergies or health concerns.')}</p>`;
}

$('#check-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = $('#check-button');
  const options = $('#lunch-options').value.split(',').map((item) => item.trim()).filter(Boolean);
  $('#answer').innerHTML = '<div class="thinking">Thinking…</div>';
  button.disabled = true;
  try {
    const response = await fetch('/api/check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ options, preferences: $('#preferences').value, budget: $('#budget').value }) });
    const answer = await response.json();
    if (!response.ok) {
      const failure = answer.error || {};
      throw new Error(failure.message || 'Try again.');
    }
    showAnswer(answer);
  } catch (error) { $('#answer').innerHTML = `<p class="error">${escapeHtml(error.message || 'Please try again.')}</p>`; }
  finally { button.disabled = false; }
});

$('#snack-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = $('#snack-button');
  $('#snack-answer').innerHTML = '<div class="thinking">Thinking…</div>';
  button.disabled = true;
  try {
    const response = await fetch('/api/snacks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ available: $('#snack-available').value, preferences: $('#snack-preferences').value }) });
    const answer = await response.json();
    if (!response.ok) {
      const failure = answer.error || {};
      throw new Error(failure.message || 'Try again.');
    }
    showSnackAnswer(answer);
  } catch (error) { $('#snack-answer').innerHTML = `<p class="error">${escapeHtml(error.message || 'Please try again.')}</p>`; }
  finally { button.disabled = false; }
});

$('#swap-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = $('#swap-button');
  $('#swap-answer').innerHTML = '<div class="thinking">Thinking…</div>';
  button.disabled = true;
  try {
    const response = await fetch('/api/swaps', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ food: $('#swap-food').value, available: $('#swap-available').value, preferences: $('#swap-preferences').value }) });
    const answer = await response.json();
    if (!response.ok) {
      const failure = answer.error || {};
      throw new Error(failure.message || 'Try again.');
    }
    showSwapAnswer(answer);
  } catch (error) { $('#swap-answer').innerHTML = `<p class="error">${escapeHtml(error.message || 'Please try again.')}</p>`; }
  finally { button.disabled = false; }
});

$('#report-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = $('#report-button');
  const result = $('#report-result');
  result.textContent = 'Sending…';
  button.disabled = true;
  try {
    const response = await fetch('/api/reports', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: $('#report-kind').value, details: $('#report-details').value, advice: lastAiAdvice }) });
    const answer = await response.json();
    if (!response.ok) {
      const failure = answer.error || {};
      throw new Error(failure.message || 'The report could not be sent.');
    }
    result.className = 'report-result success';
    result.textContent = answer.message || 'Thanks. Your report was sent for review.';
    $('#report-details').value = '';
  } catch (error) {
    result.className = 'report-result error';
    result.textContent = error.message || 'The report could not be sent.';
  } finally { button.disabled = false; }
});

renderFoodChoices();
renderPlate();
