/**
 * VELVET BOUDOIR — Deterministic Game Engine
 * Clean state machine supporting Pass-and-Play now and Multi-Device Room Sync later.
 */

import { CARD_TYPES, SPARK_MUSES, GRAND_FINALE_REWARDS, RANSOM_PENALTIES, buildDeck, shuffle } from './deck.js';
import { formatPrompt, getRandomPenalty } from '../../shared/tiers.js';

export function countMuses(player) {
  return player.boudoir.filter((c) => CARD_TYPES[c.type]?.isMuse).length;
}

export function getHandLimit(player) {
  const hasRestraint = player.boudoir.some((c) => c.effect?.kind === 'curse_hand_limit');
  if (hasRestraint) return 4;
  const hasVelvetHand = player.boudoir.some((c) => c.effect?.kind === 'buff_hand_limit');
  return hasVelvetHand ? 9 : 7;
}

export function hasShield(player) {
  return player.boudoir.some((c) => c.effect?.kind === 'buff_shield');
}

export function createGame({ playerNames, maxSpice = 2 }) {
  const cleanNames = playerNames.map((n, i) => n.trim() || `Player ${i + 1}`);
  const isTwoPlayer = cleanNames.length === 2;
  const targetMuses = isTwoPlayer ? 5 : 7;

  const deck = buildDeck(maxSpice);
  const sparks = shuffle(SPARK_MUSES);

  const players = cleanNames.map((name, idx) => {
    const startSpark = { ...sparks[idx % sparks.length], uid: `spark-${idx}-${Date.now()}` };
    const hand = [];
    for (let i = 0; i < 5; i++) {
      if (deck.length) hand.push(deck.pop());
    }
    return {
      id: idx,
      name,
      hand,
      boudoir: [startSpark],
    };
  });

  const spiceKey = maxSpice === 1 ? 'allure' : maxSpice === 2 ? 'erotic' : 'naughty';

  return {
    players,
    deck,
    discard: [],
    maxSpice,
    spiceKey,
    targetMuses,
    currentPlayerIndex: 0,
    phase: 'privacy', // 'privacy' | 'draw' | 'action' | 'deny_window' | 'prompt' | 'discard' | 'gameover'
    pendingPlay: null, // { playerIndex, card, targetPlayerIndex, targetCardUid, deniedStack: [], locked: false }
    pendingPrompt: null, // { cardName, kind, text, duration, playerName, targetName, penaltyText }
    winnerIndex: null,
    finaleReward: GRAND_FINALE_REWARDS[spiceKey],
    log: [`The velvet curtain rises. First to ${targetMuses} Muses claims the Grand Finale.`],
  };
}

export function addLog(state, message) {
  state.log.unshift(message);
  if (state.log.length > 30) state.log.pop();
}

export function drawFromDeck(state, playerIndex, amount = 1) {
  const player = state.players[playerIndex];
  let drawn = 0;
  for (let i = 0; i < amount; i++) {
    if (state.deck.length === 0 && state.discard.length > 0) {
      state.deck = shuffle(state.discard);
      state.discard = [];
      addLog(state, 'The Discard Pile was reshuffled into the Deck.');
    }
    if (state.deck.length > 0) {
      player.hand.push(state.deck.pop());
      drawn++;
    }
  }
  return drawn;
}

export function revealTurn(state) {
  const player = state.players[state.currentPlayerIndex];
  state.phase = 'draw';
  // Check Endless Vintage buff
  const extraDraw = player.boudoir.some((c) => c.effect?.kind === 'buff_extra_draw');
  if (extraDraw) {
    drawFromDeck(state, state.currentPlayerIndex, 1);
    addLog(state, `${player.name}'s Endless Vintage granted +1 bonus card.`);
  }
  return state;
}

export function performDrawPhase(state) {
  if (state.phase !== 'draw') return state;
  const player = state.players[state.currentPlayerIndex];
  drawFromDeck(state, state.currentPlayerIndex, 1);
  addLog(state, `${player.name} drew a card.`);
  state.phase = 'action';
  return state;
}

export function skipActionAndDraw(state) {
  if (state.phase !== 'action') return state;
  const player = state.players[state.currentPlayerIndex];
  drawFromDeck(state, state.currentPlayerIndex, 1);
  addLog(state, `${player.name} chose to draw 1 extra card instead of playing.`);
  return proceedToEndOrDiscard(state);
}

