/**
 * Fill-mode field focus: highlight + Tab/Shift+Tab traversal between editable tokens.
 * Separate from design-mode `.field-token--selected` (properties / clipboard).
 */
import { isFieldEditableInFillMode } from '../core/field-schemas.js';
import { sortTokensByDocumentOrder } from './field-selection.js';

export const FILL_FIELD_FOCUSED_CLASS = 'field-token--focused';

export function isFillModalOverlayOpen(root: any = document) {
  return !!root?.querySelector?.('.modal-overlay:not([hidden])');
}

export function clearFillFieldFocus(root: any = document) {
  if (!root?.querySelectorAll) return;
  root.querySelectorAll(`.${FILL_FIELD_FOCUSED_CLASS}`).forEach((el: any) => {
    el.classList.remove(FILL_FIELD_FOCUSED_CLASS);
  });
}

export function getFocusedFillFieldToken(root: any) {
  if (!root?.querySelector) return null;
  return root.querySelector(`.field-token.${FILL_FIELD_FOCUSED_CLASS}`);
}

/**
 * Mark a token as the focused fill field (document-wide within root).
 * @returns {HTMLElement | null}
 */
export function setFillFieldFocus(token: any, root: any = document) {
  if (!token?.classList) return null;
  const scope = root?.querySelectorAll ? root : document;
  clearFillFieldFocus(scope);
  token.classList.add(FILL_FIELD_FOCUSED_CLASS);
  return token;
}

function resolveFieldSchemas(getFieldSchemas: any) {
  if (typeof getFieldSchemas === 'function') return getFieldSchemas() ?? {};
  if (getFieldSchemas && typeof getFieldSchemas === 'object') return getFieldSchemas;
  return {};
}

/**
 * Editable fill-mode tokens in document order (prose + table cells).
 * Skips design/preview tokens and computed/readonly fields.
 */
export function collectEditableFillFieldTokens(holder: any, getFieldSchemas: any) {
  if (!holder?.querySelectorAll) return [];
  const schemas = resolveFieldSchemas(getFieldSchemas);
  const tokens = [...holder.querySelectorAll('.field-token')].filter((token: any) => {
    if (!token?.dataset?.fieldId) return false;
    if (token.classList.contains('field-token--design')) return false;
    if (token.classList.contains('field-token--preview')) return false;
    const fieldId = token.dataset.fieldId;
    return isFieldEditableInFillMode(schemas[fieldId], { fieldId, fieldSchemas: schemas });
  });
  return sortTokensByDocumentOrder(tokens);
}

/**
 * Place caret near the token so the hosting contenteditable keeps receiving keys.
 */
export function placeCaretNearFillField(token: any) {
  if (!token?.isConnected) return;
  const editable =
    token.closest?.(
      '.document-section__body, .template-block__body, .template-block__inline, [contenteditable="true"]',
    ) ?? null;
  if (editable && typeof editable.focus === 'function') {
    try {
      editable.focus({ preventScroll: true });
    } catch {
      editable.focus();
    }
  }

  try {
    const range = document.createRange();
    range.setStartBefore(token);
    range.collapse(true);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  } catch {
    // linkedom / detached — ignore
  }
}

/**
 * Move fill focus by +1 (Tab) or -1 (Shift+Tab).
 * With no current focus: Tab → first field, Shift+Tab → last field.
 * @returns {HTMLElement | null} newly focused token, or null if none
 */
export function moveFillFieldFocus(holder: any, direction: 1 | -1, getFieldSchemas: any) {
  const tokens = collectEditableFillFieldTokens(holder, getFieldSchemas);
  if (!tokens.length) return null;

  const current = getFocusedFillFieldToken(holder);
  let index = current ? tokens.indexOf(current) : -1;

  let nextIndex: number;
  if (index < 0) {
    nextIndex = direction > 0 ? 0 : tokens.length - 1;
  } else {
    nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= tokens.length) {
      // Stay on current at ends (no wrap) so users don't lose place.
      return current;
    }
  }

  const next = tokens[nextIndex];
  setFillFieldFocus(next, holder);
  scrollFillFieldIntoView(next, {
    bottomInset: FILL_FIELD_AUTO_ADVANCE_BOTTOM_INSET,
  });
  placeCaretNearFillField(next);
  return next;
}

/**
 * Extra space below a focused/activated fill field so it sits higher in the
 * editor scroller (picker clearance + last-field gap).
 */
