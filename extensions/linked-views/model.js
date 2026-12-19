// The page and the recording choose coordinates in the same authored trace.
window.linkedViews = (scenario) => {
  const bridge = window.agenticReportIsland;
  if (!bridge) return mount(scenario(document.documentElement.lang));
  // Declare sampling before DOMContentLoaded. The host sends init before the first seek.
  let seek;
  bridge.on('init', ({ language }) => {
    seek = mount(scenario(language));
  });
  bridge.on('sample', (request) => seek(request));
  bridge.on('renderAt', (request) => seek(request));
};

function mount({ steps, inputs, versions, actors, fields, labels, record }) {
  const root = document.querySelector('main');
  function add(parent, tag, text = '', attrs = {}) {
    const node = document.createElement(tag);
    node.textContent = text;
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    parent.append(node);
    return node;
  }
  function target(name) {
    return { 'data-island-target': name };
  }
  function check(fact, where) {
    if (!fact) throw new Error(`Invalid linked view at ${where}`);
  }
  function row(version, input, step) {
    return versions[version].cases[input][step];
  }
  function validate() {
    check(inputs.length && versions.length && steps.length && fields.length, 'dimensions');
    check(new Set(steps.map((s) => s.name)).size === steps.length, 'duplicate step');
    for (const [i, s] of steps.entries()) {
      check(
        s.name && Number.isFinite(s.at) && (i ? s.at > steps[i - 1].at : s.at === 0),
        `time ${i}`,
      );
      check(
        s.from !== s.to &&
          [s.from, s.to].every((id) => /^[a-z][a-z0-9-]*$/.test(id) && Object.hasOwn(actors, id)),
        `owner ${i}`,
      );
      for (const v of versions) {
        check(v.cases.length === inputs.length, v.title);
        for (const trace of v.cases) {
          check(trace.length === steps.length && trace[i].values.length === fields.length, s.name);
          for (const [n, id] of [s.from, s.to].entries()) {
            const index = trace[i].lines[n];
            check(Number.isInteger(index) && index >= 1 && index <= v.code[id].length, id);
          }
        }
      }
    }
  }
  function controls(title, names, select) {
    const group = add(choices, 'fieldset');
    add(group, 'legend', title);
    const items = names.map((name, i) => {
      const button = add(group, 'button', name);
      button.onclick = () => select(i);
      return button;
    });
    return (value) =>
      items.forEach((b, i) => {
        b.setAttribute('aria-pressed', String(i === value));
      });
  }
  // Reserve the largest wrapped label without exposing later answers to the reader.
  function slot(el, strings) {
    el.classList.add('slot');
    const current = add(el, 'span');
    for (const text of new Set(strings))
      add(el, 'span', '', { 'aria-hidden': 'true', 'data-size': text });
    return (text) => {
      if (current.textContent !== text) current.textContent = text;
    };
  }

  validate();
  let state = { version: 0, input: 0, step: 0, actor: null };
  const rows = versions.flatMap((v) => v.cases.flat());
  const choices = add(root, 'div', '', { class: 'choices' });
  const chooseVersion = controls(
    labels.version,
    versions.map((v) => v.title),
    (version) => draw({ version }),
  );
  const chooseInput = controls(labels.input, inputs, (input) => draw({ input }));
  const chooseStep = controls(
    labels.step,
    steps.map((s) => s.title),
    (step) => draw({ step }),
  );
  const view = add(root, 'section');
  const graph = add(view, 'nav', '', { 'aria-label': labels.inspect, ...target('map') });
  const buttons = ['source', 'link', 'receiver'].map((key, i) => {
    const button = add(graph, 'button', '', target(key));
    button.onclick = () => draw({ actor: participant(state.step, i) });
    const names = i === 1 ? rows.map((r) => r.link) : Object.values(actors).map((a) => a.title);
    return { button, set: slot(button, names) };
  });
  const explain = slot(add(view, 'p', '', { ...target('detail'), 'aria-live': 'polite' }), [
    ...Object.values(actors).map((a) => a.role),
    ...rows.map((r) => r.reason),
  ]);
  const pair = add(view, 'div', '', { class: 'pair' });
  const programs = versions.flatMap((v) => Object.values(v.code));
  const count = Math.max(...programs.map((p) => p.length));
  const listings = Array.from({ length: 2 }, () => {
    const panel = add(pair, 'article');
    const title = slot(
      add(panel, 'strong'),
      Object.values(actors).map((a) => a.title),
    );
    const lines = Array.from({ length: count }, (_, i) => {
      const line = add(panel, 'code');
      return {
        line,
        set: slot(
          line,
          programs.map((p) => p[i] ?? ''),
        ),
      };
    });
    return { panel, title, lines };
  });
  const table = add(view, 'table', '', target('values'));
  add(table, 'caption', labels.values);
  const cells = fields.map((name, i) => {
    const tr = add(table, 'tr');
    add(tr, 'th', name, { scope: 'row' });
    return slot(
      add(add(tr, 'td'), 'div'),
      rows.map((r) => r.values[i]),
    );
  });
  const outcome = slot(
    add(view, 'output', '', target('result')),
    rows.map((r) => r.result),
  );
  function participant(index, position) {
    const { from, to } = steps[index];
    return [from, null, to][position];
  }
  function draw(change) {
    state = { ...state, ...change };
    const { version, input, step, actor } = state;
    const s = steps[step],
      r = row(version, input, step);
    const ids = [s.from, s.to];
    const detail = actor === s.from ? 0 : actor === s.to ? 2 : 1;
    chooseVersion(version);
    chooseInput(input);
    chooseStep(step);
    const titles = [actors[s.from].title, r.link, actors[s.to].title];
    buttons.forEach(({ button, set }, i) => {
      set(titles[i]);
      button.setAttribute('aria-pressed', String(detail === i));
    });
    explain(detail === 1 ? r.reason : actors[ids[detail / 2]].role);
    listings.forEach(({ panel, title, lines }, i) => {
      const id = ids[i],
        program = versions[version].code[id];
      title(actors[id].title);
      panel.dataset.actor = id;
      panel.dataset.islandTarget = `code-${id}`;
      panel.classList.toggle('selected', detail === 2 * i);
      lines.forEach(({ line, set }, n) => {
        const active = n + 1 === r.lines[i];
        set(program[n] ?? '');
        if (active) {
          line.setAttribute('aria-current', 'step');
          line.dataset.islandTarget = `line-${id}`;
        } else {
          line.removeAttribute('aria-current');
          delete line.dataset.islandTarget;
        }
      });
    });
    cells.forEach((set, i) => {
      set(r.values[i]);
    });
    outcome(r.result);
    root.dataset.step = s.name;
  }
  function seek({ t, moments = [] }) {
    const times = steps.map((s) => {
      const found = moments.filter((m) => m.name === s.name);
      check(found.length <= 1, s.name);
      return found[0]?.start ?? s.at;
    });
    check(
      times.every((at, i) => Number.isFinite(at) && at >= 0 && (!i || at > times[i - 1])),
      'clock',
    );
    const step = Math.max(
      0,
      times.findLastIndex((at) => at <= t),
    );
    const { version, input, detail = 1 } = steps[step].record ?? record;
    check(
      Number.isInteger(version) &&
        versions[version] &&
        Number.isInteger(input) &&
        inputs[input] !== undefined &&
        [0, 1, 2].includes(detail),
      'record',
    );
    draw({ step, version, input, actor: participant(step, detail) });
  }
  seek({ t: 0 });
  return seek;
}
