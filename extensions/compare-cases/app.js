// Static interface only. All author and input values enter through textContent.
function element(parent, tag, attributes = {}, text = '') {
  const e = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) e.setAttribute(key, value);
  e.textContent = text;
  parent.append(e);
  return e;
}
const scenario = JSON.parse(document.getElementById('scenario').textContent);
const { labels } = scenario;
const main = document.querySelector('main');
element(main, 'small', {}, labels.model);
element(main, 'p', { id: 'rule', 'data-island-target': 'rule' });
const header = element(main, 'header');
element(header, 'span', {}, labels.change);
element(header, 'fieldset', { id: 'choices', 'aria-label': labels.choice });
element(main, 'fieldset', { id: 'steps', 'aria-label': labels.step });
const live = element(main, 'div', { 'aria-live': 'polite', 'aria-atomic': 'true' });
const pair = element(live, 'div', { class: 'pair' });
for (const id of ['baseline', 'alternative']) {
  const side = element(pair, 'section', { id, 'data-island-target': id });
  element(side, 'small', {}, labels[id]);
  element(side, 'span', { class: 'value' });
  const track = element(side, 'div', { class: 'track', 'aria-hidden': 'true' });
  for (const key of ['first', 'extra', 'line']) element(track, 'span', { class: key });
  element(side, 'span', { class: 'sum' });
  element(side, 'strong');
  element(side, 'span', { class: 'reason' });
}
element(live, 'p', { id: 'explain', 'data-island-target': 'explanation' });
// Both reader and recording select the same state. Case zero remains visible.
const byId = (id) => document.getElementById(id);
function threshold(data) {
  const { limit, fixed, label, unit, values, inclusive, addition, yes, no, boundary } = data;
  const scale = Math.max(limit, ...values.map((v) => v + fixed));
  const percent = (value) => (100 * value) / scale + '%';
  return {
    rule: label + ' + ' + addition + ' ' + (inclusive ? '≤' : '<') + ' ' + limit,
    stages: [
      [labels.inputs, 'inputs', 0, labels.predict],
      [labels.combine, 'combine', 3, labels.compare],
      [labels.outcome, 'outcome', 6, boundary],
    ],
    cases: values.map((value) => {
      const total = value + fixed;
      const fits = inclusive ? total <= limit : total < limit;
      const sum = value + ' + ' + fixed + ' = ' + total + ' ' + unit;
      const reason =
        total +
        (total === limit ? ' = ' : total < limit ? ' < ' : ' > ') +
        limit +
        (total === limit ? ' · ' + (inclusive ? labels.allowed : labels.excluded) : '');
      return {
        title: label + ' ' + value,
        bar: [percent(value), percent(fixed), percent(limit)],
        rows: [[addition + ' +' + fixed], [sum], [sum, fits ? yes : no, reason]],
      };
    }),
  };
}
const { rule, stages, cases } = scenario.cases ? scenario : threshold(scenario);
// Reserve the tallest wrapped version of each field at the current width.
// Changing the step must not move capture targets or resize the iframe.
function reserve(node, values) {
  node.classList.add('slot');
  element(node, 'span', { 'data-current': '' });
  for (const value of new Set(values.filter((value) => value != null))) {
    element(node, 'span', { 'aria-hidden': 'true', 'data-measure': value });
  }
}
for (const id of ['baseline', 'alternative']) {
  const side = byId(id);
  const options = id === 'baseline' ? cases.slice(0, 1) : cases.slice(1);
  reserve(
    side.querySelector('.value'),
    options.map((item) => item.title),
  );
  for (const [i, field] of ['.sum', 'strong', '.reason'].entries()) {
    reserve(
      side.querySelector(field),
      options.flatMap((item) => item.rows.map((row) => row[i] ?? (i === 1 ? '…' : ''))),
    );
  }
}
reserve(
  byId('explain'),
  stages.map((stage) => stage[3]),
);
let choice = cases.length - 1;
let step = 0;
function buttons(id, titles, select) {
  const items = titles.map((title, i) => {
    const button = document.createElement('button');
    button.textContent = title;
    button.addEventListener('click', () => select(i));
    byId(id).append(button);
    return button;
  });
  return (index) =>
    items.forEach((b, i) => {
      b.setAttribute('aria-pressed', String(i === index));
    });
}
const selectCase = buttons(
  'choices',
  cases.slice(1).map((c) => c.title),
  (i) => draw(i + 1, step),
);
const selectStage = buttons(
  'steps',
  stages.map((s) => s[0]),
  (i) => draw(choice, i),
);
function lane(id, entry) {
  const node = byId(id);
  const [detail, outcome, reason] = entry.rows[step];
  node.querySelector('.value [data-current]').textContent = entry.title;
  node.querySelector('.sum [data-current]').textContent = detail;
  node.querySelector('strong [data-current]').textContent = outcome ?? '…';
  node.querySelector('.reason [data-current]').textContent = reason ?? '';
  const track = node.querySelector('.track');
  track.hidden = !entry.bar;
  if (entry.bar) {
    node.querySelector('.first').style.width = entry.bar[0];
    node.querySelector('.extra').style.width = entry.bar[1];
    node.querySelector('.extra').hidden = step === 0;
    node.querySelector('.line').style.left = entry.bar[2];
  }
}
function draw(index, stage) {
  choice = index;
  step = stage;
  selectCase(choice - 1);
  selectStage(step);
  lane('baseline', cases[0]);
  lane('alternative', cases[choice]);
  byId('explain').querySelector('[data-current]').textContent = stages[step][3];
}
byId('rule').textContent = rule;
draw(choice, 0);
function seek({ t, moments = [] }) {
  const times = stages.map(
    ([, name, fallback]) => moments.find((m) => m.name === name)?.start ?? fallback,
  );
  draw(
    cases.length - 1,
    Math.max(
      0,
      times.findLastIndex((time) => time <= t),
    ),
  );
}
window.agenticReportIsland?.on('renderAt', seek);
window.agenticReportIsland?.on('sample', seek);
