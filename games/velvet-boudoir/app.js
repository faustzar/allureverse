/**
 * VELVET BOUDOIR — Mobile Pass-and-Play Controller
 */

import { SPICE_TIERS } from '../../shared/tiers.js';
import { CARD_TYPES } from './deck.js';
import {
  createGame,
  countMuses,
  getHandLimit,
  hasShield,
  revealTurn,
  performDrawPhase,
  skipActionAndDraw,
  beginPlayCard,
  playDeniedCard,
  resolvePendingPlay,
  resolvePrompt,
  resolveRansom,
  discardFromHand,
} from './engine.js';

let state = null;
let viewingPlayerIndex = 0;
let selectedSpice = 2; // Default: Erotic (Slow Burn)
let playerCount = 2;
let inspectedCard = null;
let selectedTargetPlayer = null;
let selectedTargetMuse = null;
let timerInterval = null;

// DOM Elements
const screens = {
  setup: document.getElementById('screen-setup'),
  privacy: document.getElementById('screen-privacy'),
  game: document.getElementById('screen-game'),
  victory: document.getElementById('screen-victory'),
};

const elPlayerInputs = document.getElementById('player-inputs');
const elTierSelector = document.getElementById('tier-selector');
const elPrivacyName = document.getElementById('privacy-player-name');
const elOpponentsBar = document.getElementById('opponents-bar');
const elDeckCount = document.getElementById('deck-count');
const elGoalCount = document.getElementById('goal-count');
const elTurnPlayer = document.getElementById('turn-player-label');
const elTurnHint = document.getElementById('turn-phase-hint');
const btnActionPrimary = document.getElementById('btn-action-primary');
const elBoudoirTitle = document.getElementById('boudoir-title');
const elBoudoirBadge = document.getElementById('boudoir-muse-badge');
const elBoudoirCards = document.getElementById('boudoir-cards');
const elLatestLog = document.getElementById('latest-log');
const elHandCount = document.getElementById('hand-count-label');
const elHandCards = document.getElementById('hand-cards');

// Modals
const modalInspect = document.getElementById('modal-inspect');
const elInspectPreview = document.getElementById('inspect-card-preview');
const elInspectTargetArea = document.getElementById('inspect-target-area');
const btnInspectPlay = document.getElementById('btn-inspect-play');

const modalDeny = document.getElementById('modal-deny');
const elDenyHeadline = document.getElementById('deny-headline');
const elDenyStatus = document.getElementById('deny-status');
const elDenyOptions = document.getElementById('deny-options');

const modalPrompt = document.getElementById('modal-prompt');
const elPromptKind = document.getElementById('prompt-kind-badge');
const elPromptCardName = document.getElementById('prompt-card-name');
const elPromptText = document.getElementById('prompt-text');
const elPromptTimerWrap = document.getElementById('prompt-timer-wrap');
const elPromptTimerDisplay = document.getElementById('prompt-timer-display');
const elPromptPenaltyBox = document.getElementById('prompt-penalty-box');
const elPromptPenaltyText = document.getElementById('prompt-penalty-text');

function vibrate(ms = 18) {
  if (navigator.vibrate) navigator.vibrate(ms);
}

function showScreen(name) {
  Object.entries(screens).forEach(([k, el]) => {
    el.classList.toggle('active', k === name);
  });
}

// ==========================================
// SETUP LOBBY
// ==========================================
function renderSetup() {
  elPlayerInputs.innerHTML = '';
  for (let i = 0; i < playerCount; i++) {
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'player-input';
    input.placeholder = i === 0 ? 'Player 1 (e.g., Alex)' : `Player ${i + 1}`;
    input.value = input.dataset.saved || '';
    elPlayerInputs.appendChild(input);
  }

  elTierSelector.innerHTML = '';
  Object.values(SPICE_TIERS).forEach((tier) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `tier-btn ${selectedSpice === tier.spice ? 'selected' : ''}`;
    btn.innerHTML = `<strong>${tier.name}</strong><span>${tier.subtitle}</span>`;
    btn.addEventListener('click', () => {
      selectedSpice = tier.spice;
      vibrate(12);
      renderSetup();
    });
    elTierSelector.appendChild(btn);
  });
}

