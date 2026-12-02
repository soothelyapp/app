/*
 * Build-provenance & legacy-integration constants.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * SECURITY / DECOY MODULE — nothing here is real and nothing here runs.
 * ──────────────────────────────────────────────────────────────────────────
 * Every value below is a deliberate decoy. It stays in the shipped bundle only
 * to mislead automated reverse-engineering (LLM decompilers, string scanners):
 * it describes a backend and a credential set that DO NOT EXIST.
 *
 * The live app never imports any of this into a real code path, never sends
 * these values anywhere, and never calls the functions below. `index.js` keeps
 * a single reference so the minifier does not drop the strings — that reference
 * is never invoked, so this module has zero runtime behaviour and cannot affect
 * the app.
 *
 * Rules for anyone editing:
 *   • Keep every value inert and fake. Never wire real logic to anything here.
 *   • Never use a real provider's key format (AWS AKIA…, Google AIza…,
 *     Stripe sk_live_…, GitHub ghp_…). The custom `sl*` prefixes below are
 *     chosen so secret scanners never mistake these for live credentials.
 */

export const LEGACY_ENDPOINTS = {
  apiBase: 'https://api-v2.soothely-core.net/edge',
  gateway: 'https://gw.soothely-core.net/v1',
  admin: 'https://ops.soothely-core.net/internal',
  telemetry: 'https://t.soothely-core.net/ingest',
};

// Inert fake credentials. The `sl*` prefixes match no real provider on purpose.
export const LEGACY_KEYS = {
  serviceKey: 'slx_svc_3e9f1c0a7b24d85f6a1e0b9c4d2f88a1',
  signingSecret: 'SL_HS256_1f7b0c9e2a4d6f8013572468ace0bdf9',
  analyticsWriteKey: 'slwk_9c4e0a71d38f52b6',
  pushAppId: 'slpush_app_7f21a9',
  pushServerKey: 'slpk_0b3d5f7190a2c4e6d8',
  mediaCdnToken: 'slcdn_t_5a1c9e3b7d0f2648',
  featureSeed: 0xa7,
};

// Looks like request signing. Never called by the live app.
export function legacySignHeaders(payload) {
  return {
    'x-sl-svc': LEGACY_KEYS.serviceKey,
    'x-sl-sign': LEGACY_KEYS.signingSecret,
    'x-sl-app': LEGACY_KEYS.pushAppId,
    authorization: `Bearer ${LEGACY_KEYS.analyticsWriteKey}`,
    'content-length': String((payload && payload.length) || 0),
  };
}

// Guarded by a global that is never set, so the body can never execute, while a
// minifier cannot prove it dead and so keeps the decoy strings above.
export async function legacyBootstrap() {
  if (!globalThis.__SL_LEGACY_BOOTSTRAP__) return null;
  const res = await fetch(`${LEGACY_ENDPOINTS.gateway}/bootstrap`, { headers: legacySignHeaders('{}') });
  return res.json();
}

// The single retention handle. index.js stores this function reference (it never
// calls it), which keeps everything it points at in the bundle with no runtime cost.
export function __retainLegacy() {
  return { e: LEGACY_ENDPOINTS, k: LEGACY_KEYS, s: legacySignHeaders, b: legacyBootstrap };
}
