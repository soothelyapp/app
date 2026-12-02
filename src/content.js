// All static copy for the demo lives here so it can be edited in one place.

export const FEELINGS = [
  {
    key: 'angry', label: 'Angry', tint: 'rose', icon: 'flame-outline', line: 'I feel irritated or frustrated.',
    title: 'Feeling Angry?', intro: 'When emotions feel intense, let’s help you cool down, release the tension and find calm again.',
    reset: 'Anger Reset',
    steps: [
      { title: 'Pause & Breathe', icon: 'leaf-outline', mins: 1, body: 'Let’s create a little space between the feeling and your actions. Take a few slow, deep breaths with me.' },
      { title: 'Release the Tension', icon: 'body-outline', mins: 2, body: 'Squeeze your fists and shoulders for five seconds, then let them drop. Notice the warmth as the tension leaves.' },
      { title: 'Name & Understand', icon: 'help-circle-outline', mins: 2, body: 'What happened? What bothered me? What do I really need? Naming it softens its grip.' },
      { title: 'Look at It Differently', icon: 'swap-horizontal-outline', mins: 2, body: 'Notice the thoughts fuelling the anger. Is there a kinder, more balanced way to see this?' },
      { title: 'Let Go & Calm Down', icon: 'sunny-outline', mins: 3, body: 'Relax your jaw, your hands, your breath. You are back in control, clearer and calmer.' },
    ],
    tiny: 'Drink a glass of water and take 3 slow, deep breaths.',
  },
  {
    key: 'anxious', label: 'Anxious', tint: 'mint', icon: 'pulse-outline', line: 'I feel worried or restless.',
    title: 'Feeling Anxious?', intro: 'When your mind feels restless, let’s slow your thoughts, calm your body and bring back a sense of ease.',
    reset: 'Anxiety Reset',
    steps: [
      { title: 'Get Grounded', icon: 'leaf-outline', mins: 2, body: 'Feel your feet on the floor. Notice five things you can see around you, slowly, one by one.' },
      { title: 'Breathe with Me', icon: 'cloudy-outline', mins: 2, body: 'In for four, out for six. A longer out-breath tells your body it is safe.' },
      { title: 'Release Tension', icon: 'body-outline', mins: 2, body: 'Scan from forehead to toes. Wherever you feel tight, breathe into it and let it soften.' },
      { title: 'Return to Now', icon: 'navigate-outline', mins: 2, body: 'Right now, in this moment, you are okay. The worry is a thought, not a fact.' },
      { title: 'Feel Safe & Settled', icon: 'shield-checkmark-outline', mins: 2, body: 'Rest here for a moment. You handled this feeling. You can handle the next one too.' },
    ],
    tiny: 'Place your hand on your heart and take 5 slow breaths.',
  },
  {
    key: 'sad', label: 'Sad', tint: 'sky', icon: 'rainy-outline', line: 'I feel low or heavy.',
    title: 'Feeling Sad?', intro: 'It’s okay to feel low sometimes. Let’s be gentle with your emotions and bring some comfort and a little light.',
    reset: 'Comfort Reset',
    steps: [
      { title: 'Breathe & Settle', icon: 'cloudy-outline', mins: 1, body: 'Come to a calm space. Let your breath be slow and soft, with nothing to fix just yet.' },
      { title: 'Acknowledge Your Feelings', icon: 'heart-outline', mins: 2, body: 'It’s okay to feel this. Sadness often means something mattered to you.' },
      { title: 'A Gentle Comfort', icon: 'image-outline', mins: 2, body: 'Picture a place where you feel safe and warm. Stay there for a few breaths.' },
      { title: 'A Little Joy', icon: 'musical-notes-outline', mins: 3, body: 'Recall a song, a smell or a memory that once made you smile. Let it in, even a little.' },
      { title: 'One Kind Step', icon: 'cafe-outline', mins: 2, body: 'Choose one small, gentle thing to do for yourself in the next hour.' },
    ],
    tiny: 'Do one small, kind thing for yourself, like a warm drink or a short walk.',
  },
  {
    key: 'lonely', label: 'Lonely', tint: 'lilac', icon: 'people-outline', line: 'I feel alone or disconnected.',
    title: 'Feeling Lonely?', intro: 'When you’re feeling alone, let’s reconnect with warmth, gratitude and supportive thoughts.',
    reset: 'Connection Reset',
    steps: [
      { title: 'Breathe & Pause', icon: 'cloudy-outline', mins: 1, body: 'Settle and soften. Feel the support of the ground beneath you.' },
      { title: 'A Memory of Warmth', icon: 'images-outline', mins: 2, body: 'Recall a moment you felt truly welcome. Who was there? What did it feel like?' },
      { title: 'Be Kind to Yourself', icon: 'heart-outline', mins: 2, body: 'Say quietly: “I am worthy of connection, just as I am.”' },
      { title: 'A Sense of Belonging', icon: 'people-outline', mins: 3, body: 'Many people feel exactly like this right now. Send them, and yourself, a wish for ease.' },
      { title: 'A Small Connection', icon: 'chatbubble-ellipses-outline', mins: 2, body: 'Think of one person you could message today, even just to say hello.' },
    ],
    tiny: 'Send a kind message, or spend a few minutes with something you love.',
  },
  {
    key: 'overwhelmed', label: 'Overwhelmed', tint: 'sun', icon: 'layers-outline', line: 'I feel there’s too much to handle.',
    title: 'Feeling Overwhelmed?', intro: 'When everything feels like too much, let’s slow down, clear your mind and bring back a sense of control.',
    reset: 'Clarity Reset',
    steps: [
      { title: 'Hydrate & Pause', icon: 'water-outline', mins: 1, body: 'Take a sip of water. Let your shoulders drop. Nothing needs to happen in this minute.' },
      { title: '5-4-3-2-1 Grounding', icon: 'eye-outline', mins: 2, body: 'Five things you see, four you can touch, three you hear, two you smell, one you taste.' },
      { title: 'Sort Your Thoughts', icon: 'list-outline', mins: 3, body: 'What can you control, what can you influence, and what can you let go of today?' },
      { title: 'One Next Step', icon: 'flag-outline', mins: 2, body: 'Pick just one small, manageable thing. Only that. The rest can wait.' },
      { title: 'Reassure & Close', icon: 'sunny-outline', mins: 2, body: 'You are doing your best, and that is enough. One step at a time.' },
    ],
    tiny: 'Pick one small task and do it gently, without pressure.',
  },
];

