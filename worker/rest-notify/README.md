# FORGE background rest alert

The existing in-app chime is unchanged. The optional Web Push feature schedules a system notification on a separate Cloudflare Worker. A user must explicitly enable notifications in Settings → Отдых. On iOS/iPadOS this requires a Home Screen web app (16.4+); on other browsers Push API support and permission are required. The sound is controlled by the device's notification settings and Focus mode. Network and push delivery are required; timing is best effort. No custom background audio or silent audio loops.

The only application data transmitted is a randomly generated timer capability, monotonically increasing revision, remaining time, and the browser's push endpoint. On cancellation/delivery the endpoint is removed; the revision is retained briefly to reject out-of-order requests. The existing AI worker, user profile, workouts, and analytics database are unchanged.

## Configure and deploy (only after approval)

- Use Workers Free with SQLite Durable Objects (timer plus global limiter). The separate Worker is named `forge-rest`; check account plan and quotas; do not enable paid features. The root GitHub Pages app is unchanged until the Worker is deployed and verified.
- Generate a P-256 ECDSA private JWK using Web Crypto, export it into the **VAPID_PRIVATE_JWK** Worker secret, not source or git. Keep it stable across redeployments. The public key is derived from it; this capability binds subscriptions to this Worker.
- Use `wrangler deploy` in this directory. The default expected public URL is `https://forge-rest.feadal.workers.dev`. Verify POST /key (with Origin https://feadal.github.io) and an approved synthetic schedule/cancel. Do not send a notification against a real device without its user subscribing.
- Publish the rebuilt PWA only after verifying the Worker. Enable notifications in FORGE Settings → Отдых → Включить уведомления. Tap Проверить · 10 с, wait for the scheduling confirmation, then lock the phone. This is the end-to-end test of the actual phone's sound and notification settings.
- No separate user data migration or PWA reinstallation is required.

## Delivery and diagnostics

- `POST /key` returns only the public key; `POST /timer` accepts the random timer token, revision, delay and allowed push endpoint (or `delay: null` to cancel). The browser sends the remaining delay, not workout history.
- Durable Object alarms sign a payload-free Web Push request, using a short TTL. The service worker supplies the fixed notification and prevents a second audible notification when FORGE is visible.
- Use `redirect: "manual"` so the Worker does not follow redirects to unvalidated destinations. `redirect: "error"` was unsupported on the deployed compatibility date and caused an outbound transport exception; the fix was verified by HTTP 201 and a successful iPhone test.
- Logs record only the HTTP status or a restricted transport-error type, never the push endpoint or timer token. A 2xx response means the push service accepted the request, not that the alert was displayed.

## Local checks

`npm test` verifies VAPID ES256 signatures, endpoint restrictions, timers, revisions, cancellation, expiration and non-following redirects. Run `node sw.test.mjs` to check the notification handler without emitting actual system notifications. Use `wrangler dev --local` with a disposable .dev.vars VAPID key to test API calls; don't use real addresses.
