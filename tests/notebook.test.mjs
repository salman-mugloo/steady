import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyState } from '../dist/core.js';
import { validateBackup } from '../dist/backup.js';
import { validateNotebook, createNotebook, shapeHit } from '../dist/notebook.js';

test('normal notes and handwritten notes survive backup validation and legacy pages remain valid', () => {
  const s = emptyState();
  s.notebook = [
    {
      id: 'legacy-ink-1',
      title: 'Lecture sketch',
      paper: 'Ruled',
      strokes: [{ tool: 'Pen', color: '#202b31', size: 4, points: [10, 20, 50, 30, 40, 50] }]
    },
    {
      id: 'ink-2',
      kind: 'handwritten',
      title: 'Grid diagram',
      paper: 'Grid',
      background: '#fffdf6',
      strokes: [],
      textBlocks: [{ x: 40, y: 80, text: 'Formula', color: '#202b31' }]
    },
    {
      id: 'note-1',
      kind: 'text',
      title: 'IELTS vocabulary',
      body: 'curriculum: subjects in a course\nevaluate: assess using evidence',
      updatedAt: '2026-12-07T08:00:00.000Z',
      lockHash: 'a'.repeat(64)
    }
  ];

  const restored = validateBackup(s);
  assert.equal(restored.notebook.length, 3);
  assert.equal(restored.notebook[0].paper, 'Ruled');
  assert.equal(restored.notebook[1].kind, 'handwritten');
  assert.equal(restored.notebook[2].kind, 'text');
  assert.equal(restored.notebook[2].body, 'curriculum: subjects in a course\nevaluate: assess using evidence');
  assert.equal(restored.notebook[2].lockHash, 'a'.repeat(64));
});

test('validateNotebook rejects malformed normal and handwritten notes', () => {
  assert.throws(() => validateNotebook('not-an-array'));
  assert.throws(() => validateNotebook([{ id: 'n1', kind: 'audio', title: 'Bad kind', body: '' }]));
  assert.throws(() => validateNotebook([{ id: 'n1', kind: 'text', title: '   ', body: 'hi' }]));
  assert.throws(() => validateNotebook([{ id: 'n1', kind: 'text', title: 'No body' }]));
  assert.throws(() => validateNotebook([{ id: 'n1', kind: 'text', title: 'Too long', body: 'x'.repeat(200001) }]));
  assert.throws(() => validateNotebook([{ id: 'n1', kind: 'text', title: 'Bad date', body: 'ok', updatedAt: 'x'.repeat(41) }]));
  assert.throws(() => validateNotebook([{ id: 'n1', kind: 'text', title: 'Bad lock', body: 'ok', lockHash: 'not-hex' }]));
  assert.throws(() => validateNotebook([
    { id: 'dup', kind: 'text', title: 'One', body: '' },
    { id: 'dup', kind: 'handwritten', title: 'Two', paper: 'Ruled', strokes: [] }
  ]));
  assert.throws(() => validateNotebook([{ id: 'ink1', kind: 'handwritten', title: 'Bad paper', paper: 'Dotted', strokes: [] }]));
});

