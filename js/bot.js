/**
 * Bot AI for Texas Hold'em
 * Multiple personality types with different play styles.
 */

const BotPersonality = {
    TIGHT_PASSIVE: 'tight_passive',     // Plays few hands, rarely raises
    TIGHT_AGGRESSIVE: 'tight_aggressive', // Plays few hands but raises them hard
    LOOSE_PASSIVE: 'loose_passive',      // Plays many hands, calls a lot
    LOOSE_AGGRESSIVE: 'loose_aggressive', // Plays many hands, raises often
    BALANCED: 'balanced'                 // Mixed, well-rounded play
};

const BOT_NAMES = [
    'Алекс', 'Виктор', 'Марина', 'Дмитрий', 'Елена',
    'Николай', 'Ольга', 'Сергей', 'Татьяна', 'Иван'
];

const BOT_PERSONALITIES_LIST = [
    BotPersonality.TIGHT_AGGRESSIVE,
    BotPersonality.LOOSE_AGGRESSIVE,
    BotPersonality.TIGHT_PASSIVE,
    BotPersonality.BALANCED,
    BotPersonality.LOOSE_PASSIVE
];

class BotAI {
    constructor(personality) {
        this.personality = personality;
    }

    /**
     * Decide the bot's action.
     * @param {Object} context - Game context:
     *   - holeCards: [Card, Card]
     *   - communityCards: Card[]
     *   - pot: number
     *   - currentBet: number
     *   - playerBet: number (how much this player already put in this round)
     *   - stack: number
     *   - minRaise: number
     *   - phase: 'preflop' | 'flop' | 'turn' | 'river'
     *   - playersInHand: number
     *   - position: 'early' | 'middle' | 'late'
     * @returns {{ action: 'fold' | 'check' | 'call' | 'raise' | 'allin', amount?: number }}
     */
    decide(context) {
        const { holeCards, communityCards, pot, currentBet, playerBet, stack, minRaise, phase, playersInHand } = context;
        const toCall = currentBet - playerBet;
        const canCheck = toCall === 0;

        // Add randomness delay simulation
        const handStrength = this.evaluateHandStrength(holeCards, communityCards, phase);

        // Add some randomness factor
        const randomFactor = (Math.random() - 0.5) * 0.2;
        const adjustedStrength = Math.max(0, Math.min(1, handStrength + randomFactor));

        // Calculate pot odds
        const potOdds = toCall > 0 ? toCall / (pot + toCall) : 0;

        return this.makeDecision(adjustedStrength, context, potOdds, canCheck, toCall);
    }

    /**
     * Evaluate pre-flop hand strength (0-1 scale).
     */
    evaluatePreflop(cards) {
        const [c1, c2] = cards;
        const high = Math.max(c1.value, c2.value);
        const low = Math.min(c1.value, c2.value);
        const suited = c1.suit === c2.suit;
        const pair = c1.value === c2.value;
        const gap = high - low;

        let strength = 0;

        if (pair) {
            // Pocket pairs
            strength = 0.5 + (c1.value / 14) * 0.5; // AA=1.0, 22=0.57
        } else {
            // High card value
            strength = (high + low) / 28 * 0.6;

            // Suited bonus
            if (suited) strength += 0.08;

            // Connected bonus
            if (gap === 1) strength += 0.06;
            else if (gap === 2) strength += 0.03;

            // Big card bonus
            if (high >= 12) strength += 0.1; // Q or higher
            if (low >= 12) strength += 0.08;

            // Premium hands
            if (high === 14 && low === 13) strength = suited ? 0.9 : 0.85; // AK
            if (high === 14 && low === 12) strength = suited ? 0.82 : 0.78; // AQ
            if (high === 14 && low === 11) strength = suited ? 0.76 : 0.72; // AJ
            if (high === 13 && low === 12) strength = suited ? 0.78 : 0.74; // KQ
        }

        return Math.min(1, Math.max(0, strength));
    }

    /**
     * Evaluate hand strength at any phase.
     */
    evaluateHandStrength(holeCards, communityCards, phase) {
        if (phase === 'preflop' || communityCards.length === 0) {
            return this.evaluatePreflop(holeCards);
        }

        // Post-flop: use actual hand evaluation
        const allCards = [...holeCards, ...communityCards];
        const result = HandEvaluator.evaluate(allCards);

        if (!result) return 0.3;

        // Normalize hand rank to 0-1 scale
        const rankStrength = {
            [HandRank.HIGH_CARD]: 0.15,
            [HandRank.PAIR]: 0.35,
            [HandRank.TWO_PAIR]: 0.55,
            [HandRank.THREE_OF_A_KIND]: 0.7,
            [HandRank.STRAIGHT]: 0.78,
            [HandRank.FLUSH]: 0.83,
            [HandRank.FULL_HOUSE]: 0.9,
            [HandRank.FOUR_OF_A_KIND]: 0.96,
            [HandRank.STRAIGHT_FLUSH]: 0.99,
            [HandRank.ROYAL_FLUSH]: 1.0
        };

        let strength = rankStrength[result.rank] || 0.15;

        // Adjust pair strength based on pair value
        if (result.rank === HandRank.PAIR) {
            // Check if it's a pocket pair or board pair
            const pairUsesHole = this.pairUsesHoleCards(holeCards, communityCards, result);
            if (!pairUsesHole) {
                strength -= 0.1; // Board pair is weaker
            }
            // Higher pairs are stronger
            const pairValue = this.getPairValue(result);
            strength += (pairValue / 14) * 0.12;
        }

        // Draw potential on flop/turn
        if (phase === 'flop' || phase === 'turn') {
            const drawBonus = this.evaluateDraws(holeCards, communityCards);
            strength += drawBonus;
        }

        return Math.min(1, Math.max(0, strength));
    }

