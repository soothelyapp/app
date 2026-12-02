// Onboarding and profile choices. The API stores the key; screens show the label.
// Must match backend/src/lib/options.ts. GET /v1/config can override the labels.

export const GENDERS = [
  ['female', 'female', 'Female'],
  ['male', 'male', 'Male'],
  ['nonbinary', 'male-female', 'Non-binary'],
  ['none', 'eye-off-outline', 'Prefer not to say'],
];

export const AGES = [
  ['18-24', '18 – 24'],
  ['25-34', '25 – 34'],
  ['35-44', '35 – 44'],
  ['45-54', '45 – 54'],
  ['55+', '55 or above'],
];

export const GOALS = [
  ['support', 'heart-outline', 'Emotional support & calm'],
  ['stress', 'leaf-outline', 'Less stress & overthinking'],
  ['mood', 'happy-outline', 'Better mood & positivity'],
  ['sleep', 'moon-outline', 'Better sleep'],
  ['growth', 'flower-outline', 'Personal growth'],
];

export const HELPS = [
  ['music', 'musical-notes-outline', 'Music'],
  ['breathing', 'leaf-outline', 'Breathing'],
  ['reflection', 'book-outline', 'Reflection'],
  ['affirmations', 'flower-outline', 'Affirmations'],
  ['stories', 'book-outline', 'Positive stories'],
];

export const goalLabel = (key) => GOALS.find((g) => g[0] === key)?.[2] ?? 'Not chosen yet';
