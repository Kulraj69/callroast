import { initializeApp } from 'firebase/app';
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode } from 'firebase/ai';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';
import cfg from './firebase-config.json';
import { regexRedact, leakCheck } from './redact.js';
import { SAMPLES } from './samples.js';

const $ = (id) => document.getElementById(id);
const app = initializeApp(cfg);
const dbg = import.meta.env.VITE_APPCHECK_DEBUG_TOKEN;
const siteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY;
if (dbg) self.FIREBASE_APPCHECK_DEBUG_TOKEN = dbg;
if (dbg || siteKey) initializeAppCheck(app, { provider: new ReCaptchaV3Provider(siteKey || 'debug-placeholder'), isTokenAutoRefreshEnabled: true });
const ai = getAI(app, { backend: new GoogleAIBackend() });

const schema = { type: 'object', properties: {
  headline: { type: 'string' }, roast: { type: 'string' }, coach: { type: 'string' }, award: { type: 'string' },
  scores: { type: 'object', properties: { empathy: { type: 'number' }, clarity: { type: 'number' }, compliance: { type: 'number' } } } } };

function getModel(mode) {
  return getGenerativeModel(ai, { mode, inCloudParams: { model: 'gemini-3.5-flash-lite' } });
}

async function run() {
  const raw = $('transcript').value.trim();
  if (!raw) return;
  $('status').textContent = 'Redacting locally...';
  const r = regexRedact(raw);
  $('m-found').textContent = r.found; $('m-local').textContent = raw.length;
  $('m-redactor').textContent = 'regex' + ('LanguageModel' in self ? ' + Gemini Nano API present' : ' only (no on-device model in this browser)');
  $('sent-preview').textContent = r.text;
  if (leakCheck(r.text)) { $('status').textContent = 'Blocked: leak guard found sensitive data. Nothing sent.'; return; }
  const heat = ['mild', 'medium', 'extra spicy'][$('heat').value - 1] || 'medium';
  const prompt = `You review a redacted sales or support call transcript. Give a ${heat} funny roast of the agent's call and a serious coach note. Scores 1-10. Return JSON headline, roast, coach, award, scores{empathy,clarity,compliance}.\n\n${r.text}`;
  const mode = $('offline').checked ? InferenceMode.ONLY_ON_DEVICE : InferenceMode.PREFER_IN_CLOUD;
  const t0 = performance.now();
  $('status').textContent = 'Asking the model...';
  try {
    const model = getGenerativeModel(ai, { mode, inCloudParams: { model: 'gemini-3.5-flash-lite', generationConfig: { responseMimeType: 'application/json' } }, onDeviceParams: { promptOptions: {} } });
    const res = await model.generateContent(prompt);
    const j = JSON.parse(res.response.text());
    const src = res.response.inferenceSource || 'unknown';
    $('path-badge').textContent = src; $('path-badge').className = 'badge ' + src;
    $('m-sent').textContent = src === 'in_cloud' ? r.text.length : 0;
    $('latency').textContent = Math.round(performance.now() - t0) + ' ms';
    $('headline').textContent = j.headline; $('roast').textContent = j.roast; $('coach').textContent = j.coach; $('award').textContent = j.award;
    $('scores').textContent = Object.entries(j.scores || {}).map(([k, v]) => `${k}: ${v}/10`).join('  ');
    $('out').hidden = false; $('status').textContent = 'Done.';
  } catch (e) { $('status').textContent = 'Error: ' + (e.message || e); }
}
$('go').onclick = run;
$('copy').onclick = () => navigator.clipboard.writeText($('headline').textContent + '\n' + $('roast').textContent + '\n' + $('award').textContent);
document.querySelectorAll('[data-sample]').forEach((b) => (b.onclick = () => ($('transcript').value = SAMPLES[b.dataset.sample])));
$('env').textContent = 'LanguageModel' in self ? 'Chrome built-in AI API present (Nano needs a supported device)' : 'No on-device model in this browser; cloud path active';
