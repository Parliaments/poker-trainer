/**
 * Texas Hold'em Game Engine
 */

class PokerGame {
    constructor(config) {
        this.playerName = config.playerName || 'Игрок';
        this.botCount = config.botCount || 3;
        this.startingStack = config.startingStack || 1000;
        this.smallBlind = config.smallBlind || 10;
        this.bigBlind = config.bigBlind || 20;

        this.players = [];
        this.deck = new Deck();
        this.communityCards = [];
        this.pot = 0;
        this.sidePots = [];
        this.currentBet = 0;
        this.minRaise = this.bigBlind;
        this.dealerIndex = 0;
        this.currentPlayerIndex = 0;
        this.phase = 'preflop'; // preflop, flop, turn, river, showdown
        this.handNumber = 0;
        this.isRunning = false;
        this.roundActed = new Set(); // track who acted this round
        this.lastRaiser = -1;

        this.onUpdate = null;        // UI update callback
        this.onPlayerTurn = null;    // Called when it's the human player's turn
        this.onShowMessage = null;   // Show message callback
        this.onHandEnd = null;       // Hand end callback
        this.onGameOver = null;      // Game over callback

        this.initPlayers();
    }

    initPlayers() {
        // Player 0 is always the human
        this.players = [{
            name: this.playerName,
            stack: this.startingStack,
            holeCards: [],
            bet: 0,
            totalBet: 0,
            folded: false,
            allIn: false,
            isBot: false,
            isDealer: false,
            seatIndex: 0,
            lastAction: '',
            handsWon: 0,
            handsPlayed: 0
        }];

        // Shuffle bot names & personalities
        const shuffledNames = [...BOT_NAMES].sort(() => Math.random() - 0.5);
        const shuffledPersonalities = [...BOT_PERSONALITIES_LIST].sort(() => Math.random() - 0.5);

        for (let i = 0; i < this.botCount; i++) {
            this.players.push({
                name: shuffledNames[i],
                stack: this.startingStack,
                holeCards: [],
                bet: 0,
                totalBet: 0,
                folded: false,
                allIn: false,
                isBot: true,
                isDealer: false,
                seatIndex: i + 1,
                lastAction: '',
                bot: new BotAI(shuffledPersonalities[i % shuffledPersonalities.length]),
                personality: shuffledPersonalities[i % shuffledPersonalities.length],
                handsWon: 0,
                handsPlayed: 0
            });
        }

        // Set initial dealer
        this.dealerIndex = Math.floor(Math.random() * this.players.length);
        this.players[this.dealerIndex].isDealer = true;
    }

    /**
     * Start a new hand.
     */
    async startHand() {
        this.handNumber++;
        this.deck.reset();
        this.communityCards = [];
        this.pot = 0;
        this.sidePots = [];
        this.currentBet = 0;
        this.minRaise = this.bigBlind;
        this.phase = 'preflop';
        this.roundActed = new Set();
        this.lastRaiser = -1;

        // Remove busted players (except human)
        this.eliminateBustedPlayers();

        // Check for game over
        if (this.getActivePlayers().length <= 1) {
            this.endGame();
            return;
        }

        // Reset player states for new hand
        for (const p of this.players) {
            p.holeCards = [];
            p.bet = 0;
            p.totalBet = 0;
            p.folded = p.stack <= 0;
            p.allIn = false;
            p.lastAction = '';
            if (!p.folded) p.handsPlayed++;
        }

        // Move dealer button
        this.moveDealer();

        // Post blinds
        this.postBlinds();

        // Deal hole cards
        this.dealHoleCards();

        this.updateUI();

        // Start action
        await this.startBettingRound();
    }

    moveDealer() {
        this.players[this.dealerIndex].isDealer = false;
        do {
            this.dealerIndex = (this.dealerIndex + 1) % this.players.length;
        } while (this.players[this.dealerIndex].folded || this.players[this.dealerIndex].stack <= 0);
        this.players[this.dealerIndex].isDealer = true;
    }