/**
 * Initiates playing a card, opening the "Denied!" interrupt window if any opponent holds a Denied! card.
 */
export function beginPlayCard(state, playerIndex, cardUid, targetPlayerIndex = null, targetCardUid = null) {
  const player = state.players[playerIndex];
  const cardIdx = player.hand.findIndex((c) => c.uid === cardUid);
  if (cardIdx === -1) return { ok: false, error: 'Card not in hand.' };

  const card = player.hand[cardIdx];
  if (card.type === 'denied') {
    return { ok: false, error: 'Denied! cards can only be played to interrupt another player.' };
  }

  // Prevent wasting a Desire banish card on a target protected by Velvet Sanctuary
  if (card.type === 'desire' && card.effect?.kind === 'banish_muse') {
    const tIdx = targetPlayerIndex !== null ? targetPlayerIndex : (playerIndex + 1) % state.players.length;
    if (hasShield(state.players[tIdx])) {
      return { ok: false, error: `${state.players[tIdx].name} is protected by Velvet Sanctuary!` };
    }
  }

  // Remove from hand into pendingPlay
  player.hand.splice(cardIdx, 1);
  state.pendingPlay = {
    playerIndex,
    card,
    targetPlayerIndex,
    targetCardUid,
    deniedStack: [],
    locked: false,
  };

  // Always open the neutral "Someone Denies?" window so hands remain 100% secret
  state.phase = 'deny_window';
  return { ok: true };
}

/**
 * Allows an opponent (or original player chaining back) to play a Denied! or Velvet Veto card.
 */
export function playDeniedCard(state, denierIndex, deniedCardUid) {
  if (!state.pendingPlay || state.pendingPlay.locked) return { ok: false };
  const denier = state.players[denierIndex];
  const idx = denier.hand.findIndex((c) => c.uid === deniedCardUid && c.type === 'denied');
  if (idx === -1) return { ok: false };

  const [deniedCard] = denier.hand.splice(idx, 1);
  state.pendingPlay.deniedStack.push({ playerIndex: denierIndex, card: deniedCard });
  state.discard.push(deniedCard);

  addLog(state, `${denier.name} played ${deniedCard.name}!`);

  if (deniedCard.effect?.unstoppable) {
    state.pendingPlay.locked = true;
    resolvePendingPlay(state);
  }
  return { ok: true };
}

/**
 * Resolves the pendingPlay once nobody else plays a Denied! card.
 */
