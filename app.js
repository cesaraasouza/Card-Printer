const REQUIRED_COLUMNS = ['LINHA_01', 'LINHA_02', 'LINHA_03', 'LINHA_04', 'PROJETO', 'CVV', 'TRILHA01', 'TRILHA02', 'TRILHA03'];
const PRINT_FIELDS = ['LINHA_01', 'LINHA_02', 'LINHA_03', 'LINHA_04', 'PROJETO', 'CVV'];
const TRACK_FIELDS = ['TRILHA01', 'TRILHA02', 'TRILHA03'];

let records = [];
let selectedRecordIndex = 0;
let printSelection = new Set();
let visibleFields = Object.fromEntries(PRINT_FIELDS.map(field => [field, true]));

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

function normalizeHeader(value) {
  return (value || '').trim().replace(/^\uFEFF/, '').toUpperCase();
}

function splitCsvLine(line, delimiter) {
  const cells = [];
  let current = '';
  let insideQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const next = line[i + 1];
    if (char === '"' && insideQuotes && next === '"') {
      current += '"';
      i++;
    } else if (char === '"') {
      insideQuotes = !insideQuotes;
    } else if (char === delimiter && !insideQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  cells.push(current.trim());
  return cells;
}

function parseCsv(text) {
  const normalizedText = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  const lines = normalizedText.split('\n').filter(line => line.trim().length);
  if (!lines.length) return { headers: [], rows: [] };
  const delimiter = (lines[0].match(/;/g) || []).length > (lines[0].match(/,/g) || []).length ? ';' : ',';
  const headers = splitCsvLine(lines[0], delimiter).map(normalizeHeader);
  const rows = lines.slice(1).map((line, index) => {
    const values = splitCsvLine(line, delimiter);
    const row = { __index: index + 1, __valid: true, __errors: [] };
    headers.forEach((header, i) => row[header] = values[i] || '');
    REQUIRED_COLUMNS.forEach(col => {
      if (!row[col]) {
        row.__valid = false;
        row.__errors.push(`${col} vazio`);
      }
    });
    return row;
  });
  return { headers, rows };
}

function validateCsv(headers, rows) {
  const sameLength = headers.length === REQUIRED_COLUMNS.length;
  const sameNames = REQUIRED_COLUMNS.every((col, i) => headers[i] === col);
  const requiredOk = sameLength && sameNames;
  return {
    ok: requiredOk && rows.length > 0,
    structureOk: requiredOk,
    requiredOk,
    count: rows.length,
    errors: requiredOk ? [] : [`Cabeçalho esperado: ${REQUIRED_COLUMNS.join(', ')}`]
  };
}

function renderLayoutRow() {
  $('#layoutRow').innerHTML = REQUIRED_COLUMNS.map(col => `<span>${col}</span>`).join('');
}

function renderValidation(result = null) {
  const card = $('#validationCard');
  if (!result) return;
  card.classList.remove('success', 'error');
  card.classList.add(result.ok ? 'success' : 'error');
  const icon = card.querySelector('.status-icon');
  icon.textContent = result.ok ? '✓' : '!';
  card.querySelector('.validation-status h3').textContent = result.ok ? 'Arquivo validado com sucesso' : 'Arquivo inválido';
  card.querySelector('.validation-status p').textContent = result.ok ? 'Pronto para avançar' : 'Corrija o layout do arquivo e importe novamente.';
  $('#validationList').innerHTML = `
    <li>Estrutura do CSV: <strong class="${result.structureOk ? 'ok' : 'error'}">${result.structureOk ? 'OK' : 'Erro'}</strong></li>
    <li>Campos obrigatórios: <strong class="${result.requiredOk ? 'ok' : 'error'}">${result.requiredOk ? 'OK' : 'Erro'}</strong></li>
    <li>Quantidade de registros: <strong class="${result.count ? 'ok' : 'error'}">${result.count}</strong></li>
  `;
  $('#btnToReview').disabled = !result.ok;
}

function setStep(step) {
  $$('.screen').forEach(el => el.classList.remove('active'));
  $(`#${step === 1 ? 'screenImport' : step === 2 ? 'screenReview' : 'screenPrint'}`).classList.add('active');
  $$('.step').forEach(el => el.classList.toggle('active', Number(el.dataset.step) === step));
  if (step === 2) renderReview();
  if (step === 3) renderPrint();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[char]));
}