    postBlinds() {
        const activePlayers = this.getActivePlayerIndices();

        let sbIndex, bbIndex;
        if (activePlayers.length === 2) {
            // Heads-up: dealer is SB
            sbIndex = this.dealerIndex;
            bbIndex = this.getNextActivePlayer(sbIndex);
        } else {
            sbIndex = this.getNextActivePlayer(this.dealerIndex);
            bbIndex = this.getNextActivePlayer(sbIndex);
        }

        // Post small blind
        const sbAmount = Math.min(this.smallBlind, this.players[sbIndex].stack);
        this.players[sbIndex].bet = sbAmount;
        this.players[sbIndex].totalBet = sbAmount;
        this.players[sbIndex].stack -= sbAmount;
        if (this.players[sbIndex].stack === 0) this.players[sbIndex].allIn = true;
        this.players[sbIndex].lastAction = `SB ${sbAmount}`;

        // Post big blind
        const bbAmount = Math.min(this.bigBlind, this.players[bbIndex].stack);
        this.players[bbIndex].bet = bbAmount;
        this.players[bbIndex].totalBet = bbAmount;
        this.players[bbIndex].stack -= bbAmount;
        if (this.players[bbIndex].stack === 0) this.players[bbIndex].allIn = true;
        this.players[bbIndex].lastAction = `BB ${bbAmount}`;

        this.currentBet = this.bigBlind;
        this.pot = sbAmount + bbAmount;

        // First to act preflop is after BB
        this.currentPlayerIndex = this.getNextActivePlayer(bbIndex);
    }

    dealHoleCards() {
        for (const p of this.players) {
            if (!p.folded) {
                p.holeCards = this.deck.dealMultiple(2);
            }
        }
    }

    getActivePlayers() {
        return this.players.filter(p => p.stack > 0 || (!p.folded && p.allIn));
    }

    getActivePlayerIndices() {
        return this.players.map((p, i) => i).filter(i =>
            !this.players[i].folded && (this.players[i].stack > 0 || this.players[i].allIn)
        );
    }

    getPlayersInHand() {
        return this.players.filter(p => !p.folded);
    }

    getNextActivePlayer(fromIndex) {
        let idx = (fromIndex + 1) % this.players.length;
        let safety = 0;
        while ((this.players[idx].folded || this.players[idx].stack <= 0) && safety < this.players.length) {
            idx = (idx + 1) % this.players.length;
            safety++;
        }
        return idx;
    }

    /**
     * Main betting round loop.
     */
    async startBettingRound() {
        this.roundActed = new Set();
        this.lastRaiser = -1;

        // Find first to act
        const playersInHand = this.getPlayersInHand();
        const nonAllInPlayers = playersInHand.filter(p => !p.allIn && p.stack > 0);

        if (nonAllInPlayers.length <= 1 && this.allBetsEqual()) {
            // Skip to showdown if only one non-allin player
            await this.advancePhase();
            return;
        }

        await this.processNextPlayer();
    }

    async processNextPlayer() {
        const playersInHand = this.getPlayersInHand();

        // Check if only one player left
        if (playersInHand.length === 1) {
            await this.awardPotToLastPlayer(playersInHand[0]);
            return;
        }

        // Check if betting round is complete
        if (this.isBettingRoundComplete()) {
            await this.advancePhase();
            return;
        }

        const player = this.players[this.currentPlayerIndex];

        // Skip folded, all-in, or busted players
        if (player.folded || player.allIn || player.stack <= 0) {
            this.roundActed.add(this.currentPlayerIndex);
            this.currentPlayerIndex = this.getNextActivePlayer(this.currentPlayerIndex);
            await this.processNextPlayer();
            return;
        }

        if (player.isBot) {
            this.updateUI();
            // Bot thinks for a random delay
            await this.delay(600 + Math.random() * 1200);
            this.botAct(this.currentPlayerIndex);
            this.roundActed.add(this.currentPlayerIndex);
            this.currentPlayerIndex = this.getNextActivePlayer(this.currentPlayerIndex);
            this.updateUI();
            await this.delay(300);
            await this.processNextPlayer();
        } else {
            // Human player's turn
            this.updateUI();
            if (this.onPlayerTurn) {
                this.onPlayerTurn(this.getPlayerOptions());
            }
            // Wait for human input (handled via callback)
        }
    }

    isBettingRoundComplete() {
        const playersInHand = this.getPlayersInHand();
        const nonAllIn = playersInHand.filter(p => !p.allIn && p.stack > 0);

        if (nonAllIn.length === 0) return true;
        if (nonAllIn.length === 1 && nonAllIn[0].bet >= this.currentBet) {
            // Check if everyone else has acted or is all in/folded
            return this.roundActed.has(this.players.indexOf(nonAllIn[0]));
        }

        // All non-folded, non-all-in players must have acted AND matched the current bet
        for (const p of nonAllIn) {
            const idx = this.players.indexOf(p);
            if (!this.roundActed.has(idx)) return false;
            if (p.bet < this.currentBet) return false;
        }

        return true;
    }

    allBetsEqual() {
        const inHand = this.getPlayersInHand();
        for (const p of inHand) {
            if (!p.allIn && p.bet < this.currentBet) return false;
        }
        return true;
    }