document.getElementById('btn-add-player').addEventListener('click', () => {
  if (playerCount < 6) {
    playerCount++;
    renderSetup();
  }
});

document.getElementById('btn-remove-player').addEventListener('click', () => {
  if (playerCount > 2) {
    playerCount--;
    renderSetup();
  }
});

document.getElementById('btn-start-game').addEventListener('click', () => {
  const names = Array.from(elPlayerInputs.querySelectorAll('input')).map((i) => i.value);
  state = createGame({ playerNames: names, maxSpice: selectedSpice });
  viewingPlayerIndex = state.currentPlayerIndex;
  vibrate(25);
  render();
});

document.getElementById('btn-reveal-hand').addEventListener('click', () => {
  revealTurn(state);
  viewingPlayerIndex = state.currentPlayerIndex;
  vibrate(15);
  render();
});

document.getElementById('btn-play-again').addEventListener('click', () => {
  showScreen('setup');
});

btnActionPrimary.addEventListener('click', () => {
  if (!state) return;
  if (state.phase === 'draw') {
    performDrawPhase(state);
    vibrate(15);
    render();
  } else if (state.phase === 'action') {
    skipActionAndDraw(state);
    vibrate(15);
    render();
  }
});

// ==========================================
// MAIN RENDER LOOP
// ==========================================
function render() {
  if (!state) return;

  modalInspect.classList.add('hidden');
  modalDeny.classList.add('hidden');
  modalPrompt.classList.add('hidden');
  document.getElementById('modal-ransom')?.classList.add('hidden');
  clearInterval(timerInterval);

  if (state.phase === 'privacy') {
    elPrivacyName.textContent = state.players[state.currentPlayerIndex].name;
    showScreen('privacy');
    return;
  }

  if (state.phase === 'gameover') {
    const winner = state.players[state.winnerIndex];
    document.getElementById('victory-winner-name').textContent = winner.name;
    document.getElementById('victory-reward').textContent = state.finaleReward;
    showScreen('victory');
    return;
  }

  showScreen('game');
  const current = state.players[state.currentPlayerIndex];
  const viewing = state.players[viewingPlayerIndex];

  elDeckCount.textContent = state.deck.length;
  elGoalCount.textContent = state.targetMuses;
  elLatestLog.textContent = state.log[0] || '';

  // Opponents & Self switcher bar
  elOpponentsBar.innerHTML = '';
  state.players.forEach((p, idx) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = `opp-chip ${idx === viewingPlayerIndex ? 'viewing' : ''}`;
    const isMe = idx === state.currentPlayerIndex;
    chip.innerHTML = `${isMe ? 'You' : p.name} <strong>${countMuses(p)}/${state.targetMuses}</strong>`;
    chip.addEventListener('click', () => {
      viewingPlayerIndex = idx;
      render();
    });
    elOpponentsBar.appendChild(chip);
  });

  // Turn strip & Phase Stepper
  const elTurnStrip = document.getElementById('turn-strip');
  const elStepDraw = document.getElementById('step-draw');
  const elStepAction = document.getElementById('step-action');
  const elStepEnd = document.getElementById('step-end');

  elTurnPlayer.textContent = current.name;
  elTurnStrip.classList.remove('phase-draw', 'phase-action', 'phase-discard');
  btnActionPrimary.classList.remove('pulse');
  [elStepDraw, elStepAction, elStepEnd].forEach((s) => s.classList.remove('active', 'done'));

  if (state.phase === 'draw') {
    elTurnStrip.classList.add('phase-draw');
    elStepDraw.classList.add('active');
    elTurnHint.textContent = 'Draw from the velvet deck to begin your turn.';
    btnActionPrimary.textContent = 'Draw Card';
    btnActionPrimary.classList.remove('hidden');
    btnActionPrimary.classList.add('pulse');
  } else if (state.phase === 'action') {
    elTurnStrip.classList.add('phase-action');
    elStepDraw.classList.add('done');
    elStepAction.classList.add('active');
    elTurnHint.textContent = 'Tap any card in your hand to play, or draw 1 extra.';
    btnActionPrimary.textContent = 'Draw Instead';
    btnActionPrimary.classList.remove('hidden');
  } else if (state.phase === 'discard') {
    const limit = getHandLimit(current);
    elTurnStrip.classList.add('phase-discard');
    elStepDraw.classList.add('done');
    elStepAction.classList.add('done');
    elStepEnd.classList.add('active');
    elTurnHint.textContent = `Hand limit is ${limit} — tap a card below to discard.`;
    btnActionPrimary.classList.add('hidden');
  }

  // Boudoir view
  const isViewingSelf = viewingPlayerIndex === state.currentPlayerIndex;
  elBoudoirTitle.textContent = isViewingSelf ? 'Your Boudoir' : `${viewing.name}'s Boudoir`;
  elBoudoirBadge.textContent = `${countMuses(viewing)} / ${state.targetMuses} Muses`;
  elBoudoirCards.innerHTML = '';
  const elHoverCard = document.getElementById('boudoir-hover-card');
  if (elHoverCard) elHoverCard.classList.add('hidden');

  viewing.boudoir.forEach((card) => {
    const typeInfo = CARD_TYPES[card.type];
    const el = document.createElement('div');
    el.className = `mini-card card-velvet type-${card.type}`;
    el.innerHTML = `
      <div class="mini-card-top">
        <span class="mini-card-type">${typeInfo.short}</span>
        <svg class="mini-card-icon"><use href="#icon-${typeInfo.icon}"></use></svg>
      </div>
      <div class="mini-card-name">${card.name}</div>
    `;
    el.addEventListener('mouseenter', () => showBoudoirHover(card));
    el.addEventListener('mouseleave', () => hideBoudoirHover());
    el.addEventListener('click', () => {
      hideBoudoirHover();
      openInspector(card, false);
    });
    elBoudoirCards.appendChild(el);
  });

  // Hand fan
  const limit = getHandLimit(current);
  elHandCount.textContent = `${current.hand.length} / ${limit}`;
  elHandCards.innerHTML = '';
  current.hand.forEach((card) => {
    const typeInfo = CARD_TYPES[card.type];
    const el = document.createElement('div');
    el.className = `hand-card card-velvet type-${card.type}`;
    el.innerHTML = `
      <div>
        <div class="hand-card-top">
          <svg class="card-icon"><use href="#icon-${typeInfo.icon}"></use></svg>
          <span class="tier-pill tier-${card.tier}">${card.tier}</span>
        </div>
        <div class="mini-card-type">${typeInfo.label}</div>
        <div class="hand-card-title">${card.name}</div>
      </div>
      <div class="hand-card-desc">${card.effectText}</div>
    `;
    el.addEventListener('click', () => {
      if (state.phase === 'discard') {
        discardFromHand(state, state.currentPlayerIndex, card.uid);
        vibrate(15);
        render();
      } else {
        openInspector(card, state.phase === 'action');
      }
    });
    elHandCards.appendChild(el);
  });

  if (state.phase === 'deny_window') renderDenyModal();
  if (state.phase === 'prompt') renderPromptModal();
  if (state.phase === 'ransom') renderRansomModal();
}

