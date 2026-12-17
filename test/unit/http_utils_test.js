const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { Readable } = require('node:stream');
const {
  readJsonBody,
  requireObject,
  positiveInt,
  optionalInt,
  optionalDecimalString,
  optionalNumber,
  optionalBoolean,
  optionalEnum,
  requiredDate,
} = require('../../src/api/http_utils');

const bodyOf = (text) => Readable.from([Buffer.from(text, 'utf8')]);

describe('readJsonBody', () => {
  it('розбирає JSON', async () => {
    assert.deepEqual(await readJsonBody(bodyOf('{"a":1,"b":"тест"}')), { a: 1, b: 'тест' });
  });

  it('порожнє тіло дає порожній об’єкт', async () => {
    assert.deepEqual(await readJsonBody(Readable.from([])), {});
  });

  it('некоректний JSON -> 400', async () => {
    await assert.rejects(() => readJsonBody(bodyOf('{oops')), (e) => e.status === 400);
  });

  it('занадто велике тіло -> 413', async () => {
    await assert.rejects(() => readJsonBody(bodyOf('x'.repeat(50)), 10), (e) => e.status === 413);
  });
});

describe('requireObject', () => {
  it('пропускає об’єкт', () => assert.deepEqual(requireObject({ a: 1 }), { a: 1 }));
  it('відхиляє масив, null і примітиви', () => {
    for (const bad of [[], null, 5, 'str', undefined]) {
      assert.throws(() => requireObject(bad), (e) => e.status === 400);
    }
  });
});

describe('розбір параметрів URL', () => {
  it('positiveInt', () => {
    assert.equal(positiveInt('42', 'id'), 42);
    for (const bad of ['0', '-1', '1.5', 'abc', '', '01', '99999999999999999999']) {
      assert.throws(() => positiveInt(bad, 'id'), (e) => e.status === 400, bad);
    }
  });

  it('optionalInt', () => {
    assert.equal(optionalInt(undefined, 'limit'), undefined);
    assert.equal(optionalInt('', 'limit'), undefined);
    assert.equal(optionalInt('0', 'offset'), 0);
    assert.equal(optionalInt('25', 'limit'), 25);
    assert.throws(() => optionalInt('-1', 'limit'), (e) => e.status === 400);
    assert.throws(() => optionalInt('1.5', 'limit'), (e) => e.status === 400);
  });

  it('optionalDecimalString і optionalNumber', () => {
    assert.equal(optionalDecimalString('10.50', 'p'), '10.50');
    assert.equal(optionalDecimalString(undefined, 'p'), undefined);
    assert.equal(optionalNumber('55', 'p'), 55);
    for (const bad of ['-1', 'abc', '1e5', '1,5']) {
      assert.throws(() => optionalDecimalString(bad, 'p'), (e) => e.status === 400, bad);
    }
  });

  it('optionalBoolean', () => {
    assert.equal(optionalBoolean('true', 'b'), true);
    assert.equal(optionalBoolean('false', 'b'), false);
    assert.equal(optionalBoolean(undefined, 'b'), undefined);
    assert.throws(() => optionalBoolean('yes', 'b'), (e) => e.status === 400);
  });

  it('optionalEnum', () => {
    assert.equal(optionalEnum('pending', 's', ['pending', 'completed']), 'pending');
    assert.equal(optionalEnum(undefined, 's', ['pending']), undefined);
    assert.throws(() => optionalEnum('other', 's', ['pending']), (e) => e.status === 400);
  });

  it('requiredDate', () => {
    assert.equal(requiredDate('2026-01-01', 'from').toISOString(), '2026-01-01T00:00:00.000Z');
    assert.throws(() => requiredDate(undefined, 'from'), (e) => e.status === 400);
    assert.throws(() => requiredDate('не дата', 'from'), (e) => e.status === 400);
  });
});
