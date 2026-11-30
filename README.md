# CallRoast

Roast your sales or support call. Keep the private parts on your device.

Built for the Firebase #BuildHybridAI hackathon with Firebase AI Logic hybrid inference (web SDK, `firebase/ai`).

## How it works
1. Paste a call transcript (or use a sample).
2. A local redactor (regex pass; names, phones, emails, cards, IDs, amounts) replaces private items with tokens. The on-device Gemini Nano path (`InferenceMode.ONLY_ON_DEVICE`, via the "Pretend cloud is down" toggle) runs fully offline when Chrome's built-in model is available.
3. A leak guard blocks the cloud call if anything sensitive still looks present.
4. Only the redacted text goes to Gemini through Firebase AI Logic (`InferenceMode.PREFER_IN_CLOUD`). You get a funny roast plus a serious coaching note and scores.
5. The UI shows what stayed local, exactly what the cloud saw, which path answered (`response.inferenceSource`) and latency.

## Run
```
npm install
# put your Firebase web config in src/firebase-config.json
# optional for App Check debug: VITE_APPCHECK_DEBUG_TOKEN=<token> in .env.local
npm run dev
npm test
```
Requires Firebase AI Logic enabled with the Gemini Developer API on your project.

## Verified vs not
- Verified: redactor unit tests, live cloud call through Firebase AI Logic with App Check debug token (inferenceSource `in_cloud`).
- Not verified here: on-device Gemini Nano inference (needs a supported Chrome and device).

License: MIT
