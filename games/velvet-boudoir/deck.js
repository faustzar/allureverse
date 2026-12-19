/**
 * VELVET BOUDOIR — Curated Hybrid Sensual Deck
 * Combines cutthroat tableau-building card strategy with real-world sensual Truths & Dares.
 * Compatible with Allureverse Spice Tiers (allure: 1, erotic: 2, naughty: 3).
 */

export const CARD_TYPES = {
  spark: { id: 'spark', label: 'Spark Muse', short: 'Spark', isMuse: true, icon: 'horn' },
  muse: { id: 'muse', label: 'Allure Muse', short: 'Muse', isMuse: true, icon: 'horn' },
  enchanted: { id: 'enchanted', label: 'Enchanted Muse', short: 'Enchanted', isMuse: true, icon: 'crown' },
  joker: { id: 'joker', label: 'Joker Muse', short: 'Joker', isMuse: true, icon: 'mask' },
  desire: { id: 'desire', label: 'Desire', short: 'Desire', isMuse: false, icon: 'flame' },
  indulgence: { id: 'indulgence', label: 'Indulgence', short: 'Buff', isMuse: false, icon: 'ribbon' },
  temptation: { id: 'temptation', label: 'Temptation', short: 'Curse', isMuse: false, icon: 'mask' },
  denied: { id: 'denied', label: 'Denied!', short: 'Instant', isMuse: false, icon: 'veto' },
};

export const SPARK_MUSES = [
  {
    id: 'spark-candlelight',
    name: 'Candlelight Spark',
    type: 'spark',
    tier: 'allure',
    flavor: 'Every unforgettable night begins with a single warm glance.',
    effectText: 'Starting Muse in your Boudoir.',
  },
  {
    id: 'spark-champagne',
    name: 'Champagne Whisper',
    type: 'spark',
    tier: 'allure',
    flavor: 'Effervescent, unhurried, and just a little intoxicating.',
    effectText: 'Starting Muse in your Boudoir.',
  },
  {
    id: 'spark-velvet',
    name: 'Velvet Silhouette',
    type: 'spark',
    tier: 'allure',
    flavor: 'Soft against the skin, impossible to ignore.',
    effectText: 'Starting Muse in your Boudoir.',
  },
  {
    id: 'spark-crimson',
    name: 'Crimson Pulse',
    type: 'spark',
    tier: 'allure',
    flavor: 'A quiet heartbeat quickening across the room.',
    effectText: 'Starting Muse in your Boudoir.',
  },
  {
    id: 'spark-satin',
    name: 'Satin Mirage',
    type: 'spark',
    tier: 'allure',
    flavor: 'Close enough to touch, elusive enough to crave.',
    effectText: 'Starting Muse in your Boudoir.',
  },
  {
    id: 'spark-midnight',
    name: 'Midnight Ember',
    type: 'spark',
    tier: 'allure',
    flavor: 'The glow that lingers long after the lights dim.',
    effectText: 'Starting Muse in your Boudoir.',
  },
];

