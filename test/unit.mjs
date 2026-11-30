import assert from 'node:assert/strict';
import { regexRedact, leakCheck } from '../src/redact.js';
import { SAMPLES } from '../src/samples.js';

let pass = 0;
const t = (name, fn) => { fn(); pass++; console.log('ok -', name); };

t('emails are redacted', () => {
  const r = regexRedact('mail me at dev.s@nimbusnet.in please');
  assert.ok(!r.text.includes('@')); assert.ok(r.text.includes('[EMAIL_1]'));
});
t('phone numbers are redacted', () => {
  const r = regexRedact('call 98765 43210 now');
  assert.ok(!/98765/.test(r.text));
});
t('card and id numbers are redacted', () => {
  const r = regexRedact('card 4111 1111 1111 1111 and aadhaar 4321 5678 9012');
  assert.ok(!/4111/.test(r.text)); assert.ok(!/5678/.test(r.text));
});
t('speaker names become tokens, roles stay', () => {
  const r = regexRedact('Rohan (Agent): hi Meera\nMeera: hello Rohan');
  assert.ok(!/Rohan|Meera/.test(r.text), r.text);
});
t('amounts are redacted', () => {
  const r = regexRedact('pay Rs. 12,500 or $40');
  assert.ok(!/12,500/.test(r.text));
});
t('same value gets the same token', () => {
  const r = regexRedact('a@b.co and again a@b.co');
  assert.equal((r.text.match(/\[EMAIL_1\]/g) || []).length, 2);
});
t('every bundled sample passes the leak check after redaction', () => {
  for (const [k, v] of Object.entries(SAMPLES)) {
    const r = regexRedact(v);
    assert.ok(!leakCheck(r.text), k + ' leaked: ' + r.text);
    assert.ok(r.found >= 3, k + ' found only ' + r.found);
  }
});
t('leakCheck catches raw email', () => { assert.ok(leakCheck('x a@b.com y')); });
console.log(pass + ' tests passed');