test('createNotebook renders both normal and handwritten notes, filters, and saves edits', () => {
  const listeners = {};
  const metaEl = { textContent: '' };
  const bodyInputEl = { focus() {} };
  const main = {
    innerHTML: '',
    addEventListener(type, fn) { listeners[type] = fn; },
    querySelector(sel) {
      if (sel === '#note-meta') return metaEl;
      if (sel === '#note-body-input') return bodyInputEl;
      return null;
    },
    querySelectorAll() { return []; }
  };
  const s = emptyState();
  s.notebook = [
    { id: 'note-1', kind: 'text', title: 'Study summary', body: 'Initial line', updatedAt: '2026-12-07T08:00:00.000Z' },
    { id: 'ink-1', kind: 'handwritten', title: 'Sketch', paper: 'Blank', strokes: [] }
  ];
  let saves = 0;
  const notices = [];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const heading = (k, t, d, a = '') => `<header>${k}:${t}:${d}:${a}</header>`;

  const nb = createNotebook({
    main,
    state: () => s,
    save: () => { saves += 1; return true; },
    esc,
    heading,
    notify: msg => notices.push(msg)
  });

  nb.render();
  assert.match(main.innerHTML, /data-ink="New note"/);
  assert.match(main.innerHTML, /data-ink="New handwritten"/);
  assert.match(main.innerHTML, /All \(2\)/);
  assert.match(main.innerHTML, /Notes \(1\)/);
  assert.match(main.innerHTML, /Handwritten \(1\)/);
  assert.match(main.innerHTML, /note-grid/);
  assert.match(main.innerHTML, /Study summary/);

  // Open existing normal note card
  listeners.click({
    target: {
      closest(sel) {
        return sel === '[data-note-select]' ? { dataset: { noteSelect: 'note-1' } } : null;
      }
    }
  });
  assert.match(main.innerHTML, /data-note-body/);
  assert.doesNotMatch(main.innerHTML, /data-ink="New handwritten"/);
  assert.match(main.innerHTML, /data-ink="Done"/);
  assert.match(main.innerHTML, /Study summary\nInitial line/);

  // Simulate editing normal note: first line becomes title, 2nd+ lines become body
  listeners.input({ target: { dataset: { noteBody: '' }, value: 'My updated title\nLine two\nLine three' } });
  assert.equal(s.notebook[0].title, 'My updated title');
  assert.equal(s.notebook[0].body, 'Line two\nLine three');
  assert.equal(saves, 1);
  assert.match(metaEl.textContent, /7 words · 36 chars/);

  // Click Done tick button to save & return to 2-column card grid
  listeners.click({
    target: {
      closest(sel) {
        return sel === '[data-ink]' ? { dataset: { ink: 'Done' } } : null;
      }
    }
  });
  assert.match(main.innerHTML, /note-grid/);
  assert.match(main.innerHTML, /data-ink="New handwritten"/);

  // Click Handwritten to create a new blank handwritten page immediately
  listeners.click({
    target: {
      closest(sel) {
        return sel === '[data-ink]' ? { dataset: { ink: 'New handwritten' } } : null;
      }
    }
  });
  assert.equal(s.notebook.length, 3);
  assert.equal(s.notebook[0].kind, 'handwritten');
  assert.equal(s.notebook[0].paper, 'Blank');
  assert.match(main.innerHTML, /Handwriting surface/);
  assert.doesNotMatch(main.innerHTML, /data-note-body/);

  // Filter back to Notes grid
  listeners.click({
    target: {
      closest(sel) {
        return sel === '[data-note-filter]' ? { dataset: { noteFilter: 'text' } } : null;
      }
    }
  });
  assert.match(main.innerHTML, /note-grid/);
  assert.match(main.innerHTML, /My updated title/);
  assert.equal(notices.length, 0);
});

