import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isTableBordersMode, resolveTableBorders } from './table-borders.js';

describe('resolveTableBorders', () => {
  it('defaults to grid', () => {
    assert.equal(resolveTableBorders(undefined), 'grid');
    assert.equal(resolveTableBorders({}), 'grid');
    assert.equal(resolveTableBorders({ hideBorders: false }), 'grid');
  });

  it('maps legacy hideBorders to none', () => {
    assert.equal(resolveTableBorders({ hideBorders: true }), 'none');
  });

  it('prefers explicit borders over hideBorders', () => {
    assert.equal(resolveTableBorders({ borders: 'horizontal', hideBorders: true }), 'horizontal');
    assert.equal(resolveTableBorders({ borders: 'outline' }), 'outline');
    assert.equal(resolveTableBorders({ borders: 'none' }), 'none');
    assert.equal(resolveTableBorders({ borders: 'grid', hideBorders: true }), 'grid');
  });

  it('ignores unknown borders values', () => {
    assert.equal(isTableBordersMode('horizontal'), true);
    assert.equal(isTableBordersMode('double'), false);
    assert.equal(resolveTableBorders({ borders: 'double', hideBorders: true }), 'none');
  });
});
