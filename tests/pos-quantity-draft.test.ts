import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBasketQuantityDraft } from '../src/utils/posQuantityDraft';

test('clearing the initial quantity is an editing state, not a zero-quantity basket update', () => {
  assert.equal(parseBasketQuantityDraft(''), null);
  assert.equal(parseBasketQuantityDraft('0'), null);
  assert.equal(parseBasketQuantityDraft('12'), 12);
});

test('only positive whole quantities can be committed', () => {
  for (const draft of ['-1', '1.5', 'abc', '9007199254740993']) {
    assert.equal(parseBasketQuantityDraft(draft), null);
  }
  assert.equal(parseBasketQuantityDraft('1'), 1);
});