    getPlayerOptions() {
        const player = this.players[0]; // Human is always index 0
        const toCall = this.currentBet - player.bet;
        const canCheck = toCall === 0;
        const canCall = toCall > 0 && toCall < player.stack;
        const canRaise = player.stack > toCall;

        return {
            canCheck,
            canCall,
            canRaise,
            toCall: Math.min(toCall, player.stack),
            minRaise: this.currentBet + this.minRaise,
            maxRaise: player.stack + player.bet,
            pot: this.pot,
            currentBet: this.currentBet
        };
    }

    /**
     * Handle human player action.
     */
    async handlePlayerAction(action, amount) {
        const playerIdx = 0;
        this.executeAction(playerIdx, action, amount);
        this.roundActed.add(playerIdx);
        this.currentPlayerIndex = this.getNextActivePlayer(playerIdx);
        this.updateUI();
        await this.delay(300);
        await this.processNextPlayer();
    }

    /**
     * Bot decision and action.
     */
    botAct(playerIdx) {
        const player = this.players[playerIdx];
        const context = {
            holeCards: player.holeCards,
            communityCards: this.communityCards,
            pot: this.pot,
            currentBet: this.currentBet,
            playerBet: player.bet,
            stack: player.stack,
            minRaise: this.minRaise,
            phase: this.phase,
            playersInHand: this.getPlayersInHand().length,
            position: this.getPosition(playerIdx)
        };

        const decision = player.bot.decide(context);
        this.executeAction(playerIdx, decision.action, decision.amount);
    }

    getPosition(playerIdx) {
        const active = this.getActivePlayerIndices();
        const pos = active.indexOf(playerIdx);
        const total = active.length;
        if (pos < total / 3) return 'early';
        if (pos < (total * 2) / 3) return 'middle';
        return 'late';
    }

    executeAction(playerIdx, action, amount) {
        const player = this.players[playerIdx];
        const toCall = this.currentBet - player.bet;

        switch (action) {
            case 'fold':
                player.folded = true;
                player.lastAction = 'Фолд';
                break;

            case 'check':
                player.lastAction = 'Чек';
                break;

            case 'call': {
                const callAmount = Math.min(toCall, player.stack);
                player.stack -= callAmount;
                player.bet += callAmount;
                player.totalBet += callAmount;
                this.pot += callAmount;
                if (player.stack === 0) {
                    player.allIn = true;
                    player.lastAction = 'ALL-IN';
                } else {
                    player.lastAction = `Колл ${callAmount}`;
                }
                break;
            }

            case 'raise': {
                const raiseTotal = amount || (this.currentBet + this.minRaise);
                const raiseToCall = raiseTotal - player.bet;
                const actualRaise = Math.min(raiseToCall, player.stack);
                player.stack -= actualRaise;
                player.bet += actualRaise;
                player.totalBet += actualRaise;
                this.pot += actualRaise;

                const newBet = player.bet;
                if (newBet > this.currentBet) {
                    this.minRaise = Math.max(this.bigBlind, newBet - this.currentBet);
                    this.currentBet = newBet;
                    this.lastRaiser = playerIdx;
                    // Reset acted set (others need to act again)
                    this.roundActed = new Set([playerIdx]);
                }

                if (player.stack === 0) {
                    player.allIn = true;
                    player.lastAction = 'ALL-IN';
                } else {
                    player.lastAction = `Рейз ${newBet}`;
                }
                break;
            }

            case 'allin': {
                const allInAmount = player.stack;
                player.bet += allInAmount;
                player.totalBet += allInAmount;
                this.pot += allInAmount;
                player.stack = 0;
                player.allIn = true;
                player.lastAction = 'ALL-IN';

                if (player.bet > this.currentBet) {
                    this.minRaise = Math.max(this.bigBlind, player.bet - this.currentBet);
                    this.currentBet = player.bet;
                    this.lastRaiser = playerIdx;
                    this.roundActed = new Set([playerIdx]);
                }
                break;
            }
        }
    }

    async advancePhase() {
        // Collect bets to pot
        this.collectBets();

        const playersInHand = this.getPlayersInHand();
        if (playersInHand.length <= 1) {
            await this.awardPotToLastPlayer(playersInHand[0]);
            return;
        }

        switch (this.phase) {
            case 'preflop':
                this.phase = 'flop';
                this.communityCards = this.deck.dealMultiple(3);
                break;
            case 'flop':
                this.phase = 'turn';
                this.communityCards.push(this.deck.deal());
                break;
            case 'turn':
                this.phase = 'river';
                this.communityCards.push(this.deck.deal());
                break;
            case 'river':
                await this.showdown();
                return;
        }

        // Reset for new betting round
        this.currentBet = 0;
        this.minRaise = this.bigBlind;
        this.roundActed = new Set();
        for (const p of this.players) {
            p.bet = 0;
            p.lastAction = '';
        }

        // First to act post-flop is first active after dealer
        this.currentPlayerIndex = this.getNextActivePlayer(this.dealerIndex);

        this.updateUI();
        await this.delay(800);

        // Check if all remaining players are all-in
        const nonAllIn = playersInHand.filter(p => !p.allIn && p.stack > 0);
        if (nonAllIn.length <= 1) {
            // Run out remaining cards
            await this.runOutCards();
            return;
        }

        await this.startBettingRound();
    }