export const FILL_FIELD_AUTO_ADVANCE_BOTTOM_INSET = 200;

/**
 * Voice overlay has no bottom picker. Keep the current field above the
 * bottom edge so the next rows stay visible.
 */
export const FILL_FIELD_VOICE_BOTTOM_INSET = 180;

/** Cap inset vs scrollport height so short hosts do not yank the field to the top. */
const FILL_FIELD_BOTTOM_INSET_MAX_RATIO = 0.35;

function isScrollableOverflowY(value: string) {
  return value === 'auto' || value === 'scroll' || value === 'overlay';
}

function readOverflowY(node: any): string {
  try {
    const computed =
      typeof window !== 'undefined' ? window.getComputedStyle?.(node)?.overflowY : '';
    if (computed && computed !== 'visible') return computed;
  } catch {
    // linkedom / missing getComputedStyle
  }
  return String(node?.style?.overflowY || node?.style?.overflow || '');
}

function isDocumentScrollRoot(node: any): boolean {
  if (!node || typeof document === 'undefined') return false;
  return (
    node === document.scrollingElement ||
    node === document.documentElement ||
    node === document.body
  );
}

function canScrollY(node: any): boolean {
  return (node?.scrollHeight ?? 0) > (node?.clientHeight ?? 0) + 1;
}

/**
 * Prefer DocEngine editor scroll hosts over walking to the Lightning page.
 */
function findPreferredEditorScrollParent(token: any): any {
  if (!token?.closest) return null;
  const preferred = token.closest(
    '.design-panel__editor-scroll, .editor-root, .doc-shell',
  );
  if (!preferred) return null;
  if (!isScrollableOverflowY(readOverflowY(preferred))) return null;
  if (!canScrollY(preferred)) return null;
  return preferred;
}

function findFillFieldScrollParent(token: any): any {
  const preferred = findPreferredEditorScrollParent(token);
  if (preferred) return preferred;

  let node = token?.parentElement ?? null;
  while (node && node !== document.body && node !== document.documentElement) {
    const overflowY = readOverflowY(node);
    if (isScrollableOverflowY(overflowY) && canScrollY(node)) return node;
    node = node.parentElement;
  }
  return typeof document !== 'undefined'
    ? (document.scrollingElement ?? document.documentElement ?? null)
    : null;
}

function readScrollParentViewportRect(scrollParent: any): {
  top: number;
  bottom: number;
  height: number;
} {
  // documentElement.getBoundingClientRect() is the full document — use the
  // visual viewport so page-level nearest math does not overscroll.
  if (isDocumentScrollRoot(scrollParent) && typeof window !== 'undefined') {
    const height = Number(window.innerHeight) || 0;
    return { top: 0, bottom: height, height };
  }
  const rect = scrollParent.getBoundingClientRect();
  return {
    top: rect.top,
    bottom: rect.bottom,
    height: rect.height || scrollParent.clientHeight || 0,
  };
}

/**
 * Scroll a fill token into view by adjusting the scroll parent only.
 * Never call Element.scrollIntoView — that also scrolls Lightning page
 * ancestors (record Details jump into view).
 *
 * Default is nearest. Pass `bottomInset` (auto-advance) to keep the field a
 * bit higher in an *editor* scroller. Page/document scroll ignores inset
 * unless `documentInset` is set — voice fill on a public page scrolls the
 * document and still needs room below the current field.
 */
export function scrollFillFieldIntoView(
  token: any,
  options: { bottomInset?: number; documentInset?: boolean } = {},
) {
  if (!token?.isConnected) return;
  if (!token.getBoundingClientRect) return;

  const scrollParent = findFillFieldScrollParent(token);
  if (!scrollParent || typeof scrollParent.scrollTop !== 'number') return;

  let bottomInset = Math.max(0, Number(options.bottomInset) || 0);
  const parentRect = readScrollParentViewportRect(scrollParent);
  const tokenRect = token.getBoundingClientRect();

  // Lightning record pages scroll the document — inset would push the canvas
  // into Details. Keep nearest-only on document scroll roots unless the
  // caller opts in (public voice fill).
  if (isDocumentScrollRoot(scrollParent) && !options.documentInset) {
    bottomInset = 0;
  } else if (bottomInset > 0 && parentRect.height > 0) {
    bottomInset = Math.min(
      bottomInset,
      Math.max(0, Math.floor(parentRect.height * FILL_FIELD_BOTTOM_INSET_MAX_RATIO)),
    );
  }

  const visibleBottom = parentRect.bottom - bottomInset;
  const visibleTop = parentRect.top + (bottomInset ? 12 : 0);

  if (tokenRect.bottom > visibleBottom) {
    scrollParent.scrollTop += tokenRect.bottom - visibleBottom;
  } else if (tokenRect.top < visibleTop) {
    scrollParent.scrollTop -= visibleTop - tokenRect.top;
  }
}