export function resolvePendingPlay(state) {
  const pending = state.pendingPlay;
  if (!pending) return state;

  const player = state.players[pending.playerIndex];
  const card = pending.card;
  const isCancelled = pending.deniedStack.length % 2 === 1;

  state.pendingPlay = null;

  if (isCancelled) {
    state.discard.push(card);
    addLog(state, `${player.name}'s ${card.name} was DENIED and discarded!`);
    return proceedToEndOrDiscard(state);
  }

  // Resolve target player (default to next player in 2P or if unspecified)
  const fallbackTargetIdx = (pending.playerIndex + 1) % state.players.length;
  const targetIdx = pending.targetPlayerIndex !== null ? pending.targetPlayerIndex : fallbackTargetIdx;
  const targetPlayer = state.players[targetIdx];

  // Place card in Boudoir or Discard depending on type
  if (card.type === 'muse' || card.type === 'enchanted' || card.type === 'joker' || card.type === 'indulgence') {
    player.boudoir.push(card);
    addLog(state, `${player.name} placed ${card.name} into their Boudoir.`);
  } else if (card.type === 'temptation') {
    targetPlayer.boudoir.push(card);
    addLog(state, `${player.name} placed ${card.name} onto ${targetPlayer.name}'s Boudoir!`);
  } else {
    state.discard.push(card);
    addLog(state, `${player.name} played ${card.name}.`);
  }

  // Execute card mechanical effect
  const eff = card.effect;
  if (eff) {
    if (eff.kind === 'draw') {
      drawFromDeck(state, pending.playerIndex, eff.amount || 1);
    } else if (eff.kind === 'steal_hand' && targetPlayer.hand.length > 0) {
      const rIdx = Math.floor(Math.random() * targetPlayer.hand.length);
      const [stolen] = targetPlayer.hand.splice(rIdx, 1);
      player.hand.push(stolen);
      addLog(state, `${player.name} stole a secret card from ${targetPlayer.name}'s hand.`);
    } else if (eff.kind === 'force_discard') {
      const count = Math.min(eff.amount || 1, targetPlayer.hand.length);
      for (let i = 0; i < count; i++) {
        const rIdx = Math.floor(Math.random() * targetPlayer.hand.length);
        const [disc] = targetPlayer.hand.splice(rIdx, 1);
        state.discard.push(disc);
      }
      if (count > 0) addLog(state, `${targetPlayer.name} lost ${count} card(s) to the Discard Pile.`);
    } else if (eff.kind === 'banish_muse') {
      if (hasShield(targetPlayer)) {
        addLog(state, `${targetPlayer.name}'s Velvet Sanctuary blocked the banishment!`);
      } else {
        const mIdx = pending.targetCardUid
          ? targetPlayer.boudoir.findIndex((c) => c.uid === pending.targetCardUid)
          : targetPlayer.boudoir.findIndex((c) => CARD_TYPES[c.type]?.isMuse);
        if (mIdx !== -1) {
          const [banished] = targetPlayer.boudoir.splice(mIdx, 1);
          state.discard.push(banished);
          addLog(state, `${banished.name} was banished from ${targetPlayer.name}'s Boudoir!`);
        }
      }
    } else if (eff.kind === 'steal_muse') {
      const mIdx = pending.targetCardUid
        ? targetPlayer.boudoir.findIndex((c) => c.uid === pending.targetCardUid)
        : targetPlayer.boudoir.findIndex((c) => CARD_TYPES[c.type]?.isMuse);
      if (mIdx !== -1) {
        const [stolenMuse] = targetPlayer.boudoir.splice(mIdx, 1);
        player.boudoir.push(stolenMuse);
        addLog(state, `${player.name} seduced ${stolenMuse.name} away from ${targetPlayer.name}!`);
      }
    } else if (eff.kind === 'joker_ransom') {
      const mIdx = pending.targetCardUid
        ? targetPlayer.boudoir.findIndex((c) => c.uid === pending.targetCardUid)
        : targetPlayer.boudoir.findIndex((c) => CARD_TYPES[c.type]?.isMuse);
      if (mIdx !== -1) {
        const targetMuse = targetPlayer.boudoir[mIdx];
        const pool = RANSOM_PENALTIES[state.spiceKey] || RANSOM_PENALTIES.allure;
        const rawPenalty = pool[Math.floor(Math.random() * pool.length)];
        state.pendingRansom = {
          thiefIndex: pending.playerIndex,
          targetIndex: targetIdx,
          targetMuseUid: targetMuse.uid,
          targetMuseName: targetMuse.name,
          cardName: card.name,
          thiefName: player.name,
          targetName: targetPlayer.name,
          penaltyText: formatPrompt(rawPenalty, { player: player.name, target: targetPlayer.name }),
        };
        state.phase = 'ransom';
        return state;
      }
    } else if (eff.kind === 'cleanse_temptation') {
      const tIdx = player.boudoir.findIndex((c) => c.type === 'temptation');
      if (tIdx !== -1) {
        const [removed] = player.boudoir.splice(tIdx, 1);
        state.discard.push(removed);
        addLog(state, `${player.name} unbound ${removed.name} from their Boudoir.`);
      }
      drawFromDeck(state, pending.playerIndex, 1);
    } else if (eff.kind === 'revive_muse') {
      // Pull the most recent Muse from the discard pile
      let foundIdx = -1;
      for (let i = state.discard.length - 1; i >= 0; i--) {
        if (CARD_TYPES[state.discard[i].type]?.isMuse) {
          foundIdx = i;
          break;
        }
      }
      if (foundIdx !== -1) {
        const [revived] = state.discard.splice(foundIdx, 1);
        player.boudoir.push(revived);
        addLog(state, `${player.name} revived ${revived.name} from the Discard Pile!`);
      } else {
        const fallbackDraw = card.type === 'desire' ? 2 : 1;
        drawFromDeck(state, pending.playerIndex, fallbackDraw);
        addLog(state, `No Muse in Discard — ${player.name} drew ${fallbackDraw} card(s) instead.`);
      }
    } else if (eff.kind === 'swap_hands') {
      const temp = player.hand;
      player.hand = targetPlayer.hand;
      targetPlayer.hand = temp;
      addLog(state, `${player.name} and ${targetPlayer.name} swapped their entire hands!`);
    } else if (eff.kind === 'everyone_draw') {
      state.players.forEach((_, idx) => drawFromDeck(state, idx, eff.amount || 1));
      addLog(state, `Masquerade Toast! Everyone at the table drew ${eff.amount || 1} card.`);
    } else if (eff.kind === 'steal_indulgence') {
      const iIdx = targetPlayer.boudoir.findIndex((c) => c.type === 'indulgence');
      if (iIdx !== -1) {
        const [stolenBuff] = targetPlayer.boudoir.splice(iIdx, 1);
        player.boudoir.push(stolenBuff);
        addLog(state, `${player.name} pilfered ${stolenBuff.name} from ${targetPlayer.name}!`);
      } else {
        drawFromDeck(state, pending.playerIndex, 1);
        addLog(state, `${targetPlayer.name} had no Indulgences — ${player.name} drew 1 card.`);
      }
    }
  }

  // Trigger Gilded Mirror if an opponent targeted targetPlayer with a Desire or Temptation
  if (
    targetIdx !== pending.playerIndex &&
    (card.type === 'desire' || card.type === 'temptation') &&
    targetPlayer.boudoir.some((c) => c.effect?.kind === 'buff_mirror')
  ) {
    drawFromDeck(state, targetIdx, 1);
    addLog(state, `${targetPlayer.name}'s Gilded Mirror reflected the attention (+1 card).`);
  }

  // Check if the card triggers a real-world sensual prompt
  if (card.prompt) {
    state.pendingPrompt = {
      cardName: card.name,
      kind: card.prompt.kind,
      duration: card.prompt.duration || null,
      text: formatPrompt(card.prompt.text, { player: player.name, target: targetPlayer.name }),
      playerName: player.name,
      targetName: targetPlayer.name,
      penaltyText: getRandomPenalty({ player: player.name, target: targetPlayer.name }),
    };
    state.phase = 'prompt';
    return state;
  }

  return proceedToEndOrDiscard(state);
}

