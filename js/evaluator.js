/**
 * Texas Hold'em Hand Evaluator
 * Evaluates 5-7 card hands and returns the best 5-card combination.
 */

const HandRank = {
    HIGH_CARD: 0,
    PAIR: 1,
    TWO_PAIR: 2,
    THREE_OF_A_KIND: 3,
    STRAIGHT: 4,
    FLUSH: 5,
    FULL_HOUSE: 6,
    FOUR_OF_A_KIND: 7,
    STRAIGHT_FLUSH: 8,
    ROYAL_FLUSH: 9
};

const HAND_NAMES = {
    [HandRank.HIGH_CARD]: 'Старшая карта',
    [HandRank.PAIR]: 'Пара',
    [HandRank.TWO_PAIR]: 'Две пары',
    [HandRank.THREE_OF_A_KIND]: 'Тройка',
    [HandRank.STRAIGHT]: 'Стрит',
    [HandRank.FLUSH]: 'Флеш',
    [HandRank.FULL_HOUSE]: 'Фулл-хаус',
    [HandRank.FOUR_OF_A_KIND]: 'Каре',
    [HandRank.STRAIGHT_FLUSH]: 'Стрит-флеш',
    [HandRank.ROYAL_FLUSH]: 'Роял-флеш'
};

class HandEvaluator {
    /**
     * Evaluate the best 5-card hand from up to 7 cards.
     * Returns { rank, name, score, bestCards, kickers }
     */
    static evaluate(cards) {
        if (cards.length < 5) return null;

        const combos = HandEvaluator.getCombinations(cards, 5);
        let bestResult = null;

        for (const combo of combos) {
            const result = HandEvaluator.evaluate5(combo);
            if (!bestResult || HandEvaluator.compareResults(result, bestResult) > 0) {
                bestResult = result;
                bestResult.bestCards = [...combo];
            }
        }

        return bestResult;
    }

    /**
     * Evaluate exactly 5 cards.
     */
    static evaluate5(cards) {
        const sorted = [...cards].sort((a, b) => b.value - a.value);
        const values = sorted.map(c => c.value);

        const isFlush = HandEvaluator.isFlush(sorted);
        const straightHigh = HandEvaluator.getStraightHigh(values);
        const isStraight = straightHigh > 0;
        const groups = HandEvaluator.getGroups(sorted);

        // Straight Flush / Royal Flush
        if (isFlush && isStraight) {
            if (straightHigh === 14) {
                return { rank: HandRank.ROYAL_FLUSH, name: HAND_NAMES[HandRank.ROYAL_FLUSH], score: HandEvaluator.makeScore(HandRank.ROYAL_FLUSH, [14]) };
            }
            return { rank: HandRank.STRAIGHT_FLUSH, name: HAND_NAMES[HandRank.STRAIGHT_FLUSH], score: HandEvaluator.makeScore(HandRank.STRAIGHT_FLUSH, [straightHigh]) };
        }

        // Four of a kind
        if (groups[0].count === 4) {
            return {
                rank: HandRank.FOUR_OF_A_KIND,
                name: HAND_NAMES[HandRank.FOUR_OF_A_KIND],
                score: HandEvaluator.makeScore(HandRank.FOUR_OF_A_KIND, [groups[0].value, groups[1].value])
            };
        }

        // Full House
        if (groups[0].count === 3 && groups[1].count === 2) {
            return {
                rank: HandRank.FULL_HOUSE,
                name: HAND_NAMES[HandRank.FULL_HOUSE],
                score: HandEvaluator.makeScore(HandRank.FULL_HOUSE, [groups[0].value, groups[1].value])
            };
        }

        // Flush
        if (isFlush) {
            return {
                rank: HandRank.FLUSH,
                name: HAND_NAMES[HandRank.FLUSH],
                score: HandEvaluator.makeScore(HandRank.FLUSH, values)
            };
        }

        // Straight
        if (isStraight) {
            return {
                rank: HandRank.STRAIGHT,
                name: HAND_NAMES[HandRank.STRAIGHT],
                score: HandEvaluator.makeScore(HandRank.STRAIGHT, [straightHigh])
            };
        }

        // Three of a kind
        if (groups[0].count === 3) {
            const kickers = groups.slice(1).map(g => g.value);
            return {
                rank: HandRank.THREE_OF_A_KIND,
                name: HAND_NAMES[HandRank.THREE_OF_A_KIND],
                score: HandEvaluator.makeScore(HandRank.THREE_OF_A_KIND, [groups[0].value, ...kickers])
            };
        }

        // Two pair
        if (groups[0].count === 2 && groups[1].count === 2) {
            const pairs = [groups[0].value, groups[1].value].sort((a, b) => b - a);
            return {
                rank: HandRank.TWO_PAIR,
                name: HAND_NAMES[HandRank.TWO_PAIR],
                score: HandEvaluator.makeScore(HandRank.TWO_PAIR, [...pairs, groups[2].value])
            };
        }

        // Pair
        if (groups[0].count === 2) {
            const kickers = groups.slice(1).map(g => g.value);
            return {
                rank: HandRank.PAIR,
                name: HAND_NAMES[HandRank.PAIR],
                score: HandEvaluator.makeScore(HandRank.PAIR, [groups[0].value, ...kickers])
            };
        }

        // High card
        return {
            rank: HandRank.HIGH_CARD,
            name: HAND_NAMES[HandRank.HIGH_CARD],
            score: HandEvaluator.makeScore(HandRank.HIGH_CARD, values)
        };
    }

