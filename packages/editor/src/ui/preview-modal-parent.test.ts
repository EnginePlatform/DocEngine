import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { resolvePreviewModalParent } from './wire-modal-palette.js';

function installDom(html = '<!DOCTYPE html><html><body></body></html>') {
  const { document } = parseHTML(html);
  const view = document.defaultView;
  globalThis.document = document;
  globalThis.window = view;
  globalThis.HTMLElement = view.HTMLElement;
  globalThis.Element = view.Element;
  globalThis.Node = view.Node;
  if (view.ShadowRoot) globalThis.ShadowRoot = view.ShadowRoot;
  return document;
}

describe('resolvePreviewModalParent', () => {
  it('mounts on document.body in Template design mode even under a generic dialog', () => {
    const document = installDom();
    const designer = document.createElement('div');
    designer.setAttribute('role', 'dialog');
    designer.className = 'template-designer-window';
    const holder = document.createElement('div');
    holder.className = 'editor-root';
    designer.appendChild(holder);
    document.body.appendChild(designer);

    assert.equal(resolvePreviewModalParent(holder), document.body);
  });

  it('still mounts inside a Lightning modal shell for fill preview', () => {
    const document = installDom();
    const modal = document.createElement('div');
    modal.className = 'slds-modal';
    const container = document.createElement('div');
    container.className = 'slds-modal__container';
    const holder = document.createElement('div');
    holder.className = 'editor-root';
    container.appendChild(holder);
    modal.appendChild(container);
    document.body.appendChild(modal);

    assert.equal(resolvePreviewModalParent(holder), container);
  });

  it('still mounts inside .doc-shell when the fill editor is not in a Lightning modal', () => {
    const document = installDom();
    const shell = document.createElement('div');
    shell.className = 'doc-shell';
    const holder = document.createElement('div');
    holder.className = 'editor-root';
    shell.appendChild(holder);
    document.body.appendChild(shell);

    assert.equal(resolvePreviewModalParent(holder), shell);
  });

  it('escapes LWC shadow + generic dialog ancestors used by Template design mode', () => {
    const document = installDom();
    const designer = document.createElement('div');
    designer.setAttribute('role', 'dialog');
    designer.className = 'template-designer-window';
    const host = document.createElement('c-doc-engine-template-builder');
    const shadow = host.attachShadow({ mode: 'open' });
    const holder = document.createElement('div');
    holder.className = 'editor-root';
    shadow.appendChild(holder);
    designer.appendChild(host);
    document.body.appendChild(designer);

    assert.equal(resolvePreviewModalParent(holder), document.body);
  });

  it('still finds a Lightning modal ancestor from inside LWC shadow', () => {
    const document = installDom();
    const modal = document.createElement('div');
    modal.className = 'slds-modal';
    const container = document.createElement('div');
    container.className = 'slds-modal__container';
    const host = document.createElement('c-doc-engine-modal');
    const shadow = host.attachShadow({ mode: 'open' });
    const holder = document.createElement('div');
    holder.className = 'editor-root';
    shadow.appendChild(holder);
    container.appendChild(host);
    modal.appendChild(container);
    document.body.appendChild(modal);

    assert.equal(resolvePreviewModalParent(holder), container);
  });
});
