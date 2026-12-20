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

// Multi-Device Room Play State
let isRoomMode = false;
let ws = null;
let myPlayerIndex = 0;
let currentRoomCode = '';
let denyDeadlineMs = null;
let denyPassed = [];
let denyCountdownInterval = null;

// DOM Elements
const screens = {
  setup: document.getElementById('screen-setup'),
  lobby: document.getElementById('screen-lobby'),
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
  if (isRoomMode) {
    if (state.phase === 'draw') sendRoomAction({ kind: 'draw' });
    else if (state.phase === 'action') sendRoomAction({ kind: 'skip' });
    vibrate(15);
    return;
  }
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
  clearInterval(denyCountdownInterval);

  if (!isRoomMode && state.phase === 'privacy') {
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
  const meIndex = isRoomMode ? myPlayerIndex : state.currentPlayerIndex;
  const me = state.players[meIndex];
  const current = state.players[state.currentPlayerIndex];
  const isMyTurn = !isRoomMode || state.currentPlayerIndex === myPlayerIndex;
  const viewing = state.players[viewingPlayerIndex] || me;

  elDeckCount.textContent = state.deck.length;
  elGoalCount.textContent = state.targetMuses;
  elLatestLog.textContent = state.log[0] || '';

  // Opponents & Self switcher bar
  elOpponentsBar.innerHTML = '';
  state.players.forEach((p, idx) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = `opp-chip ${idx === viewingPlayerIndex ? 'viewing' : ''}`;
    const isMe = idx === meIndex;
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

  elTurnPlayer.textContent = isMyTurn && isRoomMode ? `${current.name} (You)` : current.name;
  elTurnStrip.classList.remove('phase-draw', 'phase-action', 'phase-discard');
  btnActionPrimary.classList.remove('pulse');
  [elStepDraw, elStepAction, elStepEnd].forEach((s) => s.classList.remove('active', 'done'));

  if (state.phase === 'draw') {
    elTurnStrip.classList.add('phase-draw');
    elStepDraw.classList.add('active');
    if (isMyTurn) {
      elTurnHint.textContent = 'Draw from the velvet deck to begin your turn.';
      btnActionPrimary.textContent = 'Draw Card';
      btnActionPrimary.classList.remove('hidden');
      btnActionPrimary.classList.add('pulse');
    } else {
      elTurnHint.textContent = `Waiting for ${current.name} to draw…`;
      btnActionPrimary.classList.add('hidden');
    }
  } else if (state.phase === 'action') {
    elTurnStrip.classList.add('phase-action');
    elStepDraw.classList.add('done');
    elStepAction.classList.add('active');
    if (isMyTurn) {
      elTurnHint.textContent = 'Tap any card in your hand to play, or draw 1 extra.';
      btnActionPrimary.textContent = 'Draw Instead';
      btnActionPrimary.classList.remove('hidden');
    } else {
      elTurnHint.textContent = `${current.name} is choosing a card to play…`;
      btnActionPrimary.classList.add('hidden');
    }
  } else if (state.phase === 'discard') {
    const limit = getHandLimit(current);
    elTurnStrip.classList.add('phase-discard');
    elStepDraw.classList.add('done');
    elStepAction.classList.add('done');
    elStepEnd.classList.add('active');
    elTurnHint.textContent = isMyTurn
      ? `Hand limit is ${limit} — tap a card below to discard.`
      : `${current.name} is discarding down to ${limit}…`;
    btnActionPrimary.classList.add('hidden');
  }

  // Boudoir view
  const isViewingSelf = viewingPlayerIndex === meIndex;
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

  // Hand fan (always shows local player's hand)
  const limit = getHandLimit(me);
  elHandCount.textContent = `${me.hand.length} / ${limit}`;
  elHandCards.innerHTML = '';
  me.hand.forEach((card) => {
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
      if (isMyTurn && state.phase === 'discard') {
        if (isRoomMode) {
          sendRoomAction({ kind: 'discard', cardUid: card.uid });
        } else {
          discardFromHand(state, meIndex, card.uid);
          render();
        }
        vibrate(15);
      } else {
        openInspector(card, isMyTurn && state.phase === 'action');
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
  if (isRoomMode) {
    sendRoomAction({
      kind: 'play',
      cardUid: inspectedCard.uid,
      targetPlayerIndex: selectedTargetPlayer,
      targetCardUid: selectedTargetMuse,
    });
    modalInspect.classList.add('hidden');
    vibrate(25);
    return;
  }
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
// DENIED! INTERRUPT MODAL (PASS & PLAY + LIVE ROOM)
// ==========================================
let denyPickingPlayer = false;
let denyFeedback = '';

function renderDenyModal() {
  const pending = state.pendingPlay;
  const actor = state.players[pending.playerIndex];
  const stackLen = pending.deniedStack.length;
  const btnResolve = document.getElementById('btn-deny-resolve');

  elDenyHeadline.textContent = `${actor.name} plays ${pending.card.name}`;
  elDenyOptions.innerHTML = '';

  if (isRoomMode) {
    const me = state.players[myPlayerIndex];
    const isEligible = stackLen > 0 || myPlayerIndex !== pending.playerIndex;
    const hasDeny = me.hand.some((c) => c.type === 'denied');
    const alreadyPassed = denyPassed.includes(myPlayerIndex);

    const updateCountdown = () => {
      const secs = Math.max(0, Math.ceil(((denyDeadlineMs || Date.now()) - Date.now()) / 1000));
      elDenyStatus.textContent =
        stackLen === 0
          ? `Interrupt window closes in ${secs}s…`
          : stackLen % 2 === 1
            ? `Currently DENIED (${stackLen}x) — ${secs}s to override!`
            : `Override active (${stackLen}x) — ${secs}s to cancel!`;
    };
    updateCountdown();
    denyCountdownInterval = setInterval(updateCountdown, 250);

    if (isEligible && !alreadyPassed) {
      if (hasDeny) {
        const btnDeny = document.createElement('button');
        btnDeny.type = 'button';
        btnDeny.className = 'btn btn-ghost btn-lg';
        btnDeny.style.borderColor = 'rgba(218, 86, 86, 0.85)';
        btnDeny.style.color = '#f5a3a3';
        btnDeny.textContent = 'Play Denied!';
        btnDeny.addEventListener('click', () => {
          sendRoomAction({ kind: 'deny' });
          vibrate([20, 30, 20]);
        });
        elDenyOptions.appendChild(btnDeny);
      }
      btnResolve.textContent = 'Allow (Pass)';
      btnResolve.classList.remove('hidden');
    } else {
      const waitMsg = document.createElement('div');
      waitMsg.className = 'muted-text';
      waitMsg.style.textAlign = 'center';
      waitMsg.textContent = 'Waiting for the rest of the table…';
      elDenyOptions.appendChild(waitMsg);
      btnResolve.classList.add('hidden');
    }

    modalDeny.classList.remove('hidden');
    return;
  }

  // Pass & Play secret-safe flow
  btnResolve.textContent = 'No One Denies — Resolve';
  btnResolve.classList.remove('hidden');

  elDenyStatus.textContent =
    stackLen === 0
      ? 'Pause a moment. Does anyone at the table wish to interrupt?'
      : stackLen % 2 === 1
        ? `Currently DENIED (${stackLen}x). Anyone may chain another Denied! to override.`
        : `Override active (${stackLen}x). Anyone may chain Denied! to cancel again.`;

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
  if (isRoomMode) {
    sendRoomAction({ kind: 'pass_deny' });
    vibrate(12);
    return;
  }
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
  if (isRoomMode) {
    sendRoomAction({ kind: 'prompt', completed: false });
    return;
  }
  resolvePrompt(state, false);
  render();
});

document.getElementById('btn-prompt-complete').addEventListener('click', () => {
  if (isRoomMode) {
    sendRoomAction({ kind: 'prompt', completed: true });
    vibrate(20);
    return;
  }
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
  const isTarget = !isRoomMode || myPlayerIndex === r.targetIndex;
  document.getElementById('ransom-headline').textContent = isTarget
    ? `${r.targetName}, Choose Your Fate`
    : `Waiting for ${r.targetName}…`;
  document.getElementById('ransom-subtext').textContent =
    `${r.thiefName} played ${r.cardName} and demands ${r.targetMuseName} from ${r.targetName}'s Boudoir.`;
  document.getElementById('ransom-penalty-text').textContent = r.penaltyText;
  document.getElementById('btn-ransom-pay').classList.toggle('hidden', !isTarget);
  document.getElementById('btn-ransom-surrender').classList.toggle('hidden', !isTarget);
  document.getElementById('modal-ransom').classList.remove('hidden');
}

document.getElementById('btn-ransom-pay')?.addEventListener('click', () => {
  if (isRoomMode) {
    sendRoomAction({ kind: 'ransom', choice: 'penalty' });
    vibrate(25);
    return;
  }
  resolveRansom(state, 'penalty');
  vibrate(25);
  render();
});

document.getElementById('btn-ransom-surrender')?.addEventListener('click', () => {
  if (isRoomMode) {
    sendRoomAction({ kind: 'ransom', choice: 'surrender' });
    vibrate([20, 30, 20]);
    return;
  }
  resolveRansom(state, 'surrender');
  vibrate([20, 30, 20]);
  render();
});

// ==========================================
// MULTI-DEVICE ROOM PLAY (WEBSOCKET CLIENT)
// ==========================================
const tabPassPlay = document.getElementById('tab-passplay');
const tabRoom = document.getElementById('tab-room');
const setupPassPlay = document.getElementById('setup-passplay');
const setupRoom = document.getElementById('setup-room');
const btnStartGame = document.getElementById('btn-start-game');
const btnCreateRoom = document.getElementById('btn-create-room');
const elRoomError = document.getElementById('room-error');

function switchSetupMode(mode) {
  const room = mode === 'room';
  tabPassPlay.classList.toggle('active', !room);
  tabRoom.classList.toggle('active', room);
  setupPassPlay.classList.toggle('hidden', room);
  setupRoom.classList.toggle('hidden', !room);
  btnStartGame.classList.toggle('hidden', room);
  btnCreateRoom.classList.toggle('hidden', !room);
}

tabPassPlay?.addEventListener('click', () => switchSetupMode('passplay'));
tabRoom?.addEventListener('click', () => switchSetupMode('room'));

function showRoomError(msg) {
  if (!elRoomError) return;
  elRoomError.textContent = msg;
  elRoomError.classList.remove('hidden');
}

let myPlayerToken = null;
let wsHeartbeatTimer = null;
let wsReconnectTimer = null;
let wsReconnectAttempts = 0;

function stopWsHeartbeat() {
  if (wsHeartbeatTimer) {
    clearInterval(wsHeartbeatTimer);
    wsHeartbeatTimer = null;
  }
}

function startWsHeartbeat() {
  stopWsHeartbeat();
  wsHeartbeatTimer = setInterval(() => {
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify({ type: 'ping' }));
    }
  }, 25000);
}

function scheduleReconnect() {
  if (!isRoomMode || !currentRoomCode || !myPlayerToken) return;
  if (wsReconnectTimer) return;
  const delay = Math.min(1000 * Math.max(1, wsReconnectAttempts + 1), 5000);
  wsReconnectAttempts += 1;
  wsReconnectTimer = setTimeout(() => {
    wsReconnectTimer = null;
    if (!isRoomMode || !currentRoomCode || !myPlayerToken) return;
    if (ws && (ws.readyState === 0 || ws.readyState === 1)) return;
    connectWebSocket({
      type: 'join_room',
      roomCode: currentRoomCode,
      playerToken: myPlayerToken,
    });
  }, delay);
}

function ensureRoomConnection() {
  if (!isRoomMode || !currentRoomCode || !myPlayerToken) return;
  if (!ws || ws.readyState === 2 || ws.readyState === 3) {
    connectWebSocket({
      type: 'join_room',
      roomCode: currentRoomCode,
      playerToken: myPlayerToken,
    });
  } else if (ws.readyState === 1) {
    ws.send(JSON.stringify({ type: 'ping' }));
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    ensureRoomConnection();
  }
});

window.addEventListener('online', () => {
  ensureRoomConnection();
});

function connectWebSocket(onOpenPayload) {
  if (ws && ws.readyState === 1) {
    ws.send(JSON.stringify(onOpenPayload));
    return;
  }
  if (ws && ws.readyState === 0) {
    try {
      ws.close();
    } catch {
      // ignore
    }
  }
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const socket = new WebSocket(`${proto}//${location.host}/ws`);
  ws = socket;

  socket.addEventListener('open', () => {
    if (ws !== socket) return;
    wsReconnectAttempts = 0;
    startWsHeartbeat();
    socket.send(JSON.stringify(onOpenPayload));
  });

  socket.addEventListener('message', (ev) => {
    if (ws !== socket) return;
    const msg = JSON.parse(ev.data);
    if (msg.type === 'pong') return;
    if (msg.type === 'error') {
      showRoomError(msg.message);
      return;
    }
    if (msg.type === 'lobby_state') {
      isRoomMode = true;
      currentRoomCode = msg.roomCode;
      myPlayerIndex = msg.myPlayerIndex;
      myPlayerToken = msg.playerToken;
      sessionStorage.setItem('vb_room', JSON.stringify({ roomCode: msg.roomCode, playerToken: msg.playerToken }));
      renderLobby(msg);
      return;
    }
    if (msg.type === 'game_state') {
      isRoomMode = true;
      currentRoomCode = msg.roomCode;
      myPlayerIndex = msg.myPlayerIndex;
      myPlayerToken = msg.playerToken;
      denyDeadlineMs = msg.denyDeadlineMs;
      denyPassed = msg.denyPassed || [];
      state = msg.state;
      if (viewingPlayerIndex >= state.players.length) viewingPlayerIndex = myPlayerIndex;
      render();
    }
  });

  socket.addEventListener('close', () => {
    if (ws !== socket) return;
    stopWsHeartbeat();
    scheduleReconnect();
  });

  socket.addEventListener('error', () => {
    if (ws !== socket) return;
    if (!isRoomMode) {
      showRoomError('Could not connect to Room Server. Make sure the server is running.');
    }
  });
}

function sendRoomAction(action) {
  if (ws && ws.readyState === 1) {
    ws.send(JSON.stringify({ type: 'game_action', action }));
  }
}

function renderLobby(lobby) {
  document.getElementById('lobby-room-code').textContent = lobby.roomCode;
  const elPlayers = document.getElementById('lobby-players');
  elPlayers.innerHTML = '';
  lobby.players.forEach((p) => {
    const row = document.createElement('div');
    row.className = 'lobby-player-row';
    row.innerHTML = `
      <span>${p.name} ${p.index === lobby.myPlayerIndex ? '(You)' : ''}</span>
      <span class="muted-text">${p.isHost ? 'Host' : 'Guest'}</span>
    `;
    elPlayers.appendChild(row);
  });

  const btnLobbyStart = document.getElementById('btn-lobby-start');
  const elLobbyStatus = document.getElementById('lobby-status');
  if (lobby.isHost) {
    btnLobbyStart.classList.toggle('hidden', lobby.players.length < 2);
    elLobbyStatus.textContent =
      lobby.players.length < 2
        ? 'Waiting for at least 1 guest to join…'
        : `${lobby.players.length} players seated. Ready when you are.`;
  } else {
    btnLobbyStart.classList.add('hidden');
    elLobbyStatus.textContent = 'Waiting for the Host to begin the evening…';
  }
  showScreen('lobby');
}

btnCreateRoom?.addEventListener('click', () => {
  const name = document.getElementById('room-player-name').value.trim() || 'Host';
  elRoomError?.classList.add('hidden');
  connectWebSocket({ type: 'create_room', name, maxSpice: selectedSpice });
});

document.getElementById('btn-join-room')?.addEventListener('click', () => {
  const name = document.getElementById('room-player-name').value.trim() || 'Guest';
  const roomCode = document.getElementById('room-code-input').value.trim().toUpperCase();
  if (roomCode.length < 4) {
    showRoomError('Please enter a 4-letter room code.');
    return;
  }
  elRoomError?.classList.add('hidden');
  connectWebSocket({ type: 'join_room', roomCode, name });
});

document.getElementById('btn-lobby-start')?.addEventListener('click', () => {
  if (ws && ws.readyState === 1) {
    ws.send(JSON.stringify({ type: 'start_game', roomCode: currentRoomCode }));
  }
});

document.getElementById('btn-copy-invite')?.addEventListener('click', async () => {
  const url = `${location.origin}${location.pathname}?room=${currentRoomCode}`;
  try {
    await navigator.clipboard.writeText(url);
    const btn = document.getElementById('btn-copy-invite');
    btn.textContent = 'Invite Link Copied!';
    setTimeout(() => (btn.textContent = 'Copy Invite Link'), 2000);
  } catch {
    prompt('Share this invite link:', url);
  }
});

// Auto-open Private Room tab if ?room=CODE is in the URL
const urlParams = new URLSearchParams(location.search);
const inviteCode = urlParams.get('room');
if (inviteCode) {
  switchSetupMode('room');
  const codeInput = document.getElementById('room-code-input');
  if (codeInput) codeInput.value = inviteCode.toUpperCase().slice(0, 4);
}

// Boot
renderSetup();