export function resolveFillFocusHolder(container: any, options: any = {}) {
  return (
    options.editorHolder ??
    container?.closest?.('.codex-editor, .editor-holder, [data-docengine-editor]') ??
    container
  );
}

/**
 * Next editable fill token after `currentToken` in document order.
 * @returns {HTMLElement | null} next token, or null when current is last / unknown
 */
export function getNextEditableFillFieldToken(
  holder: any,
  currentToken: any,
  getFieldSchemas: any,
) {
  const tokens = collectEditableFillFieldTokens(holder, getFieldSchemas);
  if (!tokens.length || !currentToken) return null;

  let index = tokens.indexOf(currentToken);
  if (index < 0) {
    const fieldId = currentToken?.dataset?.fieldId;
    if (fieldId) {
      index = tokens.findIndex((t: any) => t?.dataset?.fieldId === String(fieldId));
    }
  }
  if (index < 0 || index >= tokens.length - 1) return null;
  return tokens[index + 1] ?? null;
}

/**
 * Logical fields cycle inline (no modal) — do not auto-advance after activate.
 * pickFillFieldFromToken overrides this when it asked for the value in a modal.
 */
export function shouldAdvanceFillFieldAfterPicker(schema: any, def: any = null) {
  if (schema?.type === 'logical' || def?.picker === 'logical') return false;
  if (schema?.type === 'computed' || def?.picker === 'computed') return false;
  return true;
}

/**
 * Re-apply fill focus after a picker closes (confirm or cancel).
 * Modal tear-down moves DOM focus away; restore the ring + caret so Tab keeps working.
 * Defers caret restore one frame so it wins over the browser's post-modal focus shift.
 */
export function restoreFillFieldFocusAfterPicker(
  fieldId: any,
  root: any,
  fallbackToken: any = null,
) {
  const scope = root?.querySelectorAll ? root : document;

  const findToken = () => {
    if (fieldId && scope?.querySelector) {
      try {
        const found = scope.querySelector(
          `.field-token[data-field-id="${CSS.escape(String(fieldId))}"]`,
        );
        if (found?.isConnected) return found;
      } catch {
        /* ignore invalid selectors / missing CSS.escape */
      }
    }
    return fallbackToken?.isConnected ? fallbackToken : null;
  };

  const live = findToken();
  if (!live) return null;

  setFillFieldFocus(live, scope);
  live.classList.remove('field-token--active');

  const applyCaret = () => {
    if (isFillModalOverlayOpen()) return;
    const again = findToken();
    if (!again) return;
    setFillFieldFocus(again, scope);
    placeCaretNearFillField(again);
  };

  // After modal hide, browsers often move focus asynchronously — restore twice.
  const schedule =
    typeof requestAnimationFrame === 'function'
      ? (fn: () => void) => requestAnimationFrame(fn)
      : (fn: () => void) => setTimeout(fn, 0);

  schedule(() => {
    applyCaret();
    setTimeout(applyCaret, 0);
  });

  return live;
}

/**
 * Run `fn` after the fill modal overlay has finished tearing down.
 * Retries briefly so the next picker does not stack on a closing overlay.
 */
export function scheduleAfterFillModalClose(fn: () => void, root: any = document) {
  const run = (attemptsLeft: number) => {
    if (typeof fn !== 'function') return;
    if (isFillModalOverlayOpen(root) && attemptsLeft > 0) {
      setTimeout(() => run(attemptsLeft - 1), 16);
      return;
    }
    fn();
  };

  const schedule =
    typeof requestAnimationFrame === 'function'
      ? (cb: () => void) => requestAnimationFrame(cb)
      : (cb: () => void) => setTimeout(cb, 0);

  schedule(() => {
    setTimeout(() => run(12), 0);
  });
}