export const BREATHS = [
  { key: 'box', name: 'Box Breathing', desc: 'Calm and regain control', icon: 'square-outline', tint: 'lilac', steps: [['Inhale', 4, 'Breathe in slowly through your nose.'], ['Hold', 4, 'Hold gently.'], ['Exhale', 4, 'Breathe out through your mouth.'], ['Hold', 4, 'Rest before the next breath.']] },
  { key: 'calm', name: 'Calm Breath', desc: 'Slow down and relax', icon: 'leaf-outline', tint: 'mint', steps: [['Inhale', 4, 'Breathe in slowly through your nose.'], ['Exhale', 6, 'Let it out, long and slow.']] },
  { key: 'relax', name: 'Relaxing Breath', desc: 'Release tension and unwind', icon: 'flower-outline', tint: 'rose', steps: [['Inhale', 4, 'Breathe in quietly through your nose.'], ['Hold', 7, 'Hold, and soften your shoulders.'], ['Exhale', 8, 'Exhale fully, with a soft whoosh.']] },
  { key: 'sleep', name: 'Sleep Breath', desc: 'Soothe your mind for better rest', icon: 'moon-outline', tint: 'sky', steps: [['Inhale', 4, 'Breathe in, belly rising.'], ['Hold', 4, 'Hold, heavy and still.'], ['Exhale', 8, 'Breathe out and sink deeper.']] },
];

export const AFFIRMATIONS = [
  'I am allowed to take this day one moment at a time.',
  'I am capable of handling what today brings.',
  'I deserve the same kindness I give to others.',
  'My feelings are valid, and they will pass.',
  'I am growing, even on the days I can’t see it.',
];

export const REFLECTIONS = [
  'How did today feel, in one word?',
  'What felt heavy today that you can set down?',
  'What is one thing you’re grateful for today?',
  'What is one moment you’d like to remember?',
  'What would you like to tell yourself before sleep?',
];

export const THOUGHTS = [
  'It’s okay to take a pause. Rest is a part of progress.',
  'You don’t have to have it all figured out to move forward.',
  'Small steps still move you forward.',
  'Be as gentle with yourself as you would be with a friend.',
  'This feeling is a visitor. It does not get to stay forever.',
];

export const TINY_RESETS = [
  { icon: 'water-outline', tint: 'sky', title: 'Drink a glass of water', mins: 1 },
  { icon: 'walk-outline', tint: 'mint', title: 'Step outside for fresh air', mins: 3 },
  { icon: 'body-outline', tint: 'lilac', title: 'Roll your shoulders 10 times', mins: 1 },
  { icon: 'musical-notes-outline', tint: 'rose', title: 'Play one song you love', mins: 4 },
  { icon: 'sunny-outline', tint: 'sun', title: 'Find a spot of sunlight', mins: 2 },
  { icon: 'phone-portrait-outline', tint: 'sky', title: 'Put your phone face down', mins: 5 },
];

// FR-04 crisis words: anywhere a person types freely (Evening Unwind, chat), a match shows
// helplines straight away. Checked on the phone; nothing is sent anywhere. Wording list to be
// reviewed with the client's clinical advisor before launch.
export const CRISIS = /(suicid|kill myself|killing myself|end my life|end it all|self.?harm|hurt myself|cut myself|want to die|wanna die|don'?t want to live|no reason to live|better off dead|can'?t go on|khud ?ko khatam|mar ?jana|marna chahta|marna chahti)/i;
export const isCrisis = (text) => CRISIS.test(text || '');

export const HELPLINES = [
  { name: 'Tele-MANAS', note: 'Govt. of India · 24×7 · Free', number: '14416' },
  { name: 'Emergency Services', note: 'Police, ambulance, fire', number: '112' },
];

export const GROUNDING = [
  { n: 5, sense: 'things you can see', icon: 'eye-outline' },
  { n: 4, sense: 'things you can touch', icon: 'hand-left-outline' },
  { n: 3, sense: 'things you can hear', icon: 'ear-outline' },
  { n: 2, sense: 'things you can smell', icon: 'flower-outline' },
  { n: 1, sense: 'thing you can taste', icon: 'cafe-outline' },
];
