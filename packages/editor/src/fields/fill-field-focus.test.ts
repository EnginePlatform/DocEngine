import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { parseHTML } from 'linkedom';

let createFieldToken: any;
let collectEditableFillFieldTokens: any;
let setFillFieldFocus: any;
let clearFillFieldFocus: any;
let getFocusedFillFieldToken: any;
let moveFillFieldFocus: any;
let FILL_FIELD_FOCUSED_CLASS: any;

before(async () => {
  const { window } = parseHTML('<!DOCTYPE html><html><body></body></html>');
  globalThis.window = window;
  globalThis.document = window.document;
  globalThis.Node = window.Node;
  globalThis.Range = window.Range;
  globalThis.CSS = {
    escape: (value: string) =>
      String(value).replace(/[^a-zA-Z0-9_\u00A0-\uFFFF-]/g, (ch) => `\\${ch}`),
  } as any;

  if (!window.getSelection) {
    const win = window as any;
    win._testSelection = null;
    window.getSelection = () => {
      if (!win._testSelection) {
        win._testSelection = {
          _ranges: [],
          get rangeCount() {
            return this._ranges.length;
          },
          removeAllRanges() {
            this._ranges = [];
          },
          addRange(range: any) {
            this._ranges = [range];
          },
          getRangeAt(index: any) {
            return this._ranges[index];
          },
        };
      }
      return win._testSelection;
    };
  }

  const inline = await import('./inline-fields.js');
  createFieldToken = inline.createFieldToken;

  const focus = await import('./fill-field-focus.js');
  collectEditableFillFieldTokens = focus.collectEditableFillFieldTokens;
  setFillFieldFocus = focus.setFillFieldFocus;
  clearFillFieldFocus = focus.clearFillFieldFocus;
  getFocusedFillFieldToken = focus.getFocusedFillFieldToken;
  moveFillFieldFocus = focus.moveFillFieldFocus;
  FILL_FIELD_FOCUSED_CLASS = focus.FILL_FIELD_FOCUSED_CLASS;
});

function makeHolder() {
  const holder = document.createElement('div');
  holder.className = 'editor-holder';
  document.body.appendChild(holder);
  return holder;
}