function statusBadge(record) {
  return record.__valid ? '<span class="status-ok">Válido</span>' : '<span class="status-ok" style="color:#d93025;background:#fff1f0;border-color:#ffb4ae">Erro</span>';
}

function renderReview() {
  const search = ($('#searchInput').value || '').toLowerCase();
  const filtered = records.map((record, i) => ({ record, i })).filter(({ record }) =>
    REQUIRED_COLUMNS.some(col => String(record[col] || '').toLowerCase().includes(search))
  );
  $('#reviewTable').innerHTML = filtered.map(({ record, i }) => `
    <tr class="${i === selectedRecordIndex ? 'selected' : ''}" data-index="${i}">
      <td><input class="row-radio" type="radio" ${i === selectedRecordIndex ? 'checked' : ''} /></td>
      <td>${i + 1}</td>
      <td>${escapeHtml(record.PROJETO)}</td>
      <td>${escapeHtml(record.LINHA_01)}</td>
      <td>${escapeHtml(record.LINHA_02)}</td>
      <td>${statusBadge(record)}</td>
    </tr>
  `).join('');
  $('#reviewTable').querySelectorAll('tr').forEach(row => row.addEventListener('click', () => {
    selectedRecordIndex = Number(row.dataset.index);
    renderReview();
  }));
  $('#reviewSelectedCount').textContent = records.length ? '1' : '0';
  $('#reviewTotalCount').textContent = records.length;
  renderSelectedDetails();
}

function renderSelectedDetails() {
  const record = records[selectedRecordIndex] || {};
  $('#detailsList').innerHTML = PRINT_FIELDS.map(field => `
    <dt>${field}</dt><dd>${escapeHtml(record[field] || '')}</dd>
  `).join('');
  $('#trackDetails').innerHTML = TRACK_FIELDS.map(field => `
    <dt>${field}</dt><dd>${escapeHtml(record[field] || '')}</dd>
  `).join('');
  renderCard($('#reviewCard'), record, visibleFields);
}

function renderCard(container, record, fieldVisibility = visibleFields) {
  const template = $('#cardTemplate').content.cloneNode(true);
  const card = document.createElement('div');
  card.append(template);
  container.innerHTML = '';
  container.append(...card.childNodes);

  container.querySelector('.card-project').textContent = fieldVisibility.PROJETO ? (record.PROJETO || '') : '';
  const lineFields = ['LINHA_01', 'LINHA_02', 'LINHA_03', 'LINHA_04'];
  container.querySelector('.card-lines').innerHTML = lineFields
    .filter(field => fieldVisibility[field])
    .map(field => `<div>${escapeHtml(record[field] || '')}</div>`)
    .join('');
  container.querySelector('.card-cvv').textContent = fieldVisibility.CVV ? `CVV: ${record.CVV || ''}` : '';
}

function renderFieldToggles() {
  $('#fieldToggles').innerHTML = PRINT_FIELDS.map(field => `
    <label><input type="checkbox" data-field="${field}" ${visibleFields[field] ? 'checked' : ''} /> ${field}</label>
  `).join('');
  $('#fieldToggles').querySelectorAll('input').forEach(input => input.addEventListener('change', () => {
    visibleFields[input.dataset.field] = input.checked;
    renderPrintPreview();
  }));
}

function renderPrint() {
  renderFieldToggles();
  if (!printSelection.size) records.forEach((_, i) => printSelection.add(i));
  $('#printTotalCount').textContent = records.length;
  $('#printTable').innerHTML = records.map((record, i) => `
    <tr>
      <td><input type="checkbox" class="print-check" data-index="${i}" ${printSelection.has(i) ? 'checked' : ''} /></td>
      <td>${i + 1}</td>
      <td>${escapeHtml(record.PROJETO)}</td>
      <td>${escapeHtml(record.LINHA_01)}</td>
      <td>${escapeHtml(record.LINHA_02)}</td>
      <td>${record.__valid ? '<span class="status-ok">OK</span>' : '<span class="status-ok" style="color:#d93025;background:#fff1f0;border-color:#ffb4ae">Erro</span>'}</td>
    </tr>
  `).join('');
  $('#printTable').querySelectorAll('.print-check').forEach(input => input.addEventListener('change', () => {
    const index = Number(input.dataset.index);
    if (input.checked) printSelection.add(index); else printSelection.delete(index);
    renderPrintPreview();
  }));
  $('#selectAllRecords').checked = printSelection.size === records.length && records.length > 0;
  renderPrintPreview();
}