    pairUsesHoleCards(holeCards, communityCards, result) {
        for (const hc of holeCards) {
            for (const cc of communityCards) {
                if (hc.value === cc.value) return true;
            }
        }
        return holeCards[0].value === holeCards[1].value;
    }

    getPairValue(result) {
        // Extract pair value from the score
        const groups = [];
        if (result.bestCards) {
            const countMap = {};
            for (const c of result.bestCards) {
                countMap[c.value] = (countMap[c.value] || 0) + 1;
            }
            for (const [val, count] of Object.entries(countMap)) {
                if (count === 2) return parseInt(val);
            }
        }
        return 7; // default
    }

    evaluateDraws(holeCards, communityCards) {
        const allCards = [...holeCards, ...communityCards];
        let bonus = 0;

        // Flush draw
        const suitCounts = {};
        for (const c of allCards) {
            suitCounts[c.suit] = (suitCounts[c.suit] || 0) + 1;
        }
        for (const count of Object.values(suitCounts)) {
            if (count === 4) bonus += 0.12; // Flush draw
        }

        // Straight draw (simplified)
        const values = [...new Set(allCards.map(c => c.value))].sort((a, b) => a - b);
        for (let i = 0; i <= values.length - 4; i++) {
            if (values[i + 3] - values[i] === 4) {
                bonus += 0.08; // Open-ended straight draw
            }
        }

        return bonus;
    }

    makeDecision(strength, context, potOdds, canCheck, toCall) {
        const { pot, stack, minRaise, currentBet, playerBet } = context;

        // Personality modifiers
        let foldThreshold, callThreshold, raiseThreshold, raiseFrequency;

        switch (this.personality) {
            case BotPersonality.TIGHT_PASSIVE:
                foldThreshold = 0.35;
                callThreshold = 0.5;
                raiseThreshold = 0.75;
                raiseFrequency = 0.2;
                break;
            case BotPersonality.TIGHT_AGGRESSIVE:
                foldThreshold = 0.35;
                callThreshold = 0.45;
                raiseThreshold = 0.55;
                raiseFrequency = 0.7;
                break;
            case BotPersonality.LOOSE_PASSIVE:
                foldThreshold = 0.18;
                callThreshold = 0.25;
                raiseThreshold = 0.7;
                raiseFrequency = 0.15;
                break;
            case BotPersonality.LOOSE_AGGRESSIVE:
                foldThreshold = 0.18;
                callThreshold = 0.25;
                raiseThreshold = 0.45;
                raiseFrequency = 0.65;
                break;
            case BotPersonality.BALANCED:
            default:
                foldThreshold = 0.25;
                callThreshold = 0.38;
                raiseThreshold = 0.6;
                raiseFrequency = 0.45;
                break;
        }

        // Very weak hand
        if (strength < foldThreshold) {
            if (canCheck) return { action: 'check' };

            // Occasional bluff
            const bluffChance = this.personality === BotPersonality.LOOSE_AGGRESSIVE ? 0.15 : 0.05;
            if (Math.random() < bluffChance && stack > minRaise) {
                const raiseAmount = Math.min(minRaise, stack);
                return { action: 'raise', amount: raiseAmount };
            }

            return { action: 'fold' };
        }

        // Decent hand
        if (strength < raiseThreshold) {
            if (canCheck) {
                // Sometimes bet with decent hands
                if (Math.random() < raiseFrequency * 0.5 && strength > callThreshold) {
                    const betSize = Math.floor(pot * (0.4 + Math.random() * 0.3));
                    const raiseAmount = Math.max(minRaise, Math.min(betSize, stack));
                    return { action: 'raise', amount: raiseAmount };
                }
                return { action: 'check' };
            }

            // Need to call or fold
            if (toCall <= stack) {
                // Check pot odds
                if (strength > potOdds + 0.1 || strength > callThreshold) {
                    return { action: 'call' };
                }
            }
            return { action: 'fold' };
        }

        // Strong hand
        if (canCheck && Math.random() < 0.15) {
            // Slow play occasionally
            return { action: 'check' };
        }

        // Raise with strong hands
        if (Math.random() < raiseFrequency) {
            if (strength > 0.9 && Math.random() < 0.3) {
                return { action: 'allin' };
            }

            let raiseSize;
            if (strength > 0.8) {
                raiseSize = Math.floor(pot * (0.7 + Math.random() * 0.5));
            } else {
                raiseSize = Math.floor(pot * (0.4 + Math.random() * 0.4));
            }

            const raiseAmount = Math.max(minRaise, Math.min(raiseSize, stack));

            if (raiseAmount >= stack) {
                return { action: 'allin' };
            }

            return { action: 'raise', amount: raiseAmount };
        }

        // Just call if not raising
        if (canCheck) return { action: 'check' };
        if (toCall <= stack) return { action: 'call' };
        if (strength > 0.6) return { action: 'allin' };
        return { action: 'fold' };
    }
}