function showBoudoirHover(card) {
  const elHoverCard = document.getElementById('boudoir-hover-card');
  if (!elHoverCard) return;
  const typeInfo = CARD_TYPES[card.type];
  elHoverCard.className = `boudoir-hover-card card-velvet type-${card.type}`;
  elHoverCard.innerHTML = `
    <div class="hand-card-top">
      <svg class="card-icon"><use href="#icon-${typeInfo.icon}"></use></svg>
      <span class="tier-pill tier-${card.tier}">${card.tier}</span>
    </div>
    <div class="brand-kicker" style="margin-top:8px;">${typeInfo.label}</div>
    <h3 class="modal-title">${card.name}</h3>
    <p class="inspect-flavor">"${card.flavor}"</p>
    <p class="inspect-effect">${card.effectText}</p>
  `;
}

function hideBoudoirHover() {
  const elHoverCard = document.getElementById('boudoir-hover-card');
  if (elHoverCard) elHoverCard.classList.add('hidden');
}

// ==========================================
// CARD INSPECTOR & TARGETING
// ==========================================
function openInspector(card, canPlay) {
  inspectedCard = card;
  selectedTargetPlayer = null;
  selectedTargetMuse = null;
  const typeInfo = CARD_TYPES[card.type];

  elInspectPreview.className = `inspect-card card-velvet type-${card.type}`;
  elInspectPreview.innerHTML = `
    <div class="hand-card-top">
      <svg class="card-icon"><use href="#icon-${typeInfo.icon}"></use></svg>
      <span class="tier-pill tier-${card.tier}">${card.tier}</span>
    </div>
    <div class="brand-kicker" style="margin-top:8px;">${typeInfo.label}</div>
    <h3 class="modal-title">${card.name}</h3>
    <p class="inspect-flavor">"${card.flavor}"</p>
    <p class="inspect-effect">${card.effectText}</p>
  `;

  const opponents = state.players
    .map((p, idx) => ({ p, idx }))
    .filter(({ idx }) => idx !== state.currentPlayerIndex);

  const needsTargetPlayer = card.effect?.needsTargetPlayer || card.effect?.needsTargetMuse;
  const isBanish = card.effect?.kind === 'banish_muse';

  btnInspectPlay.disabled = false;
  btnInspectPlay.style.opacity = '1';

  if (canPlay && card.type !== 'denied' && needsTargetPlayer) {
    elInspectTargetArea.classList.remove('hidden');
    // Pick first unshielded opponent if this is a banish card
    const firstValid = isBanish
      ? opponents.find(({ p }) => !hasShield(p))
      : opponents[0];
    selectedTargetPlayer = firstValid ? firstValid.idx : opponents[0].idx;
    renderTargetPicker(opponents, Boolean(card.effect?.needsTargetMuse), isBanish, card.type === 'desire');
  } else {
    elInspectTargetArea.classList.add('hidden');
  }

  if (canPlay && card.type !== 'denied') {
    btnInspectPlay.classList.remove('hidden');
  } else {
    btnInspectPlay.classList.add('hidden');
  }

  modalInspect.classList.remove('hidden');
}