export const DECK_CATALOG = [
  // ==========================================
  // ALLURE MUSES (Basic Point Builders)
  // ==========================================
  {
    id: 'muse-silk-gaze',
    name: 'The Silk Gaze',
    type: 'muse',
    tier: 'allure',
    copies: 3,
    flavor: 'Unbroken eye contact says everything words are too shy to admit.',
    effectText: 'Counts as 1 Muse in your Boudoir.',
    effect: { kind: 'enter_boudoir' },
  },
  {
    id: 'muse-gilded-rose',
    name: 'Gilded Rose',
    type: 'muse',
    tier: 'allure',
    copies: 3,
    flavor: 'Delicate petals, sharp thorns, and a scent that stays on your collar.',
    effectText: 'Counts as 1 Muse in your Boudoir.',
    effect: { kind: 'enter_boudoir' },
  },
  {
    id: 'muse-amber-night',
    name: 'Amber Afterglow',
    type: 'muse',
    tier: 'allure',
    copies: 3,
    flavor: 'Warm light, slow breathing, and nowhere else to be.',
    effectText: 'Counts as 1 Muse in your Boudoir.',
    effect: { kind: 'enter_boudoir' },
  },
  {
    id: 'muse-noir-lace',
    name: 'Noir Lace',
    type: 'muse',
    tier: 'erotic',
    copies: 2,
    flavor: 'What is half-hidden is always twice as captivating.',
    effectText: 'Counts as 1 Muse in your Boudoir.',
    effect: { kind: 'enter_boudoir' },
  },

  // ==========================================
  // ENCHANTED MUSES (Strategic + Real-World Prompt)
  // ==========================================
  {
    id: 'ench-confessor',
    name: 'The Velvet Confessor',
    type: 'enchanted',
    tier: 'allure',
    copies: 2,
    flavor: 'Secrets whispered in the dark weigh less—and linger longer.',
    effectText: 'When played: Draw 1 card. Trigger an Allure Truth for {target}.',
    effect: { kind: 'draw', amount: 1 },
    prompt: {
      kind: 'truth',
      text: '{target}: What is the first thing you noticed about {player} tonight that drew you in?',
    },
  },
  {
    id: 'ench-siren',
    name: 'Siren of Slow Breath',
    type: 'enchanted',
    tier: 'allure',
    copies: 2,
    flavor: 'A whisper against the pulse point can undo the sharpest strategy.',
    effectText: 'When played: Draw 1 card. Complete a 15s Allure Dare with {target}.',
    effect: { kind: 'draw', amount: 1 },
    prompt: {
      kind: 'dare',
      duration: 15,
      text: 'Lean in close to {target} and whisper a genuine compliment near their ear without touching them.',
    },
  },
  {
    id: 'ench-thief-hearts',
    name: 'Thief of Hearts',
    type: 'enchanted',
    tier: 'erotic',
    copies: 2,
    flavor: 'Some things are far sweeter when stolen right from under their nose.',
    effectText: 'When played: Steal 1 random card from {target}\'s hand & trigger an Erotic Dare.',
    effect: { kind: 'steal_hand', amount: 1, needsTargetPlayer: true },
    prompt: {
      kind: 'dare',
      duration: 20,
      text: 'Trace your fingertips slowly along {target}\'s collarbone or wrist for 20 seconds while holding eye contact.',
    },
  },
  {
    id: 'ench-midnight-muse',
    name: 'Midnight Temptress',
    type: 'enchanted',
    tier: 'erotic',
    copies: 2,
    flavor: 'She does not ask for your attention; she claims it.',
    effectText: 'When played: Force {target} to discard 1 card & answer an Erotic Truth.',
    effect: { kind: 'force_discard', amount: 1, needsTargetPlayer: true },
    prompt: {
      kind: 'truth',
      text: '{target}: Describe a slow-burn fantasy or setting you would love to experience with {player}.',
    },
  },
  {
    id: 'ench-sovereign',
    name: 'The Velvet Sovereign',
    type: 'enchanted',
    tier: 'naughty',
    copies: 2,
    flavor: 'Tonight, obedience is its own kind of luxury.',
    effectText: 'When played: Draw 2 cards & issue a Naughty Dare to {target}.',
    effect: { kind: 'draw', amount: 2 },
    prompt: {
      kind: 'dare',
      duration: 30,
      text: '{target}: Close your eyes for 30 seconds while {player} chooses where to place three slow, lingering kisses (neck, jaw, wrist, or lips).',
    },
  },
  {
    id: 'ench-forbidden',
    name: 'Forbidden Indulgence',
    type: 'enchanted',
    tier: 'naughty',
    copies: 2,
    flavor: 'Rules exist solely to make breaking them feel delicious.',
    effectText: 'When played: Banish 1 Muse from {target}\'s Boudoir & trigger a Naughty Truth.',
    effect: { kind: 'banish_muse', needsTargetMuse: true },
    prompt: {
      kind: 'truth',
      text: '{target}: What is one boundary-pushing thing you have been curious to try but haven\'t asked for yet?',
    },
  },

  // ==========================================
  // DESIRE CARDS (One-Shot Magic Actions)
  // ==========================================
  {
    id: 'desire-seduction',
    name: 'Art of Seduction',
    type: 'desire',
    tier: 'erotic',
    copies: 2,
    flavor: 'Why build from scratch when you can charm a Muse right out of their Boudoir?',
    effectText: 'Steal 1 Muse from {target}\'s Boudoir and move it to yours!',
    effect: { kind: 'steal_muse', needsTargetMuse: true },
    prompt: {
      kind: 'dare',
      duration: 15,
      text: 'Seal the theft: kiss {target}\'s hand, neck, or lips slowly for 5 seconds.',
    },
  },
  {
    id: 'desire-heartbreak',
    name: 'Velvet Heartbreak',
    type: 'desire',
    tier: 'allure',
    copies: 3,
    flavor: 'A sharp parting leaves the room breathless.',
    effectText: 'Banish 1 Muse from {target}\'s Boudoir to the Discard Pile.',
    effect: { kind: 'banish_muse', needsTargetMuse: true },
  },
  {
    id: 'desire-double-pour',
    name: 'Double Pour',
    type: 'desire',
    tier: 'allure',
    copies: 3,
    flavor: 'One glass is polite; two is an invitation.',
    effectText: 'Draw 2 cards immediately.',
    effect: { kind: 'draw', amount: 2 },
  },
  {
    id: 'desire-truth-serum',
    name: 'Elixir of Candor',
    type: 'desire',
    tier: 'allure',
    copies: 2,
    flavor: 'No masks, no hesitation—just the unfiltered truth.',
    effectText: 'Peek at {target}\'s hand (steal 1 random card) & ask an Allure Truth.',
    effect: { kind: 'steal_hand', amount: 1, needsTargetPlayer: true },
    prompt: {
      kind: 'truth',
      text: '{target}: What is your favorite subtle way {player} makes you feel desired?',
    },
  },
  {
    id: 'desire-undress-strategy',
    name: 'Strip the Strategy',
    type: 'desire',
    tier: 'naughty',
    copies: 2,
    flavor: 'Lay your cards—and your inhibitions—on the table.',
    effectText: '{target} must discard 2 cards & complete a Naughty Dare.',
    effect: { kind: 'force_discard', amount: 2, needsTargetPlayer: true },
    prompt: {
      kind: 'dare',
      duration: 20,
      text: '{target}: Remove one accessory or article of clothing of your choice, or let {player} unfasten/remove one for you.',
    },
  },
  {
    id: 'desire-cleanse',
    name: 'Silk Unbinding',
    type: 'desire',
    tier: 'allure',
    copies: 2,
    flavor: 'Slip out of every knot they tried to tie around you.',
    effectText: 'Remove 1 Temptation (Curse) from your Boudoir and draw 1 card.',
    effect: { kind: 'cleanse_temptation' },
  },

  // ==========================================
  // INDULGENCES (Ongoing Upgrades in Your Boudoir)
  // ==========================================
  {
    id: 'ind-velvet-shield',
    name: 'Velvet Sanctuary',
    type: 'indulgence',
    tier: 'allure',
    copies: 2,
    flavor: 'Behind closed doors, your favorites are untouchable.',
    effectText: 'Ongoing: Your Muses cannot be banished by Desire cards.',
    effect: { kind: 'buff_shield' },
  },
  {
    id: 'ind-slow-pour',
    name: 'Endless Vintage',
    type: 'indulgence',
    tier: 'erotic',
    copies: 2,
    flavor: 'The night is young, and your cup never runs dry.',
    effectText: 'Ongoing: Draw 1 extra card at the start of every turn.',
    effect: { kind: 'buff_extra_draw' },
  },

  // ==========================================
  // TEMPTATIONS (Ongoing Downgrades on Opponent)
  // ==========================================
  {
    id: 'temp-bound-hands',
    name: 'Silk Restraint',
    type: 'temptation',
    tier: 'erotic',
    copies: 2,
    flavor: 'A little restraint only sharpens the anticipation.',
    effectText: 'Play on {target}: Their hand limit is reduced to 4 cards.',
    effect: { kind: 'curse_hand_limit', limit: 4, needsTargetPlayer: true },
  },
  {
    id: 'temp-blindfold',
    name: 'Velvet Blindfold',
    type: 'temptation',
    tier: 'naughty',
    copies: 2,
    flavor: 'When you surrender control, every touch feels twice as vivid.',
    effectText: 'Play on {target}: They must complete a mini-dare at the start of their turn or discard 1 card.',
    effect: { kind: 'curse_blindfold', needsTargetPlayer: true },
  },

  // ==========================================
  // DENIED! & VELVET VETO (Instant Interrupts)
  // ==========================================
  {
    id: 'inst-denied',
    name: 'Denied!',
    type: 'denied',
    tier: 'allure',
    copies: 6,
    flavor: 'Not so fast, darling. Anticipation is half the pleasure.',
    effectText: 'Instant: Play when any opponent plays a card to cancel it! (Can be Denied!)',
    effect: { kind: 'deny', unstoppable: false },
  },
  {
    id: 'inst-velvet-veto',
    name: 'Velvet Veto',
    type: 'denied',
    tier: 'erotic',
    copies: 2,
    flavor: 'Absolute authority, delivered with a knowing smile.',
    effectText: 'Instant: Cancel any card play. This card CANNOT be Denied!',
    effect: { kind: 'deny', unstoppable: true },
  },
  // ==========================================
  // JOKER MUSE (Wild Theft + Ransom Dilemma)
  // ==========================================
  {
    id: 'joker-masquerade',
    name: 'The Velvet Masquerade',
    type: 'joker',
    tier: 'allure',
    copies: 2,
    flavor: 'Behind the mask, everything is negotiable—for the right price.',
    effectText: 'Joker Muse: Enters your Boudoir & targets a rival\'s Muse. They must surrender it OR pay a sensual Ransom Penalty!',
    effect: { kind: 'joker_ransom', needsTargetMuse: true },
  },

  // ==========================================
  // EXPANSION: ALLURE MUSES
  // ==========================================
  {
    id: 'muse-crimson-velvet',
    name: 'Crimson Velvet',
    type: 'muse',
    tier: 'allure',
    copies: 2,
    flavor: 'Rich, unhurried, and meant to be savored after midnight.',
    effectText: 'Counts as 1 Muse in your Boudoir.',
    effect: { kind: 'enter_boudoir' },
  },
  {
    id: 'muse-gilded-key',
    name: 'The Gilded Key',
    type: 'muse',
    tier: 'erotic',
    copies: 2,
    flavor: 'Every locked door is simply an invitation waiting for the right touch.',
    effectText: 'Counts as 1 Muse in your Boudoir.',
    effect: { kind: 'enter_boudoir' },
  },

  // ==========================================
  // EXPANSION: ENCHANTED MUSES
  // ==========================================
  {
    id: 'ench-whispered-vow',
    name: 'The Whispered Vow',
    type: 'enchanted',
    tier: 'allure',
    copies: 2,
    flavor: 'A promise spoken softly against the skin is never forgotten.',
    effectText: 'When played: Draw 1 card & trigger an Allure Truth for {target}.',
    effect: { kind: 'draw', amount: 1 },
    prompt: {
      kind: 'truth',
      text: '{target}: What is one small gesture from {player} that instantly melts your focus?',
    },
  },
  {
    id: 'ench-silk-smoke',
    name: 'Silk & Smoke',
    type: 'enchanted',
    tier: 'allure',
    copies: 2,
    flavor: 'Lingering in the air, impossible to grasp yet everywhere at once.',
    effectText: 'When played: Revive 1 Muse from the Discard Pile (or draw 1) & trigger an Allure Dare.',
    effect: { kind: 'revive_muse' },
    prompt: {
      kind: 'dare',
      duration: 15,
      text: 'Hold {target}\'s hand, kiss the inside of their wrist slowly, and keep eye contact for 15 seconds.',
    },
  },
  {
    id: 'ench-sovereign-breath',
    name: 'Sovereign of Breath',
    type: 'enchanted',
    tier: 'erotic',
    copies: 2,
    flavor: 'You don\'t have to touch someone to make their pulse race.',
    effectText: 'When played: Steal 1 random card from {target}\'s hand & trigger an Erotic Dare.',
    effect: { kind: 'steal_hand', amount: 1, needsTargetPlayer: true },
    prompt: {
      kind: 'dare',
      duration: 20,
      text: 'Hover your lips a hair\'s breadth from {target}\'s neck or jawline for 20 seconds—warm breath only, no kissing.',
    },
  },
  {
    id: 'ench-midnight-voyeur',
    name: 'The Midnight Voyeur',
    type: 'enchanted',
    tier: 'erotic',
    copies: 2,
    flavor: 'Watching is its own exquisite form of surrender.',
    effectText: 'When played: Draw 2 cards & ask {target} an Erotic Truth.',
    effect: { kind: 'draw', amount: 2 },
    prompt: {
      kind: 'truth',
      text: '{target}: What is your favorite part of {player}\'s body to admire when they aren\'t looking?',
    },
  },
  {
    id: 'ench-velvet-alibi',
    name: 'Velvet Alibi',
    type: 'enchanted',
    tier: 'erotic',
    copies: 2,
    flavor: 'What happens behind closed curtains stays strictly between us.',
    effectText: 'When played: Remove 1 Temptation from your Boudoir & trigger an Erotic Dare.',
    effect: { kind: 'cleanse_temptation' },
    prompt: {
      kind: 'dare',
      duration: 20,
      text: 'Let {target} guide your hands to wherever they want to be touched for 20 seconds.',
    },
  },
  {
    id: 'ench-crimson-alchemist',
    name: 'Crimson Alchemist',
    type: 'enchanted',
    tier: 'naughty',
    copies: 2,
    flavor: 'Turning slow anticipation into pure, unmistakable heat.',
    effectText: 'When played: Force {target} to discard 1 card & trigger a Naughty Dare.',
    effect: { kind: 'force_discard', amount: 1, needsTargetPlayer: true },
    prompt: {
      kind: 'dare',
      duration: 30,
      text: '{player}: Kiss {target} slowly for 30 seconds, starting soft and building intensity—hands must stay on their waist or face.',
    },
  },
  {
    id: 'ench-velvet-sinner',
    name: 'The Velvet Sinner',
    type: 'enchanted',
    tier: 'naughty',
    copies: 2,
    flavor: 'Good intentions rarely survive the second glass.',
    effectText: 'When played: Banish 1 Muse from {target} & trigger a Naughty Truth.',
    effect: { kind: 'banish_muse', needsTargetMuse: true },
    prompt: {
      kind: 'truth',
      text: '{target}: Confess the boldest thought you\'ve had about {player} so far tonight.',
    },
  },

  // ==========================================
  // EXPANSION: DESIRE CARDS (Tactical Swings)
  // ==========================================
  {
    id: 'desire-encore',
    name: 'Midnight Encore',
    type: 'desire',
    tier: 'allure',
    copies: 2,
    flavor: 'Some departures are far too delicious to be permanent.',
    effectText: 'Revive the most recent Muse from the Discard Pile into your Boudoir (or draw 2 if none).',
    effect: { kind: 'revive_muse' },
  },
  {
    id: 'desire-exchange-secrets',
    name: 'Exchange of Secrets',
    type: 'desire',
    tier: 'erotic',
    copies: 2,
    flavor: 'Show me yours, and I\'ll let you hold mine.',
    effectText: 'Swap your entire hand with {target}\'s hand!',
    effect: { kind: 'swap_hands', needsTargetPlayer: true },
    prompt: {
      kind: 'truth',
      text: 'Both {player} and {target}: Share one secret turn-on in a single whispered sentence.',
    },
  },
  {
    id: 'desire-masquerade-toast',
    name: 'Masquerade Toast',
    type: 'desire',
    tier: 'allure',
    copies: 2,
    flavor: 'Raise a glass to the night—and to whatever comes next.',
    effectText: 'Every player at the table draws 1 card & shares an Allure Toast.',
    effect: { kind: 'everyone_draw', amount: 1 },
    prompt: {
      kind: 'dare',
      text: 'Everyone takes a slow sip while holding eye contact with the person to their left.',
    },
  },
  {
    id: 'desire-silk-pilfer',
    name: 'Silk Pilfer',
    type: 'desire',
    tier: 'erotic',
    copies: 2,
    flavor: 'What looks good in their Boudoir will look even better in yours.',
    effectText: 'Steal 1 Indulgence (Buff) from {target}\'s Boudoir (or draw 1 if they have none).',
    effect: { kind: 'steal_indulgence', needsTargetPlayer: true },
  },

  // ==========================================
  // EXPANSION: INDULGENCES & TEMPTATIONS
  // ==========================================
  {
    id: 'ind-velvet-hand',
    name: 'Velvet Hand',
    type: 'indulgence',
    tier: 'allure',
    copies: 2,
    flavor: 'A generous grip holds more secrets.',
    effectText: 'Ongoing: Your hand limit is increased to 9 cards.',
    effect: { kind: 'buff_hand_limit', limit: 9 },
  },
  {
    id: 'ind-gilded-mirror',
    name: 'Gilded Mirror',
    type: 'indulgence',
    tier: 'erotic',
    copies: 2,
    flavor: 'Every glance they cast your way only makes you stronger.',
    effectText: 'Ongoing: Whenever an opponent targets you with a Desire or Temptation, draw 1 card.',
    effect: { kind: 'buff_mirror' },
  },
  {
    id: 'temp-gilded-collar',
    name: 'Gilded Collar',
    type: 'temptation',
    tier: 'naughty',
    copies: 2,
    flavor: 'Worn lightly, felt deeply.',
    effectText: 'Play on {target}: Their hand limit is reduced to 4 cards & they must obey a 15s Naughty Dare.',
    effect: { kind: 'curse_hand_limit', limit: 4, needsTargetPlayer: true },
    prompt: {
      kind: 'dare',
      duration: 15,
      text: '{target}: Tilt your chin up and let {player} trace a slow kiss along your throat.',
    },
  },
  {
    id: 'inst-denied-exp',
    name: 'Denied!',
    type: 'denied',
    tier: 'allure',
    copies: 2,
    flavor: 'Patience, darling. You haven\'t earned that yet.',
    effectText: 'Instant: Play when any opponent plays a card to cancel it! (Can be Denied!)',
    effect: { kind: 'deny', unstoppable: false },
  },
];