    static isFlush(cards) {
        return cards.every(c => c.suit === cards[0].suit);
    }

    static getStraightHigh(values) {
        const unique = [...new Set(values)].sort((a, b) => b - a);
        if (unique.length < 5) return 0;

        // Check regular straights
        for (let i = 0; i <= unique.length - 5; i++) {
            if (unique[i] - unique[i + 4] === 4) {
                // Make sure all 5 are consecutive
                let isConsecutive = true;
                for (let j = i; j < i + 4; j++) {
                    if (unique[j] - unique[j + 1] !== 1) {
                        isConsecutive = false;
                        break;
                    }
                }
                if (isConsecutive) return unique[i];
            }
        }

        // Check wheel (A-2-3-4-5)
        if (unique.includes(14) && unique.includes(2) && unique.includes(3) && unique.includes(4) && unique.includes(5)) {
            return 5;
        }

        return 0;
    }

    static getGroups(cards) {
        const countMap = {};
        for (const c of cards) {
            countMap[c.value] = (countMap[c.value] || 0) + 1;
        }

        const groups = Object.entries(countMap).map(([value, count]) => ({
            value: parseInt(value),
            count
        }));

        // Sort by count descending, then by value descending
        groups.sort((a, b) => b.count - a.count || b.value - a.value);
        return groups;
    }

    /**
     * Create a numeric score for comparing hands.
     * The hand rank is the most significant part, then kicker values.
     */
    static makeScore(handRank, kickers) {
        let score = handRank * 100000000;
        for (let i = 0; i < kickers.length && i < 5; i++) {
            score += kickers[i] * Math.pow(15, 4 - i);
        }
        return score;
    }

    static compareResults(a, b) {
        return a.score - b.score;
    }

    /**
     * Generate all C(n,k) combinations.
     */
    static getCombinations(arr, k) {
        const results = [];
        const combo = [];

        function backtrack(start) {
            if (combo.length === k) {
                results.push([...combo]);
                return;
            }
            for (let i = start; i < arr.length; i++) {
                combo.push(arr[i]);
                backtrack(i + 1);
                combo.pop();
            }
        }

        backtrack(0);
        return results;
    }

    /**
     * Determine the winner(s) from a list of players with evaluated hands.
     * Returns array of indices of winners.
     */
    static determineWinners(evaluations) {
        let bestScore = -1;
        let winners = [];

        for (let i = 0; i < evaluations.length; i++) {
            if (!evaluations[i]) continue;
            if (evaluations[i].score > bestScore) {
                bestScore = evaluations[i].score;
                winners = [i];
            } else if (evaluations[i].score === bestScore) {
                winners.push(i);
            }
        }

        return winners;
    }

    /**
     * Get a descriptive string for a hand evaluation result.
     */
    static getDescription(result) {
        if (!result) return '';
        return result.name;
    }
}
