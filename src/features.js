// Feature switches. Set one to true to bring that feature back; nothing else needs to change.
export const FEATURES = {
  // Live mode switched on 20 Dec 2026 for testing against the Render backend.
  // Static mode uses src/mockApi.js; email codes are 123456 only in static mode.
  staticMode: false,
  // Talk to Soothe comfort chat: the Home card, its onboarding intro page and the Chat screen.
  // Out of scope: the PRD and BRD list Talk to Soothe as a non-goal for the ₹60k package
  // (turned off again on 28 Nov 2026). Turn on only if the client approves it as a change request.
  sooth: false,
  // Rooted / jailbroken phones: the app shows a full-screen notice instead of the app, with the
  // helpline still one tap away. Release builds on Android and iOS only (never in development
  // or on web). The check (expo-device) is a heuristic: it can be bypassed and can flag a few
  // unmodified phones, so turn it off here if real users report being blocked.
  blockRooted: true,
  // Admin push campaigns: not in the PRD (F1–F49). When off, the app never sends its push token.
  // Local reminders and nudges (F39) are not affected.
  pushCampaigns: false,
  // Soothely Plus: nothing is on sale at launch; the Plus screen shows sample prices,
  // so it stays hidden until payments are built.
  plus: false,
};
