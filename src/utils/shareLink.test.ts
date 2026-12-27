import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRichShareHtml,
  buildShareMessage,
  buildShareUrl,
  buildShortShareUrl,
  decodeUtf8Token,
  encodeUtf8Token,
  parseShareParams,
  SHARE_LINK_TEXT,
  SHARE_MESSAGE_HEADER,
} from './shareLink';

test('UTF-8 share link round-trips emojis, accents, and punctuation safely', () => {
  const payload = {
    templateId: '031',
    toName: 'Chloé 💖',
    message: 'I love you more than coffee & rainy London walks! 🌹✨',
    fromName: 'Liam',
  };

  const url = buildShareUrl('https://bloomvibe3d.example', payload, '/');
  const query = url.slice(url.indexOf('?'));
  const parsed = parseShareParams(query);

  assert.deepEqual(parsed, payload);
});

test('short share URL ends in ?gift=1 and formats exact share message', () => {
  const shortUrl = buildShortShareUrl('https://bloomvibe3d.app', '001', '/');
  assert.equal(shortUrl, 'https://bloomvibe3d.app/?gift=1');

  const unchangedMsgUrl = buildShortShareUrl('https://bloomvibe3d.app', '001', '/', {
    message: 'Default note',
    defaultMessage: 'Default note',
  });
  assert.equal(unchangedMsgUrl, 'https://bloomvibe3d.app/?gift=1');

  const templateFiveUrl = buildShortShareUrl('https://bloomvibe3d.app', '005', '/');
  assert.equal(templateFiveUrl, 'https://bloomvibe3d.app/?t=5&gift=1');

  const customUrl = buildShortShareUrl('https://bloomvibe3d.app', '001', '/', {
    question: 'Will you go to Paris?',
    yesLabel: 'Oui! 💖',
    noLabel: 'Nope',
    toName: 'Maya',
    fromName: 'Liam',
  });
  const customQuery = customUrl.slice(customUrl.indexOf('?'));
  const parsedCustom = parseShareParams(customQuery);
  assert.equal(parsedCustom?.templateId, '001');
  assert.equal(parsedCustom?.toName, 'Maya');
  assert.equal(parsedCustom?.fromName, 'Liam');
  const sp = new URLSearchParams(customQuery);
  assert.equal(sp.get('gift'), '1');
  assert.equal(sp.get('q'), 'Will you go to Paris?');
  assert.equal(sp.get('y'), 'Oui! 💖');
  assert.equal(sp.get('n'), 'Nope');

  const parsed = parseShareParams('?gift=1');
  assert.equal(parsed?.templateId, '001');

  const expectedMessage = `${SHARE_MESSAGE_HEADER}\n${shortUrl}`;
  assert.equal(buildShareMessage(shortUrl), expectedMessage);
  assert.equal(
    expectedMessage,
    '🎁✨ Open Babe, This is for You ❤️ ✨🎁\n👇 Tap to unwrap your surprise:\nhttps://bloomvibe3d.app/?gift=1',
  );

  const html = buildRichShareHtml(shortUrl);
  assert.equal(
    html,
    '🎁✨ Open Babe, This is for You ❤️ ✨🎁<br/>👇 Tap to unwrap your surprise:<br/><a href="https://bloomvibe3d.app/?gift=1">https://bloomvibe3d.app/?gift=1</a>',
  );
  assert.equal(SHARE_LINK_TEXT, 'Babe, this is for you — click here ❤️');
});

test('parseShareParams handles malformed or missing query gracefully', () => {
  assert.equal(parseShareParams(''), null);
  assert.equal(parseShareParams('?foo=bar'), null);
  assert.equal(parseShareParams('?t=abc'), null);

  const padded = parseShareParams('?t=7&to=Maya');
  assert.deepEqual(padded, {
    templateId: '007',
    toName: 'Maya',
    message: '',
    fromName: '',
  });

  const giftOnly = parseShareParams('?gift=1');
  assert.deepEqual(giftOnly, {
    templateId: '001',
    toName: '',
    message: '',
    fromName: '',
  });

  const giftWithTemplate = parseShareParams('?gift=1&t=16');
  assert.deepEqual(giftWithTemplate, {
    templateId: '016',
    toName: '',
    message: '',
    fromName: '',
  });
});

test('UTF-8 token base64 round-trip preserves emojis', () => {
  const raw = 'Forever yours — Montréal 💘';
  assert.equal(decodeUtf8Token(encodeUtf8Token(raw)), raw);
});
