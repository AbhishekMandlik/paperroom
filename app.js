'use strict';

const get = (id) => document.getElementById(id);
const pages = [];
let current = 0;

for (const button of document.querySelectorAll('[data-view]')) {
  button.addEventListener('click', () => {
    for (const tab of document.querySelectorAll('[data-view]')) {
      get(tab.dataset.view).hidden = tab !== button;
      tab.removeAttribute('aria-current');
    }
    button.setAttribute('aria-current', 'page');
  });
}

function renderPage() {
  const page = pages[current];
  get('viewer').hidden = !page;
  if (!page) {
    get('preview').removeAttribute('src');
    return;
  }
  const image = get('preview');
  image.src = page.url;
  image.alt = `Answer page ${current + 1}: ${page.name}`;
  image.style.width = `${page.zoom * 100}%`;
  image.style.transform = `rotate(${page.angle}deg)`;
  get('zoom').value = page.zoom;
  get('page').textContent = `Page ${current + 1} of ${pages.length}`;
  get('prev').disabled = current === 0;
  get('next').disabled = current === pages.length - 1;
}

async function addImages(files) {
  let rejected = 0;
  for (const file of files) {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024) {
      rejected += 1;
      continue;
    }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
      pages.push({url, name: file.name, angle: 0, zoom: 1});
    } catch {
      URL.revokeObjectURL(url);
      rejected += 1;
    }
  }
  get('upload-status').textContent = rejected
    ? `${rejected} file(s) skipped. Choose readable PNG, JPG or WebP images up to 12 MB.`
    : '';
  renderPage();
}

get('files').addEventListener('change', (event) => {
  const files = Array.from(event.target.files);
  event.target.value = '';
  addImages(files);
});
const drop = get('drop');
drop.addEventListener('dragover', (event) => {
  event.preventDefault();
  drop.classList.add('active');
});
drop.addEventListener('dragleave', () => drop.classList.remove('active'));
drop.addEventListener('drop', (event) => {
  event.preventDefault();
  drop.classList.remove('active');
  addImages(Array.from(event.dataTransfer.files));
});
get('prev').onclick = () => { current -= 1; renderPage(); };
get('next').onclick = () => { current += 1; renderPage(); };
get('rotate').onclick = () => {
  pages[current].angle = (pages[current].angle + 90) % 360;
  renderPage();
};
get('zoom').oninput = (event) => {
  pages[current].zoom = Number(event.target.value);
  renderPage();
};
get('remove').onclick = () => {
  const [removed] = pages.splice(current, 1);
  URL.revokeObjectURL(removed.url);
  current = Math.max(0, Math.min(current, pages.length - 1));
  renderPage();
};

const criteria = get('criteria');
function rubricRows() {
  return Array.from(criteria.children, (row) => ({
    name: row.querySelector('[name=criterion]').value,
    max: Number(row.querySelector('[name=maximum]').value),
    awarded: Number(row.querySelector('[name=awarded]').value),
  }));
}
function updateScore() {
  for (const row of criteria.children) {
    row.querySelector('[name=awarded]').max = row.querySelector('[name=maximum]').value;
  }
  const rows = rubricRows();
  const awarded = rows.reduce((sum, row) => sum + row.awarded, 0);
  const max = rows.reduce((sum, row) => sum + row.max, 0);
  get('score').textContent = `${awarded} / ${max}`;
}
function addCriterion(name = '', maximum = 1) {
  const row = document.createElement('div');
  row.className = 'criterion';
  row.innerHTML = '<label class="field">Criterion<input name="criterion" dir="auto" required></label><label class="field">Max<input name="maximum" type="number" min="1" max="100" required></label><label class="field">Mark<input name="awarded" type="number" min="0" value="0" required></label><button type="button" aria-label="Remove criterion">×</button>';
  row.querySelector('[name=criterion]').value = name;
  row.querySelector('[name=maximum]').value = maximum;
  row.querySelector('button').onclick = () => {
    if (criteria.children.length > 1) row.remove();
    updateScore();
  };
  criteria.append(row);
  updateScore();
}
addCriterion('Content and accuracy', 5);
addCriterion('Organization', 3);
addCriterion('Language', 2);
criteria.addEventListener('input', updateScore);
get('add-criterion').onclick = () => addCriterion();
get('marking').addEventListener('submit', (event) => {
  event.preventDefault();
  const scores = rubricRows().map((row) => `${row.name}: ${row.awarded}/${row.max}`);
  const feedback = ['Assessment feedback', ...scores, `Total: ${get('score').textContent}`, '', get('feedback').value];
  const url = URL.createObjectURL(new Blob([feedback.join('\n')], {type: 'text/plain;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'assessment-feedback.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

const questions = get('questions');
function addQuestion() {
  const block = document.createElement('fieldset');
  block.className = 'question';
  block.innerHTML = '<legend>Question</legend><label class="field">Prompt<textarea name="prompt" dir="auto" rows="2" required></textarea></label><label class="field">Marks<input type="number" name="marks" value="5" min="1" max="100" required></label><label class="field">Sample answer<textarea name="answer" dir="auto" rows="2"></textarea></label><label class="field">Marking notes<textarea name="notes" dir="auto" rows="2"></textarea></label><button type="button">Remove question</button>';
  block.querySelector('button').onclick = () => {
    if (questions.children.length > 1) block.remove();
  };
  questions.append(block);
}
addQuestion();
get('add-question').onclick = addQuestion;
const printout = get('printout');
function printText(parent, tag, content) {
  const element = document.createElement(tag);
  element.textContent = content;
  element.dir = 'auto';
  parent.append(element);
}
get('paper-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const teacher = event.submitter?.value === 'teacher';
  const marks = data.getAll('marks');
  printout.replaceChildren();
  printText(printout, 'p', data.get('school'));
  printText(printout, 'h1', data.get('title'));
  if (teacher) printText(printout, 'h2', 'उत्तर एवं अंक योजना');
  printText(printout, 'p', [data.get('grade'), data.get('time'), `कुल अंक ${marks.reduce((sum, mark) => sum + Number(mark), 0)}`].filter(Boolean).join(' · '));
  printText(printout, 'p', data.get('instructions'));
  data.getAll('prompt').forEach((prompt, index) => {
    const section = document.createElement('section');
    printText(section, 'h3', `${index + 1}. ${prompt} [${marks[index]}]`);
    if (teacher) {
      printText(section, 'p', data.getAll('answer')[index]);
      printText(section, 'p', data.getAll('notes')[index]);
    }
    printout.append(section);
  });
  printout.hidden = false;
  window.print();
});
window.addEventListener('afterprint', () => { printout.hidden = true; });