function renderTargetPicker(opponents, pickMuse, isBanish = false, isDesire = false) {
  elInspectTargetArea.innerHTML = `<div class="section-label">Choose Target</div>`;
  const list = document.createElement('div');
  list.className = 'target-list';

  opponents.forEach(({ p, idx }) => {
    const shielded = isBanish && hasShield(p);
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = `target-chip ${selectedTargetPlayer === idx ? 'selected' : ''}`;
    chip.textContent = shielded ? `${p.name} (Velvet Sanctuary)` : p.name;
    if (shielded) {
      chip.style.opacity = '0.5';
      chip.disabled = true;
    } else {
      chip.addEventListener('click', () => {
        selectedTargetPlayer = idx;
        selectedTargetMuse = null;
        renderTargetPicker(opponents, pickMuse, isBanish, isDesire);
      });
    }
    list.appendChild(chip);
  });
  elInspectTargetArea.appendChild(list);

  // Check if selected target is shielded against banish
  const targetIsShielded = isBanish && selectedTargetPlayer !== null && hasShield(state.players[selectedTargetPlayer]);
  if (targetIsShielded) {
    const warn = document.createElement('div');
    warn.className = 'muted-text';
    warn.style.color = '#f29bb0';
    warn.style.marginTop = '8px';
    warn.textContent = isDesire
      ? 'Protected by Velvet Sanctuary — cannot play a Banish Desire on this player.'
      : 'Protected by Velvet Sanctuary — Muse will enter your Boudoir, but banishment is blocked.';
    elInspectTargetArea.appendChild(warn);

    if (isDesire) {
      btnInspectPlay.disabled = true;
      btnInspectPlay.style.opacity = '0.4';
      return;
    }
  } else {
    btnInspectPlay.disabled = false;
    btnInspectPlay.style.opacity = '1';
  }

  if (pickMuse && selectedTargetPlayer !== null && !targetIsShielded) {
    const targetP = state.players[selectedTargetPlayer];
    const muses = targetP.boudoir.filter((c) => CARD_TYPES[c.type]?.isMuse);
    if (muses.length > 0) {
      if (!selectedTargetMuse) selectedTargetMuse = muses[0].uid;
      const mLabel = document.createElement('div');
      mLabel.className = 'section-label';
      mLabel.style.marginTop = '12px';
      mLabel.textContent = `Choose ${targetP.name}'s Muse`;
      elInspectTargetArea.appendChild(mLabel);

      const mList = document.createElement('div');
      mList.className = 'target-list';
      muses.forEach((m) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = `target-chip ${selectedTargetMuse === m.uid ? 'selected' : ''}`;
        chip.textContent = m.name;
        chip.addEventListener('click', () => {
          selectedTargetMuse = m.uid;
          renderTargetPicker(opponents, pickMuse, isBanish, isDesire);
        });
        mList.appendChild(chip);
      });
      elInspectTargetArea.appendChild(mList);
    }
  }
}

