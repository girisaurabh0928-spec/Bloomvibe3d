import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CATEGORIES,
  TEMPLATES,
  filterTemplates,
  formatTemplateNumber,
  getExactTemplateNumber,
  getTemplateById,
} from './templates';
import { INSPIRE_LOVE_NOTES } from './loveNotes';

test('contains 131 unique templates with unique IDs and names', () => {
  assert.ok(TEMPLATES.length >= 130, `Expected at least 130 templates, got ${TEMPLATES.length}`);
  assert.equal(TEMPLATES.length, 131);

  const ids = new Set(TEMPLATES.map((t) => t.id));
  const names = new Set(TEMPLATES.map((t) => t.name.toLowerCase()));
  assert.equal(ids.size, TEMPLATES.length, 'Template IDs must be unique');
  assert.equal(names.size, TEMPLATES.length, 'Template names must be unique');
});

test('all 10 categories match requested counts', () => {
  assert.equal(CATEGORIES.length, 10);
  for (const cat of CATEGORIES) {
    const matching = TEMPLATES.filter((t) => t.categoryId === cat.id);
    assert.equal(matching.length, cat.count, `Category ${cat.id} mismatch`);
  }
});

test('instant search filters accurately by ID, keyword, and category', () => {
  const byId = filterTemplates(TEMPLATES, '#024', 'all');
  assert.equal(byId.length, 1);
  assert.equal(byId[0].id, '024');

  const roses = filterTemplates(TEMPLATES, 'Rose', 'all');
  assert.ok(roses.length >= 10);

  const sakura = filterTemplates(TEMPLATES, 'Sakura', 'all');
  assert.ok(sakura.length >= 5);

  const sorry = filterTemplates(TEMPLATES, 'Sorry', 'cute-apology');
  assert.equal(sorry.length, 12);

  assert.equal(getTemplateById('#001')?.name, 'Midnight Rose Bouquet');
  assert.equal(getTemplateById('16')?.name, 'Runaway No Prank');
  for (let i = 0; i < 10; i += 1) {
    assert.equal(TEMPLATES[i].categoryId, 'blooming-bouquets');
    assert.equal(TEMPLATES[i].kind, 'bouquet');
  }
});

test('sequential numbering formats cleanly and places exact number matches first', () => {
  assert.equal(formatTemplateNumber('001'), '1');
  assert.equal(formatTemplateNumber('009'), '9');
  assert.equal(formatTemplateNumber('012'), '12');
  assert.equal(formatTemplateNumber('131'), '131');

  assert.equal(getExactTemplateNumber('1'), 1);
  assert.equal(getExactTemplateNumber('#5'), 5);
  assert.equal(getExactTemplateNumber('012'), 12);
  assert.equal(getExactTemplateNumber('131'), 131);
  assert.equal(getExactTemplateNumber('0'), null);
  assert.equal(getExactTemplateNumber('999'), null);
  assert.equal(getExactTemplateNumber('rose'), null);

  for (const num of ['1', '2', '5', '12', '131']) {
    const results = filterTemplates(TEMPLATES, num, 'all');
    assert.ok(results.length >= 1, `Expected at least 1 match for ${num}`);
    assert.equal(formatTemplateNumber(results[0].id), num, `Expected #${num} first`);
  }
});

test('contains 50+ trendy English love notes with zero Devanagari characters', () => {
  assert.ok(INSPIRE_LOVE_NOTES.length >= 50);
  const devanagari = /[\u0900-\u097F]/;
  for (const note of INSPIRE_LOVE_NOTES) {
    assert.equal(devanagari.test(note), false, `Found non-English script in note: ${note}`);
  }
  for (const tpl of TEMPLATES) {
    assert.equal(devanagari.test(tpl.name), false, `Found non-English script in name: ${tpl.name}`);
    assert.equal(devanagari.test(tpl.defaultMessage), false, `Found non-English script in message: ${tpl.defaultMessage}`);
  }
});
