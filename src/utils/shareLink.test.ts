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
  assert.equal(url.includes('?b=31&n='), true);
  const query = url.slice(url.indexOf('?'));
  const parsed = parseShareParams(query);

  assert.deepEqual(parsed, payload);
});

test('short share URL uses compact 1-char query params (?g=1, ?b=4&n=Mahi) and Hindi message', () => {
  const shortUrl = buildShortShareUrl('https://bloomvibe3d.app', '001', '/');
  assert.equal(shortUrl, 'https://bloomvibe3d.app/?g=1');

  const unchangedMsgUrl = buildShortShareUrl('https://bloomvibe3d.app', '001', '/', {
    message: 'Default note',
    defaultMessage: 'Default note',
  });
  assert.equal(unchangedMsgUrl, 'https://bloomvibe3d.app/?g=1');

  const templateFourUrl = buildShortShareUrl('https://bloomvibe3d.app', '004', '/', {
    toName: 'Mahi',
  });
  assert.equal(templateFourUrl, 'https://bloomvibe3d.app/?b=4&n=Mahi');

  const parsedFour = parseShareParams('?b=4&n=Mahi');
  assert.deepEqual(parsedFour, {
    templateId: '004',
    toName: 'Mahi',
    message: '',
    fromName: '',
  });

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
  assert.equal(sp.get('g'), '1');
  assert.equal(sp.get('n'), 'Maya');
  assert.equal(sp.get('f'), 'Liam');
  assert.equal(sp.get('q'), 'Will you go to Paris?');
  assert.equal(sp.get('y'), 'Oui! 💖');
  assert.equal(sp.get('x'), 'Nope');

  const expectedMessage = `${SHARE_MESSAGE_HEADER}\n${shortUrl}`;
  assert.equal(buildShareMessage(shortUrl), expectedMessage);
  assert.equal(
    expectedMessage,
    'आपके लिए कुछ है यहाँ पर, खोलो और देख लो ✨👇\nhttps://bloomvibe3d.app/?g=1',
  );
  assert.equal(
    buildShareMessage(shortUrl, 'Maya'),
    'Maya, आपके लिए कुछ है यहाँ पर, खोलो और देख लो ✨👇\nhttps://bloomvibe3d.app/?g=1',
  );

  const html = buildRichShareHtml(shortUrl);
  assert.equal(
    html,
    'आपके लिए कुछ है यहाँ पर, खोलो और देख लो ✨👇<br/><a href="https://bloomvibe3d.app/?g=1">https://bloomvibe3d.app/?g=1</a>',
  );
  assert.equal(
    buildRichShareHtml(shortUrl, 'Maya'),
    'Maya, आपके लिए कुछ है यहाँ पर, खोलो और देख लो ✨👇<br/><a href="https://bloomvibe3d.app/?g=1">https://bloomvibe3d.app/?g=1</a>',
  );
  assert.equal(SHARE_LINK_TEXT, 'Babe, this is for you — click here ❤️');
});

test('parseShareParams handles compact links, legacy links, bare ?t=2 reservation, and malformed input', () => {
  assert.equal(parseShareParams(''), null);
  assert.equal(parseShareParams('?foo=bar'), null);
  assert.equal(parseShareParams('?t=abc'), null);
  assert.equal(parseShareParams('?t=2'), null);

  assert.deepEqual(parseShareParams('?t=2&gift=1'), {
    templateId: '002',
    toName: '',
    message: '',
    fromName: '',
  });

  assert.deepEqual(parseShareParams('?g=1'), {
    templateId: '001',
    toName: '',
    message: '',
    fromName: '',
  });

  assert.deepEqual(parseShareParams('?b=4&n=Mahi'), {
    templateId: '004',
    toName: 'Mahi',
    message: '',
    fromName: '',
  });

  assert.deepEqual(parseShareParams('?t=7&to=Maya'), {
    templateId: '007',
    toName: 'Maya',
    message: '',
    fromName: '',
  });

  assert.deepEqual(parseShareParams('?gift=1'), {
    templateId: '001',
    toName: '',
    message: '',
    fromName: '',
  });

  assert.deepEqual(parseShareParams('?gift=1&t=16'), {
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