document.getElementById('btn-inspect-close').addEventListener('click', () => {
  modalInspect.classList.add('hidden');
});

btnInspectPlay.addEventListener('click', () => {
  if (!inspectedCard) return;
  beginPlayCard(
    state,
    state.currentPlayerIndex,
    inspectedCard.uid,
    selectedTargetPlayer,
    selectedTargetMuse
  );
  vibrate(25);
  render();
});

// ==========================================
// DENIED! INTERRUPT MODAL (SECRET-SAFE)
// ==========================================
let denyPickingPlayer = false;
let denyFeedback = '';

function renderDenyModal() {
  const pending = state.pendingPlay;
  const actor = state.players[pending.playerIndex];
  const stackLen = pending.deniedStack.length;

  elDenyHeadline.textContent = `${actor.name} plays ${pending.card.name}`;
  elDenyStatus.textContent =
    stackLen === 0
      ? 'Pause a moment. Does anyone at the table wish to interrupt?'
      : stackLen % 2 === 1
        ? `Currently DENIED (${stackLen}x). Anyone may chain another Denied! to override.`
        : `Override active (${stackLen}x). Anyone may chain Denied! to cancel again.`;

  elDenyOptions.innerHTML = '';

  if (denyFeedback) {
    const note = document.createElement('div');
    note.className = 'muted-text';
    note.style.textAlign = 'center';
    note.style.marginBottom = '6px';
    note.textContent = denyFeedback;
    elDenyOptions.appendChild(note);
  }

  if (!denyPickingPlayer) {
    const btnSomeone = document.createElement('button');
    btnSomeone.type = 'button';
    btnSomeone.className = 'btn btn-ghost btn-lg';
    btnSomeone.style.borderColor = 'rgba(218, 86, 86, 0.7)';
    btnSomeone.style.color = '#f5a3a3';
    btnSomeone.textContent = 'Someone Denies!';
    btnSomeone.addEventListener('click', () => {
      denyPickingPlayer = true;
      denyFeedback = '';
      vibrate(15);
      renderDenyModal();
    });
    elDenyOptions.appendChild(btnSomeone);
  } else {
    const prompt = document.createElement('div');
    prompt.className = 'section-label';
    prompt.style.marginBottom = '4px';
    prompt.textContent = 'Who is playing Denied!?';
    elDenyOptions.appendChild(prompt);

    state.players.forEach((p, idx) => {
      // On initial play (stackLen === 0), only opponents can deny; on chains, anyone can!
      if (stackLen === 0 && idx === pending.playerIndex) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-ghost';
      btn.textContent = p.name;
      btn.addEventListener('click', () => {
        const denyCard = p.hand.find((c) => c.type === 'denied');
        if (!denyCard) {
          denyFeedback = `${p.name} does not hold a Denied! card.`;
          denyPickingPlayer = false;
          vibrate(12);
          renderDenyModal();
          return;
        }
        denyPickingPlayer = false;
        denyFeedback = '';
        playDeniedCard(state, idx, denyCard.uid);
        vibrate([20, 30, 20]);
        render();
      });
      elDenyOptions.appendChild(btn);
    });
  }

  modalDeny.classList.remove('hidden');
}

