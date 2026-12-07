import assert from 'node:assert/strict';
import { seedOrder } from '../src/utils/seedOrder.js';
import { parseGameSettings } from '../src/utils/gameSettings.js';

describe('seedOrder', () => {
  it('is incomplete until both seeds exist', () => {
    assert.equal(seedOrder({ p1: null, p2: null }), 'incomplete');
    assert.equal(seedOrder({ p1: { x: 1, y: 1 }, p2: null }), 'incomplete');
  });
  it('accepts P1 left of P2', () => {
    assert.equal(seedOrder({ p1: { x: 10, y: 5 }, p2: { x: 20, y: 5 } }), 'ok');
  });
  it('flags P1 right of P2, and equal x', () => {
    assert.equal(seedOrder({ p1: { x: 30, y: 5 }, p2: { x: 20, y: 5 } }), 'swapped');
    assert.equal(seedOrder({ p1: { x: 20, y: 5 }, p2: { x: 20, y: 9 } }), 'swapped');
  });
});

describe('parseGameSettings', () => {
  it('treats blank fields as "use the default"', () => {
    const s = parseGameSettings({ pinHold: '', leadMargin: ' ' });
    assert.deepEqual([s.pinHold, s.leadMargin, s.errors], [null, null, {}]);
  });
  it('parses valid values', () => {
    const s = parseGameSettings({ pinHold: '2.5', leadMargin: '12' });
    assert.deepEqual([s.pinHold, s.leadMargin], [2.5, 12]);
  });
  it('rejects zero, negative, and fractional margins', () => {
    assert.ok(parseGameSettings({ pinHold: '0', leadMargin: '' }).errors.pinHold);
    assert.ok(parseGameSettings({ pinHold: '-1', leadMargin: '' }).errors.pinHold);
    assert.ok(parseGameSettings({ pinHold: '', leadMargin: '2.5' }).errors.leadMargin);
    assert.ok(parseGameSettings({ pinHold: 'abc', leadMargin: '' }).errors.pinHold);
  });
});