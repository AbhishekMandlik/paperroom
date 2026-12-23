'use strict';

const el = (id) => document.getElementById(id);
let confirmed = null;
let modelReady = false;

function selectedChapters() {
  return Array.from(el('chapters').querySelectorAll('input:checked'), (input) => Number(input.value));
}

function updatePaperControls() {
  el('paper-files').disabled = selectedChapters().length === 0;
  el('analyze').disabled = el('paper-files').disabled || !modelReady;
}

async function request(path, payload) {
  const response = await fetch(path, payload ? {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(payload),
  } : {});
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'The local request failed.');
  return data;
}

function showStatus() {
  request('/api/status').then((data) => {
    modelReady = data.model_ready;
    if (!el('chapters').children.length) {
      for (const chapter of data.chapters) {
        const label = document.createElement('label');
        label.className = 'chapter-choice';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.value = chapter.number;
        label.append(checkbox, ` Chapter ${chapter.number} · ${chapter.title}`);
        el('chapters').append(label);
      }
    }
    if (!el('chapter-scope').disabled) updatePaperControls();
    el('connection').textContent = data.model_ready
      ? `${data.model} ready · ${data.pages} indexed textbook pages`
      : `Waiting for ${data.model}. If the download hasn’t started, run ollama pull ${data.model}.`;
    if (!data.model_ready) setTimeout(showStatus, 5000);
  }).catch((error) => { el('connection').textContent = error.message; });
}
showStatus();

function preview(input, target) {
  for (const image of target.querySelectorAll('img')) URL.revokeObjectURL(image.src);
  target.replaceChildren();
  for (const [index, file] of Array.from(input.files).slice(0, 6).entries()) {
    const image = document.createElement('img');
    image.src = URL.createObjectURL(file);
    image.alt = `Selected page ${index + 1}`;
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', `Enlarge page ${index + 1}`);
    button.append(image);
    button.addEventListener('click', () => {
      el('full-image').src = image.src;
      el('full-image').alt = image.alt;
      el('image-dialog').showModal();
    });
    target.append(button);
  }
}
for (const prefix of ['paper', 'answer']) {
  const input = el(`${prefix}-files`);
  input.addEventListener('change', () => preview(input, el(`${prefix}-preview`)));
}

async function readPhotos(input) {
  const files = Array.from(input.files);
  if (files.length < 1 || files.length > 6) throw new Error('Select one to six photos.');
  return Promise.all(files.map((file) => {
    if (file.size > 5 * 1024 * 1024 || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      throw new Error('Select PNG, JPG or WebP images up to 5 MB each.');
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.onerror = () => reject(new Error('A selected photo could not be read.'));
      reader.readAsDataURL(file);
    });
  }));
}

function addQuestion(question = {}) {
  const row = document.createElement('fieldset');
  row.className = 'question';
  row.innerHTML = '<legend>Question</legend><label class="field">Number or subpart<input name="id" required></label><label class="field">Question text<textarea name="prompt" required dir="auto"></textarea></label><label class="field">Maximum marks<input name="marks" type="number" min=".5" max="100" step=".5" required></label><label class="field">Marking criteria / sample answer<textarea name="rubric" dir="auto" required></textarea></label><button type="button">Remove question</button>';
  for (const input of row.querySelectorAll('[name]')) input.value = question[input.name] ?? '';
  row.querySelector('button').onclick = () => { row.remove(); invalidate(); };
  el('extracted').append(row);
}

function invalidate() {
  confirmed = null;
  el('answer-files').disabled = true;
  el('grade').disabled = true;
  el('results').replaceChildren();
  el('answer-status').textContent = '';
}
el('add').onclick = () => { addQuestion(); invalidate(); };
el('confirm').addEventListener('input', invalidate);
el('chapters').addEventListener('change', () => {
  invalidate();
  el('confirm').hidden = true;
  el('paper-status').textContent = '';
  updatePaperControls();
});
el('paper-files').addEventListener('change', () => {
  invalidate();
  el('confirm').hidden = true;
});
el('paper-upload').addEventListener('submit', async (event) => {
  event.preventDefault();
  invalidate();
  const button = event.submitter;
  button.disabled = true;
  el('paper-files').disabled = true;
  el('chapter-scope').disabled = true;
  el('confirm').hidden = true;
  el('paper-status').textContent = 'Reading the question paper with Ollama…';
  try {
    const data = await request('/api/analyze', {
      chapters: selectedChapters(), images: await readPhotos(el('paper-files')),
    });
    el('instructions').value = data.instructions;
    el('extracted').replaceChildren();
    for (const question of data.questions) addQuestion(question);
    el('confirm').hidden = false;
    el('paper-status').textContent = 'Check the extraction and add the teacher’s marking criteria.';
  } catch (error) {
    el('paper-status').textContent = error.message;
  } finally {
    el('chapter-scope').disabled = false;
    updatePaperControls();
  }
});
el('confirm').addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const ids = data.getAll('id').map((id) => id.trim());
  if (!ids.length || new Set(ids).size !== ids.length || ids.includes('')) {
    el('paper-status').textContent = 'Enter a unique number for each question.';
    return;
  }
  confirmed = {
    chapters: selectedChapters(),
    instructions: el('instructions').value,
    questions: ids.map((id, index) => ({
      id, prompt: data.getAll('prompt')[index], marks: data.getAll('marks')[index],
      rubric: data.getAll('rubric')[index],
    })),
  };
  el('paper-status').textContent = 'Question paper confirmed. Add one student’s answer sheets.';
  el('answer-files').disabled = false;
  el('grade').disabled = false;
});

function appendText(parent, tag, value) {
  const node = document.createElement(tag);
  node.dir = 'auto';
  node.textContent = value;
  parent.append(node);
}
function renderResults(data) {
  for (const result of data.results) {
    const card = document.createElement('section');
    card.className = 'question';
    appendText(card, 'h3', `Question ${result.id} · ${result.marks ?? 'Review needed'} / ${result.max}`);
    const label = document.createElement('label');
    label.className = 'field';
    label.textContent = 'Transcription';
    const transcription = document.createElement('textarea');
    transcription.dir = 'auto';
    transcription.value = result.answer;
    transcription.addEventListener('input', () => {
      card.querySelector('h3').textContent = `Question ${result.id} · Review edited transcription`;
    });
    label.append(transcription);
    card.append(label);
    appendText(card, 'p', result.feedback);
    for (const source of result.sources ?? []) {
      const link = document.createElement('a');
      link.href = source.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = `Chapter ${source.chapter}, PDF page ${source.page}`;
      card.append(link, ' ');
    }
    el('results').append(card);
  }
  if (Array.isArray(data.unmatched) && data.unmatched.length) {
    appendText(el('results'), 'h3', 'Unmatched answers');
    for (const text of data.unmatched) appendText(el('results'), 'p', String(text));
  }
}
el('answer-upload').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!confirmed) return;
  const paper = confirmed;
  el('grade').disabled = true;
  el('answer-files').disabled = true;
  el('results').replaceChildren();
  el('answer-status').textContent = 'Reading handwriting and checking the rubric…';
  try {
    const images = await readPhotos(el('answer-files'));
    const data = await request('/api/grade', {...paper, images});
    if (paper === confirmed) {
      renderResults(data);
      el('answer-status').textContent = 'Suggested marks are ready for teacher review.';
    }
  } catch (error) {
    if (paper === confirmed) el('answer-status').textContent = error.message;
  } finally {
    el('grade').disabled = !confirmed;
    el('answer-files').disabled = !confirmed;
  }
});
