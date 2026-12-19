// Feature switches. Set one to true to bring that feature back; nothing else needs to change.
export const FEATURES = {
  // Static mode: the app never calls the server. Sign-in, consent, export and deletion run
  // against sample data kept on the phone (src/mockApi.js), so every screen can be tried
  // before the backend is connected. Wiring = set this to false and set EXPO_PUBLIC_API_URL.
  // In static mode every email code is 123456.
  staticMode: true,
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
};