function renderPrintPreview() {
  $('#printSelectedCount').textContent = printSelection.size;
  const selectedIndex = Array.from(printSelection)[0] ?? selectedRecordIndex;
  const record = records[selectedIndex] || {};
  renderCard($('#printCard'), record, visibleFields);
  $('#encodingPreview').innerHTML = TRACK_FIELDS.map(field => `
    <div class="encoding-row"><strong>${field}</strong><span class="encoded">${escapeHtml(record[field] || '')}</span></div>
  `).join('');
}

async function loadTextFile(file) {
  const text = await file.text();
  const parsed = parseCsv(text);
  const result = validateCsv(parsed.headers, parsed.rows);
  renderValidation(result);
  if (result.ok) {
    records = parsed.rows;
    selectedRecordIndex = 0;
    printSelection = new Set(records.map((_, i) => i));
    $('#fileName').textContent = `✓ ${file.name} — ${records.length} registros`;
    $('#fileName').classList.remove('hidden');
  }
}

function loadSample() {
  const csv = REQUIRED_COLUMNS.join(',') + '\n' + [
    ['ALPHA','BETA','GAMMA','DELTA','Projeto Alfa','123',';ABC01234567890',';EFG01234567890',';IKL1234567890'],
    ['GAMMA','DELTA','EPSILON','ZETA','Projeto Beta','384','T01B5A7C1D3EF9E2','T02C6D8E4F1A9B3','T03D7E9F5A2B0C4'],
    ['EPSILON','ZETA','ETA','THETA','Projeto Gama','215','T01A111222333444','T02B555666777888','T03C999000111222'],
    ['THETA','IOTA','KAPPA','LAMBDA','Projeto Delta','832','T01DABCDEF12345','T02EGHIJKL67890','T03FMNOPQR24680'],
    ['KAPPA','LAMBDA','MU','NU','Projeto Épsilon','481','T01G1357913579','T02H2468024680','T03I1122334455'],
    ['MU','NU','XI','OMICRON','Projeto Zeta','902','T01JABCDEABCDE','T02KFGHIJFGHIJ','T03LMNOPQMNOPQ'],
    ['XI','OMICRON','PI','RHO','Projeto Theta','674','T01N1010101010','T02O2020202020','T03P3030303030'],
    ['PI','RHO','SIGMA','TAU','Projeto Iota','551','T01Q999888777','T02R666555444','T03S333222111']
  ].map(row => row.map(value => `"${value}"`).join(',')).join('\n');
  const parsed = parseCsv(csv);
  const result = validateCsv(parsed.headers, parsed.rows);
  records = parsed.rows;
  selectedRecordIndex = 0;
  printSelection = new Set(records.map((_, i) => i));
  $('#fileName').textContent = `✓ exemplo.csv — ${records.length} registros`;
  $('#fileName').classList.remove('hidden');
  renderValidation(result);
}

function bindEvents() {
  renderLayoutRow();
  $('#csvFile').addEventListener('change', event => {
    const file = event.target.files[0];
    if (file) loadTextFile(file);
  });
  const dropzone = $('#dropzone');
  ['dragenter', 'dragover'].forEach(eventName => dropzone.addEventListener(eventName, event => {
    event.preventDefault();
    dropzone.classList.add('dragover');
  }));
  ['dragleave', 'drop'].forEach(eventName => dropzone.addEventListener(eventName, event => {
    event.preventDefault();
    dropzone.classList.remove('dragover');
  }));
  dropzone.addEventListener('drop', event => {
    const file = event.dataTransfer.files[0];
    if (file) loadTextFile(file);
  });
  $('#btnLoadSample').addEventListener('click', loadSample);
  $('#btnToReview').addEventListener('click', () => setStep(2));
  $('#btnClear').addEventListener('click', () => location.reload());
  $('#searchInput').addEventListener('input', renderReview);
  $$('[data-goto]').forEach(button => button.addEventListener('click', () => setStep(Number(button.dataset.goto))));
  $$('.step').forEach(button => button.addEventListener('click', () => {
    const target = Number(button.dataset.step);
    if (target === 1 || records.length) setStep(target);
  }));
  $('#selectAllRecords').addEventListener('change', event => {
    printSelection = event.target.checked ? new Set(records.map((_, i) => i)) : new Set();
    renderPrint();
  });
  $('#btnPrint').addEventListener('click', () => window.print());
  $('#btnPdf').addEventListener('click', () => window.print());
}

document.addEventListener('DOMContentLoaded', bindEvents);