test('multi-page handwritten notes, shapes, styled textBlocks, and shapeHit validate and work', () => {
  const s = emptyState();
  s.notebook = [
    {
      id: 'ink-multi',
      kind: 'handwritten',
      title: 'Geometry notes',
      paper: 'Grid',
      background: '#fffdf6',
      strokes: [],
      shapes: [
        { type: 'rect', color: '#202b31', size: 4, x1: 100, y1: 100, x2: 300, y2: 240 },
        { type: 'arrow', color: '#235b9e', size: 3, x1: 50, y1: 50, x2: 200, y2: 50 }
      ],
      textBlocks: [
        { x: 120, y: 140, text: 'Area', color: '#202b31', fontFamily: 'serif', fontSize: 24, bold: true, italic: false, underline: true }
      ],
      pages: [
        { paper: 'Ruled', background: '#fffdf6', strokes: [], shapes: [], textBlocks: [] }
      ]
    }
  ];

  const restored = validateBackup(s);
  assert.equal(restored.notebook[0].pages.length, 1);
  assert.equal(restored.notebook[0].shapes.length, 2);
  assert.equal(restored.notebook[0].textBlocks[0].bold, true);

  assert.throws(() => validateNotebook([{ id: 'bad-sh', kind: 'handwritten', title: 'Bad', paper: 'Blank', strokes: [], shapes: [{ type: 'star', color: '#202b31', size: 4, x1: 0, y1: 0, x2: 10, y2: 10 }] }]));
  assert.throws(() => validateNotebook([{ id: 'bad-tb', kind: 'handwritten', title: 'Bad', paper: 'Blank', strokes: [], textBlocks: [{ x: 10, y: 10, text: 'Hi', color: '#202b31', fontFamily: 'comic' }] }]));

  assert.equal(shapeHit({ type: 'rect', size: 4, x1: 100, y1: 100, x2: 300, y2: 240 }, 100, 150), true);
  assert.equal(shapeHit({ type: 'rect', size: 4, x1: 100, y1: 100, x2: 300, y2: 240 }, 500, 500), false);

  const listeners = {};
  const main = {
    innerHTML: '',
    addEventListener(type, fn) { listeners[type] = fn; },
    querySelector() { return null; },
    querySelectorAll() { return []; }
  };
  const nb = createNotebook({
    main,
    state: () => s,
    save: () => true,
    esc: v => String(v ?? ''),
    heading: () => '',
    notify: () => {}
  });

  nb.render();
  listeners.click({ target: { closest: sel => (sel === '[data-note-select]' ? { dataset: { noteSelect: 'ink-multi' } } : null) } });
  assert.match(main.innerHTML, /data-ink="Add page"/);
  assert.match(main.innerHTML, /data-ink="Shapes"/);
  assert.match(main.innerHTML, /data-ink="Select"/);
  assert.match(main.innerHTML, /Page 1 of 2/);

  // Add another page via the plus button below the note
  listeners.click({ target: { closest: sel => (sel === '[data-ink]' ? { dataset: { ink: 'Add page' } } : null) } });
  assert.equal(s.notebook[0].pages.length, 2);
  assert.match(main.innerHTML, /Page 3 of 3/);
  assert.match(main.innerHTML, /ink-color-wheel/);

  // Switch to Shapes tool and verify scrollable shapes window with 32 shape icons is rendered
  listeners.click({ target: { closest: sel => (sel === '[data-ink]' ? { dataset: { ink: 'Shapes' } } : null) } });
  assert.match(main.innerHTML, /ink-shapes-window/);
  const shapeMatches = main.innerHTML.match(/data-ink-shape="/g) || [];
  assert.equal(shapeMatches.length, 32);
  assert.match(main.innerHTML, /data-ink-page-resize="0"/);
  assert.match(main.innerHTML, /ink-btn-label/);
  assert.deepEqual(emptyState().settings.hiddenSections, ['journey']);

  // Custom page height validates
  s.notebook[0].height = 2400;
  assert.equal(validateNotebook(s.notebook)[0].height, 2400);
  assert.throws(() => validateNotebook([{ id: 'bad-h', kind: 'handwritten', title: 'Bad', paper: 'Blank', height: 200, strokes: [] }]));

  // Keyboard shortcut Ctrl+B toggles bold on focused text block
  let prevented = false;
  listeners.keydown({
    ctrlKey: true,
    metaKey: false,
    altKey: false,
    key: 'b',
    preventDefault() { prevented = true; },
    target: { dataset: { inkText: '0', inkPage: '0' } }
  });
  assert.equal(prevented, true);
  assert.equal(s.notebook[0].textBlocks[0].bold, false);

  // Closing open note when switching sections saves and collapses it
  let saveCalls = 0;
  const nb2 = createNotebook({
    main,
    state: () => s,
    save: () => { saveCalls++; return true; },
    esc: v => String(v ?? ''),
    heading: () => '',
    notify: () => {}
  });
  nb2.render();
  listeners.click({ target: { closest: sel => (sel === '[data-note-select]' ? { dataset: { noteSelect: 'ink-multi' } } : null) } });
  assert.match(main.innerHTML, /data-ink="Done"/);
  assert.equal(nb2.closeOpenNote(false), true);
  assert.equal(saveCalls > 0, true);
  nb2.render();
  assert.doesNotMatch(main.innerHTML, /data-ink="Done"/);
});
