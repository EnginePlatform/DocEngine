import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { createFieldMappingModal } from './field-mapping-modal.js';

function installDom() {
  const { document } = parseHTML('<!DOCTYPE html><html><body></body></html>');
  const view = document.defaultView;
  globalThis.document = document;
  globalThis.window = Object.assign(view, {
    innerWidth: 1400,
    innerHeight: 900,
    requestAnimationFrame: (cb: FrameRequestCallback) => setTimeout(() => cb(Date.now()), 0) as unknown as number,
  });
  globalThis.HTMLElement = view.HTMLElement;
  globalThis.Element = view.Element;
  globalThis.Event = view.Event;
  globalThis.CustomEvent = view.CustomEvent;
  return document;
}

describe('field mapping modal open/close', () => {
  it('can open, cancel, and open again without hanging', async () => {
    installDom();

    const modal = createFieldMappingModal({
      getTemplate: () => ({
        blocks: [
          {
            type: 'documentSection',
            data: {
              name: 'Invoice',
              label: 'Invoice',
              segments: [{ type: 'text', content: 'Hi' }],
              fieldValues: {},
            },
          },
        ],
        fieldSchemas: {},
      }),
    });

    const first = modal.open({
      spec: { kind: 'fieldMapping', version: 1, rules: [] },
    });

    const overlay = document.querySelector('.modal-overlay--field-mapping') as HTMLElement;
    assert.ok(overlay);
    assert.equal(overlay.hidden, false);

    const cancelBtn = overlay.querySelector('[data-action="cancel"]') as HTMLButtonElement;
    cancelBtn.click();

    await assert.rejects(
      first,
      (err: any) => err?.message === 'cancelled' || err?.name === 'AbortError',
    );
    assert.equal(overlay.hidden, true);

    const second = modal.open({
      spec: { kind: 'fieldMapping', version: 1, rules: [] },
    });
    assert.equal(overlay.hidden, false);

    cancelBtn.click();
    await assert.rejects(
      second,
      (err: any) => err?.message === 'cancelled' || err?.name === 'AbortError',
    );
    assert.equal(overlay.hidden, true);
  });

  it('Expand all fetches lazy related stubs then search finds nested fields', async () => {
    installDom();

    const modal = createFieldMappingModal({
      getTemplate: () => ({
        blocks: [
          {
            type: 'documentSection',
            data: {
              name: 'Note',
              label: 'Note',
              segments: [{ type: 'text', content: 'Hi' }],
              fieldValues: {},
            },
          },
        ],
        fieldSchemas: {},
      }),
    });

    const expandedPaths: string[] = [];
    const openPromise = modal.open({
      spec: {
        kind: 'fieldMapping',
        version: 1,
        rules: [],
        sourceSample: {
          Name: 'Encounter',
          Patient: { __lazy: true, __kind: 'parent', _: 'Expand to load fields' },
        },
      },
      onExpandSourcePath: async (path: string) => {
        expandedPaths.push(path);
        if (path === 'Patient' || path.endsWith('.Patient')) {
          return { Name: 'Alex', PersonBirthdate: '1990-01-15' };
        }
        return { Id: 'x' };
      },
    });

    const overlay = document.querySelector('.modal-overlay--field-mapping') as HTMLElement;
    assert.ok(overlay);

    const tree = overlay.querySelector('[data-role="source-tree"]') as HTMLElement;
    assert.ok(tree.textContent?.includes('Patient'));
    assert.equal(tree.textContent?.includes('PersonBirthdate'), false);

    const expandAll = overlay.querySelector(
      '[data-role="source-expand-all"]',
    ) as HTMLInputElement;
    expandAll.checked = true;
    expandAll.dispatchEvent(new Event('change', { bubbles: true }));

    await new Promise((r) => setTimeout(r, 30));

    assert.ok(expandedPaths.some((p) => p === 'Patient' || p.endsWith('Patient')));
    assert.ok(tree.textContent?.includes('PersonBirthdate'));

    const search = overlay.querySelector('[data-role="source-search"]') as HTMLInputElement;
    search.value = 'PersonBirthdate';
    search.dispatchEvent(new Event('input', { bubbles: true }));

    const birthNode = [...tree.querySelectorAll('.field-mapping-schema__node')].find((node) =>
      (node.textContent ?? '').includes('PersonBirthdate'),
    ) as HTMLElement | undefined;
    assert.ok(birthNode);
    assert.equal(birthNode.hidden, false);

    const cancelBtn = overlay.querySelector('[data-action="cancel"]') as HTMLButtonElement;
    cancelBtn.click();
    await assert.rejects(
      openPromise,
      (err: any) => err?.message === 'cancelled' || err?.name === 'AbortError',
    );
  });
});