document.getElementById('btn-deny-resolve').addEventListener('click', () => {
  denyPickingPlayer = false;
  denyFeedback = '';
  resolvePendingPlay(state);
  vibrate(15);
  render();
});

// ==========================================
// SENSUAL PROMPT & TIMER MODAL
// ==========================================
function renderPromptModal() {
  const p = state.pendingPrompt;
  elPromptKind.textContent = p.kind === 'truth' ? 'INTIMATE TRUTH' : 'SENSUAL DARE';
  elPromptCardName.textContent = p.cardName;
  elPromptText.textContent = p.text;
  elPromptPenaltyBox.classList.add('hidden');
  elPromptPenaltyText.textContent = p.penaltyText;

  if (p.duration) {
    elPromptTimerWrap.classList.remove('hidden');
    elPromptTimerDisplay.textContent = `00:${String(p.duration).padStart(2, '0')}`;
  } else {
    elPromptTimerWrap.classList.add('hidden');
  }

  modalPrompt.classList.remove('hidden');
}

document.getElementById('btn-start-timer').addEventListener('click', () => {
  if (!state?.pendingPrompt?.duration) return;
  clearInterval(timerInterval);
  let remaining = state.pendingPrompt.duration;
  elPromptTimerDisplay.textContent = `00:${String(remaining).padStart(2, '0')}`;
  timerInterval = setInterval(() => {
    remaining--;
    elPromptTimerDisplay.textContent = `00:${String(Math.max(0, remaining)).padStart(2, '0')}`;
    if (remaining <= 0) {
      clearInterval(timerInterval);
      vibrate([40, 40, 80]);
    }
  }, 1000);
});

document.getElementById('btn-prompt-decline').addEventListener('click', () => {
  if (elPromptPenaltyBox.classList.contains('hidden')) {
    elPromptPenaltyBox.classList.remove('hidden');
    return;
  }
  resolvePrompt(state, false);
  render();
});

document.getElementById('btn-prompt-complete').addEventListener('click', () => {
  resolvePrompt(state, true);
  vibrate(20);
  render();
});

// How to Play Modal
const modalHowto = document.getElementById('modal-howto');
document.getElementById('btn-open-howto')?.addEventListener('click', () => {
  modalHowto.classList.remove('hidden');
  vibrate(12);
});
document.getElementById('btn-ingame-howto')?.addEventListener('click', () => {
  modalHowto.classList.remove('hidden');
  vibrate(12);
});
document.getElementById('btn-close-howto')?.addEventListener('click', () => {
  modalHowto.classList.add('hidden');
});

// ==========================================
// JOKER MUSE RANSOM MODAL
// ==========================================
function renderRansomModal() {
  const r = state.pendingRansom;
  if (!r) return;
  document.getElementById('ransom-headline').textContent = `${r.targetName}, Choose Your Fate`;
  document.getElementById('ransom-subtext').textContent =
    `${r.thiefName} played ${r.cardName} and demands ${r.targetMuseName} from your Boudoir.`;
  document.getElementById('ransom-penalty-text').textContent = r.penaltyText;
  document.getElementById('modal-ransom').classList.remove('hidden');
}

document.getElementById('btn-ransom-pay')?.addEventListener('click', () => {
  resolveRansom(state, 'penalty');
  vibrate(25);
  render();
});

document.getElementById('btn-ransom-surrender')?.addEventListener('click', () => {
  resolveRansom(state, 'surrender');
  vibrate([20, 30, 20]);
  render();
});

// Boot
renderSetup();