export const RANSOM_PENALTIES = {
  allure: [
    'Hold uninterrupted eye contact with {player} for 20 seconds while they trace their fingers along your wrist or cheek.',
    'Whisper one secret desire or compliment into {player}\'s ear slowly enough to make them blush.',
    'Give {player} an unhurried 25-second neck and shoulder massage.',
  ],
  erotic: [
    'Let {player} place three slow, lingering kisses anywhere above your collarbone while your eyes stay closed.',
    'Sit close to {player} and let them trace your jawline and neck with their breath and fingertips for 20 seconds.',
    'Answer one unfiltered, bold question of {player}\'s choice—no dodging, no half-truths.',
  ],
  naughty: [
    'Remove one article of clothing or accessory of your choice—or let {player} remove it for you slowly.',
    'Surrender complete control for 30 seconds: eyes closed, hands still, while {player} claims a slow kiss of their choice.',
    'Fulfill a bold 20-second dare chosen on the spot by {player} (within your boundaries).',
  ],
};

export const GRAND_FINALE_REWARDS = {
  allure: 'The Winner claims a 5-minute unhurried massage or slow dance of their choice from the table.',
  erotic: 'The Winner holds complete sensory control for the next 10 minutes—music, lighting, and pace are theirs to command.',
  naughty: 'The Winner claims one custom "Velvet Sovereign" fantasy or dare to be fulfilled tonight—no Denied! cards allowed.',
};

/**
 * Builds a shuffled deck filtered by maxSpice (1=Allure, 2=Erotic, 3=Naughty).
 */
export function buildDeck(maxSpice = 2) {
  const tierRank = { allure: 1, erotic: 2, naughty: 3 };
  const cards = [];
  let uidCounter = 1;

  for (const template of DECK_CATALOG) {
    if (tierRank[template.tier] <= maxSpice) {
      const count = template.copies || 1;
      for (let i = 0; i < count; i++) {
        cards.push({
          ...template,
          uid: `${template.id}-${uidCounter++}`,
        });
      }
    }
  }
  return shuffle(cards);
}

export function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