export function resolvePrompt(state, completed = true) {
  if (!state.pendingPrompt) return state;
  const p = state.pendingPrompt;
  addLog(
    state,
    completed
      ? `Sensual prompt for ${p.cardName} was fulfilled.`
      : `Prompt declined — penalty accepted instead.`
  );
  state.pendingPrompt = null;
  return proceedToEndOrDiscard(state);
}

export function resolveRansom(state, choice = 'surrender') {
  if (!state.pendingRansom) return state;
  const r = state.pendingRansom;
  const thief = state.players[r.thiefIndex];
  const target = state.players[r.targetIndex];

  if (choice === 'surrender') {
    const mIdx = target.boudoir.findIndex((c) => c.uid === r.targetMuseUid);
    if (mIdx !== -1) {
      const [stolen] = target.boudoir.splice(mIdx, 1);
      thief.boudoir.push(stolen);
      addLog(state, `${target.name} surrendered ${stolen.name} to ${thief.name}!`);
    }
  } else {
    addLog(state, `${target.name} paid the sensual ransom to keep ${r.targetMuseName}!`);
  }

  state.pendingRansom = null;
  return proceedToEndOrDiscard(state);
}

export function discardFromHand(state, playerIndex, cardUid) {
  const player = state.players[playerIndex];
  const idx = player.hand.findIndex((c) => c.uid === cardUid);
  if (idx === -1) return state;
  const [disc] = player.hand.splice(idx, 1);
  state.discard.push(disc);
  addLog(state, `${player.name} discarded ${disc.name}.`);
  return proceedToEndOrDiscard(state);
}

export function proceedToEndOrDiscard(state) {
  // Check win condition first
  const winnerIdx = state.players.findIndex((p) => countMuses(p) >= state.targetMuses);
  if (winnerIdx !== -1) {
    state.winnerIndex = winnerIdx;
    state.phase = 'gameover';
    addLog(state, `${state.players[winnerIdx].name} collected ${state.targetMuses} Muses and WON!`);
    return state;
  }

  const current = state.players[state.currentPlayerIndex];
  const limit = getHandLimit(current);
  if (current.hand.length > limit) {
    state.phase = 'discard';
    return state;
  }

  // Advance to next player with Privacy Curtain
  state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
  state.phase = 'privacy';
  return state;
}
