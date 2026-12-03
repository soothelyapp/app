# Soothely design (v1.1, "the water inside")

Dial: ENERGY 2 / RHYTHM 2 / MOTION 2

Reading this as: a calm mental-health phone app for adults in India, in a flat "sky over sea"
language. Full brief: `docs/UI-V1.1-BRIEF.md`; artwork: `brand/app-v1.1`.

## Decisions and why

- **Every screen is a sky over a sea.** The sea shows the feeling (rough to flat), so the main motif
  carries meaning instead of decorating.
- **Colour: night, moon, apricot.** Night is calm and readable after dark; moon is the text; apricot
  is the one warm accent (Sooth's shell, the main action). Lighthouse red (#C8423A) is only for help.
- **Feeling seas** (anxious, sad, lonely, angry, overwhelmed) keep their own colours in both themes,
  because the colour is the feeling. Where a sea is too light for small text, a deeper `band` shade is used.
- **Light and dark.** The theme switch changes every scene: night becomes day, dusk becomes glow;
  mist becomes night, dawn becomes dusk. The splash stays night.
- **Type: Funnel Display for headlines and anything Sooth says, lowercase; Funnel Sans for body,
  buttons and labels.** Display gives the soft, rounded voice; Sans keeps small text readable.
- **Icons: one hand-drawn set** (`Icon` in `components/v11.js`: 24 grid, 1.8 round stroke), so the
  icons sound like the app, not a stock library.
- **Flat, one shadow.** Only the floating bottom bar has a shadow, because it is the only thing that
  sits above the page.
- **Motion:** waves roll, Sooth swims, screens cross-fade. Motion says "calm water"; it is turned
  off when the phone asks for reduced motion.
- **Contrast:** all text meets WCAG AA (4.5:1, or 3:1 for large text) on the part of the scene it
  sits on. Check new colours against the lightest part of the sky or sea under them.