    collectBets() {
        for (const p of this.players) {
            p.bet = 0;
        }
    }

    async runOutCards() {
        // Deal remaining community cards with delays
        while (this.communityCards.length < 5) {
            await this.delay(800);
            if (this.communityCards.length < 3) {
                this.communityCards.push(...this.deck.dealMultiple(3 - this.communityCards.length));
            } else {
                this.communityCards.push(this.deck.deal());
            }
            this.updateUI();
        }

        await this.delay(500);
        await this.showdown();
    }

    async showdown() {
        this.phase = 'showdown';
        const playersInHand = this.getPlayersInHand();

        // Evaluate all hands
        const evaluations = [];
        for (const p of this.players) {
            if (p.folded) {
                evaluations.push(null);
            } else {
                const allCards = [...p.holeCards, ...this.communityCards];
                evaluations.push(HandEvaluator.evaluate(allCards));
            }
        }

        // Reveal bot cards
        this.updateUI(true); // show all cards
        await this.delay(1500);

        // Determine winners
        const winnerIndices = HandEvaluator.determineWinners(evaluations);
        const share = Math.floor(this.pot / winnerIndices.length);

        for (const idx of winnerIndices) {
            this.players[idx].stack += share;
            this.players[idx].handsWon++;
        }

        // Show winner message
        const winnerNames = winnerIndices.map(i => this.players[i].name).join(', ');
        const winnerHand = evaluations[winnerIndices[0]] ? evaluations[winnerIndices[0]].name : '';

        if (this.onShowMessage) {
            this.onShowMessage(`🏆 ${winnerNames} выигрывает ${this.pot}!`, winnerHand, winnerIndices);
        }

        await this.delay(3000);

        // Check for game over
        if (this.players[0].stack <= 0) {
            this.endGame();
            return;
        }

        this.eliminateBustedPlayers();

        if (this.getActivePlayers().length <= 1) {
            this.endGame();
            return;
        }

        // Start next hand
        await this.startHand();
    }

    async awardPotToLastPlayer(winner) {
        if (!winner) {
            // Shouldn't happen, but handle gracefully
            this.endGame();
            return;
        }
        const idx = this.players.indexOf(winner);
        winner.stack += this.pot;
        winner.handsWon++;

        if (this.onShowMessage) {
            this.onShowMessage(`🏆 ${winner.name} забирает банк ${this.pot}!`, 'Все сбросили', [idx]);
        }

        this.updateUI();
        await this.delay(2500);

        // Check for game over
        if (this.players[0].stack <= 0) {
            this.endGame();
            return;
        }

        this.eliminateBustedPlayers();

        if (this.getActivePlayers().length <= 1) {
            this.endGame();
            return;
        }

        await this.startHand();
    }

    eliminateBustedPlayers() {
        // Mark busted bots as permanently folded
        for (let i = 1; i < this.players.length; i++) {
            if (this.players[i].stack <= 0) {
                this.players[i].folded = true;
            }
        }
    }

    endGame() {
        this.isRunning = false;
        const playerStack = this.players[0].stack;
        const isWinner = playerStack > 0 && this.getActivePlayers().length <= 1 && playerStack > 0;

        if (this.onGameOver) {
            this.onGameOver({
                isWinner: isWinner || playerStack > this.startingStack,
                playerStack,
                startingStack: this.startingStack,
                handsPlayed: this.handNumber,
                handsWon: this.players[0].handsWon,
                players: this.players.map(p => ({
                    name: p.name,
                    stack: p.stack,
                    handsWon: p.handsWon,
                    isBot: p.isBot
                }))
            });
        }
    }

    updateUI(showAllCards = false) {
        if (this.onUpdate) {
            this.onUpdate({
                players: this.players,
                communityCards: this.communityCards,
                pot: this.pot,
                phase: this.phase,
                dealerIndex: this.dealerIndex,
                currentPlayerIndex: this.currentPlayerIndex,
                handNumber: this.handNumber,
                smallBlind: this.smallBlind,
                bigBlind: this.bigBlind,
                showAllCards
            });
        }
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}