describe('fill-field-focus', () => {
  it('sets and clears focused class on a single token', () => {
    const holder = makeHolder();
    const a = createFieldToken('a', '', 'A');
    const b = createFieldToken('b', '', 'B');
    holder.append(a, b);

    setFillFieldFocus(a, holder);
    assert.equal(a.classList.contains(FILL_FIELD_FOCUSED_CLASS), true);
    assert.equal(getFocusedFillFieldToken(holder), a);

    setFillFieldFocus(b, holder);
    assert.equal(a.classList.contains(FILL_FIELD_FOCUSED_CLASS), false);
    assert.equal(b.classList.contains(FILL_FIELD_FOCUSED_CLASS), true);

    clearFillFieldFocus(holder);
    assert.equal(getFocusedFillFieldToken(holder), null);
    holder.remove();
  });

  it('collects only editable fill tokens in document order', () => {
    const holder = makeHolder();
    const text = createFieldToken('t1', '', 'Text');
    const choice = createFieldToken('c1', '', 'Choice');
    const computed = createFieldToken('x1', '', 'Computed');
    const design = createFieldToken('d1', '', 'Design');
    design.classList.add('field-token--design');
    holder.append(text, choice, computed, design);

    const schemas = {
      t1: { type: 'text', name: 't1', label: 'Text' },
      c1: { type: 'choice', name: 'c1', label: 'Choice' },
      x1: { type: 'computed', name: 'x1', label: 'Computed', formula: '1' },
      d1: { type: 'text', name: 'd1', label: 'Design' },
    };

    const tokens = collectEditableFillFieldTokens(holder, schemas);
    assert.deepEqual(
      tokens.map((t: any) => t.dataset.fieldId),
      ['t1', 'c1'],
    );
    holder.remove();
  });

  it('moves focus with Tab / Shift+Tab and stops at ends', () => {
    const holder = makeHolder();
    const a = createFieldToken('a', '', 'A');
    const b = createFieldToken('b', '', 'B');
    const c = createFieldToken('c', '', 'C');
    holder.append(a, b, c);

    const schemas = {
      a: { type: 'text', name: 'a', label: 'A' },
      b: { type: 'text', name: 'b', label: 'B' },
      c: { type: 'text', name: 'c', label: 'C' },
    };

    assert.equal(moveFillFieldFocus(holder, 1, schemas), a);
    assert.equal(moveFillFieldFocus(holder, 1, schemas), b);
    assert.equal(moveFillFieldFocus(holder, 1, schemas), c);
    assert.equal(moveFillFieldFocus(holder, 1, schemas), c);

    assert.equal(moveFillFieldFocus(holder, -1, schemas), b);
    assert.equal(moveFillFieldFocus(holder, -1, schemas), a);
    assert.equal(moveFillFieldFocus(holder, -1, schemas), a);

    clearFillFieldFocus(holder);
    assert.equal(moveFillFieldFocus(holder, -1, schemas), c);
    holder.remove();
  });

  it('skips readonly fields when collecting', () => {
    const holder = makeHolder();
    const editable = createFieldToken('e1', '', 'E');
    const readonly = createFieldToken('r1', '', 'R');
    holder.append(editable, readonly);

    const schemas = {
      e1: { type: 'text', name: 'e1', label: 'E' },
      r1: { type: 'text', name: 'r1', label: 'R', readonly: true },
    };

    const tokens = collectEditableFillFieldTokens(holder, () => schemas);
    assert.deepEqual(
      tokens.map((t: any) => t.dataset.fieldId),
      ['e1'],
    );
    holder.remove();
  });

  it('skips cells when parent table is readonly', () => {
    const holder = makeHolder();
    const tableId = 'va_table';
    const cellId = `${tableId}_od_sph`;
    const cell = createFieldToken(cellId, '1.0', 'Sph');
    cell.classList.add('field-token--cell');
    holder.append(cell);

    const schemas = {
      [tableId]: {
        type: 'table',
        name: tableId,
        label: 'VA',
        readonly: true,
        columns: [{ key: 'sph', label: 'Sph' }],
        rows: [{ key: 'od', label: 'OD' }],
      },
      [cellId]: { type: 'text', name: 'sph', label: 'Sph' },
    };

    const tokens = collectEditableFillFieldTokens(holder, () => schemas);
    assert.deepEqual(tokens.map((t: any) => t.dataset.fieldId), []);
    holder.remove();
  });

  it('restores focused class after picker close', async () => {
    const focus = await import('./fill-field-focus.js');
    const holder = makeHolder();
    const token = createFieldToken('a', 'x', 'A');
    holder.append(token);
    token.classList.add('field-token--active');

    const restored = focus.restoreFillFieldFocusAfterPicker('a', holder, token);
    assert.equal(restored, token);
    assert.equal(token.classList.contains(FILL_FIELD_FOCUSED_CLASS), true);
    assert.equal(token.classList.contains('field-token--active'), false);
    holder.remove();
  });

  it('resolves the next editable fill token after the current one', async () => {
    const focus = await import('./fill-field-focus.js');
    const holder = makeHolder();
    const a = createFieldToken('a', '', 'A');
    const b = createFieldToken('b', '', 'B');
    const c = createFieldToken('c', '', 'C');
    holder.append(a, b, c);

    const schemas = {
      a: { type: 'text', name: 'a', label: 'A' },
      b: { type: 'tree', name: 'b', label: 'B' },
      c: { type: 'list', name: 'c', label: 'C' },
    };

    assert.equal(focus.getNextEditableFillFieldToken(holder, a, schemas), b);
    assert.equal(focus.getNextEditableFillFieldToken(holder, b, schemas), c);
    assert.equal(focus.getNextEditableFillFieldToken(holder, c, schemas), null);
    holder.remove();
  });

  it('does not advance after logical or computed pickers', async () => {
    const focus = await import('./fill-field-focus.js');
    assert.equal(focus.shouldAdvanceFillFieldAfterPicker({ type: 'logical' }), false);
    assert.equal(focus.shouldAdvanceFillFieldAfterPicker({ type: 'text' }, { picker: 'logical' }), false);
    assert.equal(focus.shouldAdvanceFillFieldAfterPicker({ type: 'computed' }), false);
    assert.equal(focus.shouldAdvanceFillFieldAfterPicker({ type: 'tree' }), true);
    assert.equal(focus.shouldAdvanceFillFieldAfterPicker({ type: 'text' }), true);
  });

  describe('auto-advance into logical fields', () => {
    const tick = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    const settle = async (done: () => boolean = () => true) => {
      const deadline = Date.now() + 3000;
      while (!done() && Date.now() < deadline) await tick(10);
      // Leave room for any unexpected further advance to show up.
      await tick(150);
    };

    async function setup(pickers: any, values: Record<string, any> = {}) {
      const inline = await import('./inline-fields.js');
      const { SchemaRegistry } = await import('../registry/schema-registry.js');
      const fieldSchemas: any = {
        a: { type: 'text', name: 'a', label: 'A' },
        b: { type: 'logical', name: 'b', label: 'B', defaultValue: null },
        c: { type: 'logical', name: 'c', label: 'C', defaultValue: null },
        d: { type: 'text', name: 'd', label: 'D' },
      };
      const registry = new SchemaRegistry();
      registry.setFieldSchemas(fieldSchemas);
      const holder = makeHolder();
      const updates: Record<string, any> = {};
      const callbacks = {
        ...pickers,
        editorHolder: holder,
        getRegistry: () => registry,
        openTextPicker: async () => 'x',
      };
      const tokens: Record<string, any> = {};
      for (const id of Object.keys(fieldSchemas)) {
        tokens[id] = createFieldToken(id, values[id] ?? '', fieldSchemas[id].label, callbacks);
        holder.append(tokens[id]);
      }
      const pick = (id: string) =>
        inline.pickFillFieldFromToken(tokens[id], callbacks, (key: string, value: any) => {
          updates[key] = value;
        });
      return { holder, tokens, updates, pick };
    }

    it('asks for an answer and continues after confirming', async () => {
      const prompts: any[] = [];
      const answers = [['No'], []];
      const ctx = await setup(
        {
          openListPicker: async (opts: any) => {
            prompts.push(opts);
            return answers.shift();
          },
        },
        { b: true },
      );
      await ctx.pick('a');
      await settle(() => 'd' in ctx.updates);
      assert.deepEqual(prompts.map((p) => [p.title, p.selected]), [['B', ['Yes']], ['C', []]]);
      assert.equal(prompts[0].multi, false);
      assert.equal(prompts[0].preserveSelection, true);
      assert.deepEqual(ctx.updates, { a: 'x', b: false, c: null, d: 'x' });
      ctx.holder.remove();
    });

    it('reads confirmed answers back from the token as booleans', async () => {
      const { readTokenValue } = await import('./inline-fields.js');
      const answers = [['Yes'], ['No']];
      const ctx = await setup({ openListPicker: async () => answers.shift() });
      await ctx.pick('a');
      await settle(() => 'd' in ctx.updates);
      assert.equal(readTokenValue(ctx.tokens.b), true);
      assert.equal(readTokenValue(ctx.tokens.c), false);
      ctx.holder.remove();
    });

    it('uses a host logical picker when provided', async () => {
      const ctx = await setup({ openLogicalPicker: async () => true });
      await ctx.pick('a');
      await settle(() => 'd' in ctx.updates);
      assert.deepEqual(ctx.updates, { a: 'x', b: true, c: true, d: 'x' });
      ctx.holder.remove();
    });

    it('keeps the value and stops when cancelled', async () => {
      let asked = false;
      const ctx = await setup({
        openListPicker: async () => {
          asked = true;
          throw new Error('cancelled');
        },
      });
      await ctx.pick('a');
      await settle(() => asked);
      assert.equal(asked, true);
      assert.deepEqual(ctx.updates, { a: 'x' });
      assert.equal(getFocusedFillFieldToken(ctx.holder), ctx.tokens.b);
      ctx.holder.remove();
    });

    it('does not toggle when no picker is available', async () => {
      const ctx = await setup({});
      await ctx.pick('a');
      await settle();
      assert.deepEqual(ctx.updates, { a: 'x' });
      ctx.holder.remove();
    });

    it('still toggles inline on direct activation', async () => {
      const ctx = await setup({
        openListPicker: async () => assert.fail('unexpected picker'),
      });
      assert.equal(await ctx.pick('b'), true);
      await settle();
      assert.deepEqual(ctx.updates, { b: true });
      ctx.holder.remove();
    });
  });

  it('scrollFillFieldIntoView nearest adjusts scroll parent without scrollIntoView', async () => {
    const focus = await import('./fill-field-focus.js');
    const scroller = document.createElement('div');
    scroller.style.overflowY = 'auto';
    Object.defineProperty(scroller, 'clientHeight', { value: 200, configurable: true });
    Object.defineProperty(scroller, 'scrollHeight', { value: 800, configurable: true });
    let scrollTop = 0;
    Object.defineProperty(scroller, 'scrollTop', {
      configurable: true,
      get() {
        return scrollTop;
      },
      set(value: number) {
        scrollTop = Number(value) || 0;
      },
    });

    const token = createFieldToken('a', '', 'A');
    scroller.append(token);
    document.body.appendChild(scroller);

    let scrollIntoViewCalled = false;
    token.scrollIntoView = (() => {
      scrollIntoViewCalled = true;
    }) as any;

    scroller.getBoundingClientRect = () =>
      ({
        top: 0,
        bottom: 200,
        left: 0,
        right: 300,
        width: 300,
        height: 200,
        x: 0,
        y: 0,
        toJSON() {},
      }) as DOMRect;
    token.getBoundingClientRect = () =>
      ({
        top: 220,
        bottom: 246,
        left: 20,
        right: 120,
        width: 100,
        height: 26,
        x: 20,
        y: 220,
        toJSON() {},
      }) as DOMRect;

    focus.scrollFillFieldIntoView(token);
    assert.equal(scrollIntoViewCalled, false);
    assert.equal(scroller.scrollTop, 46);
    scroller.remove();
  });

  it('scrollFillFieldIntoView with bottomInset keeps the field higher in the scroll parent', async () => {
    const focus = await import('./fill-field-focus.js');
    const scroller = document.createElement('div');
    scroller.style.overflowY = 'auto';
    scroller.style.height = '400px';
    // Force scrollable metrics for linkedom hosts.
    Object.defineProperty(scroller, 'clientHeight', { value: 400, configurable: true });
    Object.defineProperty(scroller, 'scrollHeight', { value: 800, configurable: true });
    let scrollTop = 0;
    Object.defineProperty(scroller, 'scrollTop', {
      configurable: true,
      get() {
        return scrollTop;
      },
      set(value: number) {
        scrollTop = Number(value) || 0;
      },
    });

    const spacer = document.createElement('div');
    spacer.style.height = '500px';
    const token = createFieldToken('a', '', 'A');
    scroller.append(spacer, token);
    document.body.appendChild(scroller);

    scroller.getBoundingClientRect = () =>
      ({
        top: 0,
        bottom: 400,
        left: 0,
        right: 300,
        width: 300,
        height: 400,
        x: 0,
        y: 0,
        toJSON() {},
      }) as DOMRect;
    token.getBoundingClientRect = () =>
      ({
        top: 350,
        bottom: 376,
        left: 20,
        right: 120,
        width: 100,
        height: 26,
        x: 20,
        y: 350,
        toJSON() {},
      }) as DOMRect;

    focus.scrollFillFieldIntoView(token, {
      bottomInset: focus.FILL_FIELD_AUTO_ADVANCE_BOTTOM_INSET,
    });

    // Inset capped at 35% of 400 = 140 → visible bottom 260; scroll by 376 - 260.
    const cappedInset = Math.floor(400 * 0.35);
    assert.equal(scroller.scrollTop, 376 - (400 - cappedInset));
    scroller.remove();
  });

  it('scrollFillFieldIntoView ignores bottomInset on document scroll roots', async () => {
    const focus = await import('./fill-field-focus.js');
    const token = createFieldToken('a', '', 'A');
    document.body.appendChild(token);

    const root = document.scrollingElement ?? document.documentElement;
    let scrollTop = 100;
    Object.defineProperty(root, 'scrollTop', {
      configurable: true,
      get() {
        return scrollTop;
      },
      set(value: number) {
        scrollTop = Number(value) || 0;
      },
    });
    Object.defineProperty(root, 'clientHeight', { value: 800, configurable: true });
    Object.defineProperty(root, 'scrollHeight', { value: 4000, configurable: true });

    const prevInnerHeight = Object.getOwnPropertyDescriptor(window, 'innerHeight');
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });

    token.getBoundingClientRect = () =>
      ({
        top: 700,
        bottom: 726,
        left: 20,
        right: 120,
        width: 100,
        height: 26,
        x: 20,
        y: 700,
        toJSON() {},
      }) as DOMRect;

    focus.scrollFillFieldIntoView(token, {
      bottomInset: focus.FILL_FIELD_AUTO_ADVANCE_BOTTOM_INSET,
    });

    // Nearest only: field bottom 726 is still inside viewport 800 → no scroll.
    assert.equal(scrollTop, 100);

    focus.scrollFillFieldIntoView(token, {
      bottomInset: focus.FILL_FIELD_VOICE_BOTTOM_INSET,
      documentInset: true,
    });
    // Voice public page: keep the field above the bottom inset.
    const voiceInset = Math.min(
      focus.FILL_FIELD_VOICE_BOTTOM_INSET,
      Math.floor(800 * 0.35),
    );
    assert.equal(scrollTop, 100 + (726 - (800 - voiceInset)));
    scrollTop = 100;

    if (prevInnerHeight) {
      Object.defineProperty(window, 'innerHeight', prevInnerHeight);
    } else {
      delete (window as any).innerHeight;
    }
    token.remove();
  });
});
