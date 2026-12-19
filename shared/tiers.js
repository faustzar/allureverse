/**
 * THE ALLUREVERSE — Shared Intensity Tiers & Prompt Helpers
 * Designed to stay 100% compatible with faustzar/allure (Velvet & Gold).
 */

export const SPICE_TIERS = {
  allure: {
    id: 'allure',
    name: 'Allure',
    subtitle: 'The Spark',
    description: 'Atmosphere, eye contact, subtle touch, and magnetic curiosity.',
    spice: 1,
    accent: '#C87D55',
  },
  erotic: {
    id: 'erotic',
    name: 'Erotic',
    subtitle: 'The Slow Burn',
    description: 'Sensory play, anticipation, breath, and literary intimacy.',
    spice: 2,
    accent: '#8E2438',
  },
  naughty: {
    id: 'naughty',
    name: 'Naughty',
    subtitle: 'The Surrender',
    description: 'Boldness, playful power dynamics, and unhurried indulgence.',
    spice: 3,
    accent: '#6B3563',
  },
};

export const PENALTY_FALLBACKS = [
  'Discard 1 card of your choice from your hand.',
  'Let {target} peek at 2 random cards in your hand.',
  'Take a slow sip and hold uninterrupted eye contact with {target} for 15 seconds.',
  'Give {target} a 20-second neck or shoulder massage.',
  'Skip your next Draw phase — your desire costs you a turn of patience.',
];

/**
 * Replaces {target} and {player} placeholders in sensual prompts.
 */
export function formatPrompt(text, { player = 'You', target = 'your partner' } = {}) {
  if (!text) return '';
  return text
    .replace(/\{target\}/g, target)
    .replace(/\{player\}/g, player);
}

/**
 * Returns a random consent-friendly fallback penalty if a player declines a real-world prompt.
 */
export function getRandomPenalty(context = {}) {
  const raw = PENALTY_FALLBACKS[Math.floor(Math.random() * PENALTY_FALLBACKS.length)];
  return formatPrompt(raw, context);
}
