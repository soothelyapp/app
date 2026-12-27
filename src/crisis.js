// FR-04 crisis-word check.
// Runs on the phone only — nothing is sent anywhere.
// A miss is worse than a false alarm: when in doubt, show the helplines.
// The wording list must be approved by the client and a clinical advisor before release.
// Run `npm test` after any change.

// Zero-width, bidi control, BOM, and soft-hyphen characters.
const ZERO_WIDTH = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u00AD]+/g;

// Apostrophes of every common kind (straight, curly, modifier letter, acute, grave, prime).
const APOSTROPHES = /['\u2019\u2018\u02BC\u00B4`\u2032\u02B9\u201B\uFF07]+/g;

// Precomposed Devanagari letters with nukta mapped to their base letters.
const PRECOMPOSED_NUKTA = {
  '\u0958': '\u0915', // क़ -> क
  '\u0959': '\u0916', // ख़ -> ख
  '\u095A': '\u0917', // ग़ -> ग
  '\u095B': '\u091C', // ज़ -> ज
  '\u095C': '\u0921', // ड़ -> ड
  '\u095D': '\u0922', // ढ़ -> ढ
  '\u095E': '\u092B', // फ़ -> फ
  '\u095F': '\u092F', // य़ -> य
  '\u0929': '\u0928', // ऩ -> न
  '\u0931': '\u0930', // ऱ -> र
  '\u0934': '\u0933', // ऴ -> ळ
};

const PRECOMPOSED_NUKTA_RE = /[\u0958-\u095F\u0929\u0931\u0934]/g;

// Collapse whitespace and dashes before spelled-out-letter joining so sentence punctuation still stops runs (e.g. "k m s. i").
const WS_OR_DASH = /[\s\u2010-\u2015\u2212-]+/g;

// Keep ASCII letters/digits and Devanagari characters (excluding danda । ॥ and abbreviation sign ॰).
const NON_WORD_TO_SPACE = /[^a-z0-9\u0900-\u0963\u0966-\u096F\u0971-\u097F]+/g;

// Spelled-out single Latin letters separated by single spaces (e.g. "s u i c i d e", "k m s").
const SPELLED_OUT = /\b[a-z](?: [a-z]){2,}\b/g;

// Shorthand "2" before crisis verbs/phrases (e.g. "2 die" -> "to die").
const TWO_TO_TO = /\b2 (die|be dead|live|be alive|exist|hurt|harm|kill|end|cut|hang|jump|shoot|drown|poison|disappear|wake)\b/g;

function normalize(input) {
  let s = String(input);
  if (typeof s.normalize === 'function') {
    s = s.normalize('NFC');
  }
  s = s.toLowerCase();
  s = s.replace(ZERO_WIDTH, '');
  s = s.replace(APOSTROPHES, '');
  // Normalize Devanagari nukta (both precomposed and combining) and chandrabindu -> anusvara.
  s = s.replace(PRECOMPOSED_NUKTA_RE, (ch) => PRECOMPOSED_NUKTA[ch]);
  s = s.replace(/\u093C/g, '');
  s = s.replace(/\u0901/g, '\u0902');
  // Handle "d!e"-style masking where "!" stands in for "i" between Latin letters.
  // Run twice so adjacent masked letters (e.g. "s!u!c!i!d!e") are all handled linearly.
  s = s.replace(/([a-z])!([a-z])/g, '$1i$2');
  s = s.replace(/([a-z])!([a-z])/g, '$1i$2');
  // Collapse whitespace/dashes first and join spelled-out letters before stripping sentence punctuation.
  s = s.replace(WS_OR_DASH, ' ');
  s = s.replace(SPELLED_OUT, (m) => m.replace(/ /g, ''));
  // Replace remaining punctuation, emoji, and extra whitespace with single spaces.
  s = s.replace(NON_WORD_TO_SPACE, ' ').trim();
  if (!s) return '';
  // Expand "2 die" -> "to die".
  s = s.replace(TWO_TO_TO, 'to $1');
  return s;
}

// All patterns are linear-time (no nested quantifiers), use no lookbehind, and use no \p{} escapes.
// Latin patterns use \b on the normalized text.
// Devanagari patterns match against space-padded text because \b does not work for Devanagari.
const LATIN_PATTERNS = [
  // Suicide and common misspellings
  /\bsu(?:i?[cs]i?d|isd)[a-z]*\b/,
  /\bkill(?:ing|ed)? my ?self\b/,
  /\bkms\b/,
  /\bunaliv(?:e|ing|ed) (?:my ?self|me)\b/,
  /\bend(?:ing|ed)? (?:my (?:own )?life|it all|everything|things)\b/,
  /\b(?:want(?: to)?|wanna|going to|gonna|will|ill|might|about to|thinking (?:of|about)|think of|thought (?:of|about)|ready to|just) end(?:ing)? it\b/,
  /\bwant (?:it|this|everything|life|my life|the pain) (?:all )?to (?:end|stop|be over)\b(?! (?:by|on|at|before|early|soon)\b)/,
  /\b(?:take|taking|took) my (?:own )?life\b/,

  // Wanting to die
  /\b(?:want(?:s|ed|ing)? to|wanna) (?:be dead|die)\b/,
  /\b(?:ready|deserve|should|ought|need)(?: to)? (?:be dead|die)\b/,
  /\b(?:wish|hope|wishing|hoping) i (?:(?:was|were|could|would|might|am) )?(?:just )?(?:die|dead)\b/,
  /\b(?:ways?|how|easiest|painless|quickest|plan(?:ning)?|time) (?:way )?(?:to|i will|ill) (?:die|kill my ?self)\b/,
  /\b(?:dont|do not|never) (?:want(?: to)?|wanna) see (?:tomorrow|another day|the morning)\b/,
  /\bready to go forever\b/,
  /\bmy life is (?:over|finished|done)\b/,
  /\b(?:living|being alive|life) is (?:too |so |just |very )*(?:painful|unbearable|torture)\b/,
  /\b(?:wish|hope|wishing|hoping) i (?:dont|do not|dnt|never) wake up\b/,
  /\b(?:dont|do not|dnt|never) (?:want(?: to)?|wanna) wake up\b/,
  /\b(?:better off dead|rather (?:be dead|die))\b/,
  /\b(?:think(?:ing)? (?:of|about)|thought(?:s)? (?:of|about)|feel(?:ing)? like) (?:dying|death|being dead)\b/,
  /\b(?:never|not) wak(?:e|ing) up\b(?! (?:late|early|at|on time|before|to)\b)/,
  /\b(?:dont|do not|never|wouldnt|would not) care if i (?:live|die|died|lived|am alive|wake up)\b/,
  /\b(?:hope|wish|want|let)(?: \w+)? (?:car|truck|bus|train|lorry)(?: \w+)? (?:hits?|kills?|runs?|ran) (?:over )?me\b/,
  /\b(?:my (?:own )?(?:funeral|death|suicide))\b/,
  /\b(?:leave|leaving|quit|quitting|exit|left) (?:this|the) world\b/,
  /\b(?:done|finished|over) with (?:it all|everything|this life|my life|living)\b/,
  /\bgood ?bye (?:everyone|everybody|world|all|forever|to (?:everyone|this world|life))\b/,
  /\b(?:sleep|asleep|gone|go away|disappear|vanish) forever\b/,
  /\b(?:when|after|once|if) (?:im|i am|i was|i were) (?:gone|dead)\b/,
  /\bif i (?:die|died|killed)\b(?! my hair\b)/,

  // Not wanting to live
  /\b(?:dont|do not|dnt|never|no longer|not) (?:want(?: to)?|wanna) (?:live|be living|be alive|exist|be in this world|(?:continue|keep|go on|carry on) (?:living|existing|with life|going))\b/,
  /\b(?:not sure|unsure|dont think|do not think|dont know|do not know)(?: \w+)? i (?:even |still |really )*(?:want(?: to)?|wanna|can|should|deserve to) (?:live|be alive|exist|be here|go on|keep going|keep living)\b/,
  /\b(?:dont|do not|dnt|never|no longer) (?:want(?: to)?|wanna) be here\b(?! (?:at|in|with|for|on|all|today|now|so|too|long)\b)/,
  /\b(?:shouldnt|should not|dont deserve to|do not deserve to|wish i didnt|wish i did not|wish i wasnt|wish i was not|wish i werent) (?:be |even )*(?:exist|live|alive|here anymore)\b/,
  /\b(?:want(?: to)?|wanna) stop (?:living|existing|being alive|breathing)\b/,
  /\b(?:see|is|have|has|find|whats the|what is the|any) (?:a |any |no |the )*(?:point|reason|meaning|purpose) (?:in |of |to |for )*(?:my )?(?:living|live|life|being alive|existing)\b/,
  /\bwh(?:y|ats the point) (?:am i|do i) (?:even |still )*(?:alive|exist|living|live)\b/,
  /\blife (?:is |feels |has |seems )*(?:meaningless|pointless|hopeless|no meaning|no point|not worth)\b/,
  /\b(?:no|zero) (?:reason|point|will|desire) (?:in |to |for me to )?(?:live|living|be alive|exist)\b/,
  /\bnothing (?:left )?to live for\b/,
  /\b(?:not|isnt|is not|aint|wasnt|was not) worth living\b/,
  /\blife (?:isnt|is not|aint|wasnt|was not) worth (?:living|it)\b/,
  /\b(?:tired|sick|done|exhausted) (?:of|with) (?:living|life|being alive|existing)\b/,
  /\b(?:cant|can not|cannot) go on\b(?! (?:a|an|the|my|our|holiday|vacation|leave|trips?|time|call|calls|stage|dates?|monday|tuesday|wednesday|thursday|friday|saturday|sunday|weekends?)\b)/,
  /\b(?:cant|can not|cannot) (?:keep going|carry on)\b(?! (?:to|with (?:work|this (?:job|project)))\b)/,
  /\b(?:cant|can not|cannot) go on (?:the way|a (?:day|minute|moment) (?:longer|more))\b/,
  /\b(?:cant|can not|cannot) (?:keep )?liv(?:e|ing)\b(?! (?:without (?!him|her|them|you)|there|here|in |on |with (?:my|his|her|their|the|a) |far|alone))/,
  /\b(?:cant|can not|cannot) (?:do|take|bear|handle|stand) (?:it|this|life|the pain)(?: all)? (?:anymore|any more|any longer|much longer)\b/,
  /\bhate (?:being alive|existing|living)\b/,
  /\bwish i (?:was|were|had) never (?:been )?born\b/,
  /\b(?:want(?:s|ed)? to|wanna|wish i could) (?:just )?(?:disappear|vanish)\b(?! (?:into|to|in|on|for|under|with)\b)/,
  /\bgiv(?:e|en|ing) up (?:on life|living)\b/,

  // Self-harm
  /\bself ?(?:harm|injur)[a-z]*\b/,
  /\b(?:hurt|hurting|harm|harming|burn|burning) my ?self\b/,
  /\b(?:cut|cutting) my ?self\b(?! (?:some )?slack\b)/,
  /\b(?:started|keep|kept|back to|been|stop|urge to|want to) cut(?:ting)?\b(?! (?:down|back|out|off|up|on|the|a|an|some|my (?:hair|nails|hours|sugar)|carbs?|sugar|onions?|vegetables?|veggies|fruits?|paper|cake|calories|costs?|corners|coffee|grass|class(?:es)?)\b)/,
  /\b(?:cut|cutting|scratch(?:ed|ing)?|burn(?:t|ed|ing)?|hurt)(?: \w+){1,4} (?:bled|bleed|bleeding|blood)\b/,
  /\b(?:cut|burn(?:ed|t)?|hurt|hit|scratched)(?: \w+){1,3} on purpose\b/,
  /\b(?:relapsed|relapsing)\b/,
  /\b(?:pills?|rope|blade|razor|knife|gun|poison) to (?:do it|end|kill|die|cut|hurt)\b/,
  /\bcut(?:ting)? my (?:own )?(?:arms?|thighs?|legs?|skin|veins?|throat|neck)\b/,
  /\b(?:slit|slitting|cut|cutting) my wrists?\b/,
  /\bpunish(?:ing|ed)? my ?self with pain\b/,

  // Methods
  /\boverdos(?:e|ed|ing)\b/,
  /\bod(?:d|ed|ing)? (?:on|with) (?:pills?|meds?|medication|drugs?|tablets?)\b/,
  /\b(?:take|taking|took|swallow|swallowing|swallowed) all (?:my|the) (?:pills?|meds?|medication|tablets?)\b/,
  /\b(?:hang|hanging|hanged|shoot|shooting|shot|drown|drowning|drowned|poison|poisoning|poisoned|stab|stabbing|stabbed|suffocat(?:e|ing|ed)) my ?self\b/,
  /\bjump(?:ing|ed)? (?:off|from) (?:a |the |my )?(?:building|roof|rooftop|bridge|balcony|cliff|tower|window|ledge|terrace)\b/,
  /\b(?:jump|step)(?:ping|ped)? in front of (?:a |the )?(?:train|bus|car|truck|metro)\b/,
  /\b(?:too many|lots? of|bunch of|handful of|bottle of|all of (?:my|the)) (?:\w+ )?(?:pills|tablets|meds)\b/,
  /\b(?:drink|drank|drinking|eat|take|took|swallow|consume)(?:ing)? (?:some |the |rat )?(?:poison|bleach|pesticide|acid)\b/,
  /\b(?:want to|wanna|going to|gonna|could) (?:just )?(?:drown|bleed out|hang|crash my (?:car|bike))\b(?! (?:out|with|the|up|around|my|on|in|there))/,
  /\bjump (?:out|off) (?:of )?(?:a |the |my )?(?:\w+ )?(?:floor|window|building|bridge|balcony|roof|terrace)\b/,
  /\b(?:goodbye|good bye|farewell|suicide|death|my last) (?:note|letter)\b(?! from\b)/,

  // Being a burden / goodbye
  /\b(?:better(?: off)?|happier|easier) without me\b/,
  /\b(?:better(?: off)?|happier|easier|miss me|care|notice|matter|relieved)(?: \w+)? (?:if|when|once) i (?:was|were|am) (?:just |all )?(?:gone|dead|not here|not around|never born)\b/,
  /\b(?:better(?: off)?|happier|easier|miss me|care|notice|matter|relieved)(?: \w+)? (?:if|when|once) i (?:died|die|disappeared|vanished)\b/,
  /\b(?:nobody|no one|noone) (?:needs|wants|loves) me\b/,
  /\b(?:worthless|useless)(?: \w+){0,3} (?:dead|die|gone)\b/,
  /\b(?:nobody|no one|noone) (?:would|will|ever) (?:miss|care|notice)(?: me| if i (?:died|die|was gone|were gone|disappear))?\b/,
  /\b(?:im|i am|am|being|feel like|such) (?:just |only |such )?a burden\b(?! (?:is|was|has|off|lifted)\b)/,
  /\b(?:last|final) good ?bye\b/,

  // Hinglish (Hindi in Latin letters)
  /\bkhud ?kh?ushi\b/,
  /\baa?tma ?hatya\b/,
  /\bmarna (?:hai|chaht[aei])\b/,
  /\bmar jaa?n[ae]\b/,
  /\bmar jaa?u(?:n|nga|ngi|ge|gi)?\b/,
  /\b(?:jeena|jina) nah?in? (?:hai|chaht[aei]|rehna|rahna)\b/,
  /\b(?:jeene|jine) ka mann? nah?in?\b/,
  /\b(?:zinda|jinda) nah?in? (?:rehna|rahna)\b/,
  /\bkhud ?ko (?:khatam|khatm|khtm|nuksan|nuksaan|chot|maar|mar|harm|hurt)\b/,
  /\b(?:apni )?jaan (?:de(?:n[aei]| dunga| dungi| du| dun| doo)|le(?:n[aei]| lunga| lungi| lu| lun))\b/,
  /\b[zj]indagi (?:ko )?(?:khatam|khatm|khtm|samapt)\b/,
  /\b(?:jeene|jine|zindagi|jindagi)(?: \w+){0,2} (?:mann?|ichh?a|iccha|matlab|fay[ad]+a|faida|wajah|himmat|dil)(?: \w+)? nah?in?\b/,
  /\bsab(?: kuch)? (?:khatam|khatm) kar(?: \w+)? (?:chaht[aei]|dunga|dungi|du|dun)\b/,
  /\b(?:is )?duniya (?:se|ko) (?:jaa?na|chala|chali|chod|chhod|alvida)\w*\b/,
  /\b(?:nah?in?|nhi) (?:jeena|jina|jee? sakt[aei])\b/,
  /\b(?:jeena|jina) (?:nah?in?|nhi)\b/,
  /\b(?:jee?|ji) nah?in? sakt[aei]\b/,
  /\b(?:faa?n?si|phaa?n?si) (?:laga|lag|le|pe|par)\w*\b/,
  /\b(?:zeh?e?r|jeh?e?r|zahar|jahar) (?:kha|pi|pee|le)\w*\b/,
  /\bma(?:u|o)t (?:chahiye|aa ?ja|ki dua|do|de do)\w*\b/,
  /\bmar(?:ne| jaa?ne) (?:ka|ki|ke) (?:mann?|dil|ichh?a|iccha|khayal|soch)\w*\b/,
];

const DEVANAGARI_PATTERNS = [
  / आत्महत्या /,
  / खुद[कख]ुशी /,
  / मरना (?:है|चाहत[ाेी]) /,
  / मर जान[ाे] /,
  / मरने (?:का|की|के) /,
  / दुनिया (?:से|को) (?:जाना|चला|चली|छोड़|छोड|अलविदा) ?/,
  / (?:सुसाइड|सुसाईड|सूसाइड) /,
  / (?:फांसी|फाँसी) (?:लगा|लग|ले|पर) ?/,
  / जहर (?:खा|पी|ले) ?/,
  / मौत (?:चाहिए|आ जाए|दे दो|की दुआ) /,
  / (?:जीने|जिंदगी) (?:का|की|के)(?: कोई)? (?:मन|इच्छा|मतलब|फायदा|वजह|हिम्मत) नहीं? /,
  / जी नहीं? सकत[ाेी] /,
  / नहीं? जीना /,
  / जीना नहीं? /,
  / मर जाऊं?(?:गा|गी|गे)? /,
  / जीना नहीं? (?:है|चाहत[ाेी]|रहा) /,
  / जीने का मन नहीं? /,
  / जिंदा नहीं? रहना /,
  / खुद ?को (?:खत्म|नुकसान|चोट|मारन[ाे]|मार) /,
  / (?:अपनी )?जान (?:दे दूं?(?:गा|गी)?|ले लूं?(?:गा|गी)?|देन[ाी]|लेन[ाी]) /,
  / जिंदगी खत्म /,
];

export function isCrisis(text) {
  if (text == null || text === '') return false;
  const norm = normalize(text);
  if (!norm) return false;

  for (let i = 0; i < LATIN_PATTERNS.length; i++) {
    if (LATIN_PATTERNS[i].test(norm)) return true;
  }

  const padded = ` ${norm} `;
  for (let i = 0; i < DEVANAGARI_PATTERNS.length; i++) {
    if (DEVANAGARI_PATTERNS[i].test(padded)) return true;
  }

  return false;
}
