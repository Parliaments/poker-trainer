/**
 * UI Renderer for Texas Hold'em Poker
 * Uses incremental DOM updates to avoid flickering.
 */

class PokerUI {
    constructor() {
        this.seatPositions = [];
        this.betPositions = [];
        this.dealerPositions = [];
        // Track what's already rendered to avoid re-creating DOM nodes
        this._renderedCommunity = [null, null, null, null, null]; // card toString or null
        this._renderedPlayerCards = [null, null];
        this._seatElements = {};      // seatIndex -> DOM element
        this._lastState = null;
    }

    /**
     * Calculate seat positions around the table based on player count.
     */
    calculateSeatPositions(playerCount) {
        const positions = [];
        const betPos = [];
        const dealerPos = [];

        if (playerCount === 3) {
            positions.push(
                { top: '88%', left: '50%', transform: 'translate(-50%, 0)' },
                { top: '15%', left: '20%', transform: 'translate(-50%, -50%)' },
                { top: '15%', left: '80%', transform: 'translate(-50%, -50%)' }
            );
            betPos.push(
                { top: '-30px', left: '50%', transform: 'translateX(-50%)' },
                { bottom: '-24px', left: '50%', transform: 'translateX(-50%)' },
                { bottom: '-24px', left: '50%', transform: 'translateX(-50%)' }
            );
            dealerPos.push(
                { top: '-10px', right: '-10px' },
                { bottom: '-10px', right: '10px' },
                { bottom: '-10px', left: '10px' }
            );
        } else if (playerCount === 4) {
            positions.push(
                { top: '88%', left: '50%', transform: 'translate(-50%, 0)' },
                { top: '45%', left: '2%', transform: 'translate(0, -50%)' },
                { top: '5%', left: '50%', transform: 'translate(-50%, 0)' },
                { top: '45%', right: '2%', transform: 'translate(0, -50%)' }
            );
            betPos.push(
                { top: '-30px', left: '50%', transform: 'translateX(-50%)' },
                { top: '50%', right: '-10px', transform: 'translateY(-50%)' },
                { bottom: '-24px', left: '50%', transform: 'translateX(-50%)' },
                { top: '50%', left: '-10px', transform: 'translateY(-50%)' }
            );
            dealerPos.push(
                { top: '-10px', right: '-10px' },
                { top: '-10px', right: '-10px' },
                { bottom: '-10px', right: '10px' },
                { top: '-10px', left: '-10px' }
            );
        } else if (playerCount === 5) {
            positions.push(
                { top: '88%', left: '50%', transform: 'translate(-50%, 0)' },
                { top: '60%', left: '2%', transform: 'translate(0, -50%)' },
                { top: '10%', left: '18%', transform: 'translate(-50%, 0)' },
                { top: '10%', left: '82%', transform: 'translate(-50%, 0)' },
                { top: '60%', right: '2%', transform: 'translate(0, -50%)' }
            );
            betPos.push(
                { top: '-30px', left: '50%', transform: 'translateX(-50%)' },
                { top: '20%', right: '-10px', transform: 'none' },
                { bottom: '-24px', left: '50%', transform: 'translateX(-50%)' },
                { bottom: '-24px', left: '50%', transform: 'translateX(-50%)' },
                { top: '20%', left: '-10px', transform: 'none' }
            );
            dealerPos.push(
                { top: '-10px', right: '-10px' },
                { top: '-10px', right: '-10px' },
                { bottom: '-10px', right: '10px' },
                { bottom: '-10px', left: '10px' },
                { top: '-10px', left: '-10px' }
            );
        } else {
            positions.push(
                { top: '88%', left: '50%', transform: 'translate(-50%, 0)' },
                { top: '65%', left: '2%', transform: 'translate(0, -50%)' },
                { top: '15%', left: '12%', transform: 'translate(-50%, 0)' },
                { top: '5%', left: '50%', transform: 'translate(-50%, 0)' },
                { top: '15%', right: '12%', transform: 'translate(50%, 0)' },
                { top: '65%', right: '2%', transform: 'translate(0, -50%)' }
            );
            betPos.push(
                { top: '-30px', left: '50%', transform: 'translateX(-50%)' },
                { top: '20%', right: '-10px' },
                { bottom: '-24px', left: '50%', transform: 'translateX(-50%)' },
                { bottom: '-24px', left: '50%', transform: 'translateX(-50%)' },
                { bottom: '-24px', left: '50%', transform: 'translateX(-50%)' },
                { top: '20%', left: '-10px' }
            );
            dealerPos.push(
                { top: '-10px', right: '-10px' },
                { top: '-10px', right: '-10px' },
                { bottom: '-10px', right: '10px' },
                { bottom: '-10px', right: '10px' },
                { bottom: '-10px', left: '10px' },
                { top: '-10px', left: '-10px' }
            );
        }

        this.seatPositions = positions;
        this.betPositions = betPos;
        this.dealerPositions = dealerPos;
    }

    /**
     * Create a card HTML element (no animation class by default).
     */
    createCardElement(card, faceDown = false, animate = false) {
        const el = document.createElement('div');
        el.classList.add('card');
        if (animate) el.classList.add('card-animate');

        if (faceDown) {
            el.classList.add('facedown');
            return el;
        }

        el.classList.add(card.isRed ? 'red' : 'black');
        el.dataset.cardId = card.toString();

        el.innerHTML = `
            <span class="card-corner">${card.rank}<br>${card.suit}</span>
            <span class="card-rank">${card.rank}</span>
            <span class="card-suit">${card.suit}</span>
            <span class="card-corner-bottom">${card.rank}<br>${card.suit}</span>
        `;

        return el;
    }

    /**
     * Render the complete game state (incremental).
     */
    render(state) {
        const { players, communityCards, pot, phase, dealerIndex, currentPlayerIndex, handNumber, smallBlind, bigBlind, showAllCards } = state;

        // Update top bar (text only, no DOM rebuild)
        document.getElementById('blind-info').textContent = `Блайнды: ${smallBlind}/${bigBlind}`;
        document.getElementById('hand-counter').textContent = `Рука #${handNumber}`;
        document.getElementById('pot-amount').textContent = pot.toLocaleString();

        // Incremental community cards
        this.renderCommunityCards(communityCards);

        // Incremental seats
        this.renderSeats(players, dealerIndex, currentPlayerIndex, showAllCards);

        // Incremental player hand
        this.renderPlayerHand(players[0], communityCards);

        this._lastState = state;
    }

    /**
     * Only add new community cards; never remove/re-create existing ones.
     */
    renderCommunityCards(cards) {
        for (let i = 0; i < 5; i++) {
            const slot = document.getElementById(`community-${i}`);
            const cardKey = i < cards.length ? cards[i].toString() : null;

            if (cardKey === this._renderedCommunity[i]) continue; // no change

            if (cardKey === null) {
                // Clear slot (new hand)
                slot.innerHTML = '';
                slot.className = 'card-slot';
                this._renderedCommunity[i] = null;
            } else {
                // Add new card with animation
                slot.innerHTML = '';
                slot.className = '';
                const cardEl = this.createCardElement(cards[i], false, true);
                cardEl.style.animationDelay = `${(i % 3) * 0.1}s`;
                slot.appendChild(cardEl);
                this._renderedCommunity[i] = cardKey;
            }
        }
    }

    /**
     * Update seats in-place instead of destroying & re-creating.
     */
    renderSeats(players, dealerIndex, currentPlayerIndex, showAllCards) {
        const container = document.getElementById('seats-container');

        for (let i = 0; i < players.length; i++) {
            const p = players[i];
            const isEliminated = p.stack <= 0 && p.folded && !p.allIn;
            const seatKey = `seat-${i}`;
            let seat = this._seatElements[seatKey];

            if (isEliminated) {
                // Remove if exists
                if (seat) {
                    seat.remove();
                    delete this._seatElements[seatKey];
                }
                continue;
            }

            if (!seat) {
                // Create seat skeleton once
                seat = document.createElement('div');
                seat.classList.add('seat');
                seat.dataset.seatIndex = i;

                const pos = this.seatPositions[i];
                if (pos) Object.assign(seat.style, pos);

                const info = document.createElement('div');
                info.classList.add('seat-info');

                const nameEl = document.createElement('div');
                nameEl.classList.add('seat-name');
                nameEl.textContent = p.name;

                const stackEl = document.createElement('div');
                stackEl.classList.add('seat-stack');

                const actionEl = document.createElement('div');
                actionEl.classList.add('seat-action');

                info.appendChild(nameEl);
                info.appendChild(stackEl);
                info.appendChild(actionEl);

                // Dealer chip placeholder (hidden by default)
                const chip = document.createElement('div');
                chip.classList.add('dealer-chip');
                chip.textContent = 'D';
                chip.style.display = 'none';
                const dPos = this.dealerPositions[i];
                if (dPos) Object.assign(chip.style, dPos);
                info.appendChild(chip);

                // Bet placeholder (hidden by default)
                const betEl = document.createElement('div');
                betEl.classList.add('seat-bet');
                betEl.style.display = 'none';
                const bPos = this.betPositions[i];
                if (bPos) Object.assign(betEl.style, bPos);
                info.appendChild(betEl);

                seat.appendChild(info);

                // Cards container for bots
                if (i !== 0) {
                    const cardsDiv = document.createElement('div');
                    cardsDiv.classList.add('seat-cards');
                    seat.appendChild(cardsDiv);
                }

                container.appendChild(seat);
                this._seatElements[seatKey] = seat;
            }

            // --- Update seat data in-place ---
            const info = seat.querySelector('.seat-info');
            const stackEl = seat.querySelector('.seat-stack');
            const actionEl = seat.querySelector('.seat-action');
            const chipEl = seat.querySelector('.dealer-chip');
            const betEl = seat.querySelector('.seat-bet');

            // Stack
            stackEl.textContent = `$${p.stack.toLocaleString()}`;

            // Active turn class
            if (i === currentPlayerIndex && !p.folded) {
                info.classList.add('active-turn');
            } else {
                info.classList.remove('active-turn');
            }

            // Folded class
            if (p.folded) {
                info.classList.add('folded');
            } else {
                info.classList.remove('folded');
            }

            // Action label
            actionEl.textContent = p.lastAction || '';
            actionEl.className = 'seat-action'; // reset classes
            if (p.lastAction) {
                if (p.lastAction.includes('Фолд')) actionEl.classList.add('fold');
                else if (p.lastAction.includes('Колл')) actionEl.classList.add('call');
                else if (p.lastAction.includes('Рейз')) actionEl.classList.add('raise');
                else if (p.lastAction.includes('Чек')) actionEl.classList.add('check');
                else if (p.lastAction.includes('ALL-IN')) actionEl.classList.add('allin');
            }

            // Dealer chip
            chipEl.style.display = (i === dealerIndex) ? '' : 'none';

            // Bet
            const betAmount = p.bet > 0 ? p.bet : 0;
            if (betAmount > 0) {
                betEl.textContent = `$${betAmount}`;
                betEl.style.display = '';
            } else {
                betEl.style.display = 'none';
            }

            // Bot cards
            if (i !== 0) {
                const cardsDiv = seat.querySelector('.seat-cards');
                const shouldShow = p.holeCards.length > 0 && !p.folded;
                const wantsFaceUp = showAllCards && shouldShow;
                const wantsFaceDown = !showAllCards && shouldShow;

                // Determine current state of cards div
                const currentCardState = cardsDiv.dataset.state || 'empty';
                let desiredState = 'empty';
                if (wantsFaceUp) desiredState = 'faceup';
                else if (wantsFaceDown) desiredState = 'facedown';

                if (desiredState !== currentCardState) {
                    cardsDiv.innerHTML = '';
                    if (desiredState === 'faceup') {
                        for (const c of p.holeCards) {
                            cardsDiv.appendChild(this.createCardElement(c, false, true));
                        }
                    } else if (desiredState === 'facedown') {
                        cardsDiv.appendChild(this.createCardElement(null, true));
                        cardsDiv.appendChild(this.createCardElement(null, true));
                    }
                    cardsDiv.dataset.state = desiredState;
                }
            }
        }
    }

    /**
     * Update player hand only when cards change.
     */
    renderPlayerHand(player, communityCards) {
        const cardsContainer = document.getElementById('player-cards');

        // Build desired card IDs
        const desiredCards = (!player.folded && player.holeCards.length > 0)
            ? player.holeCards.map(c => c.toString())
            : [];

        const changed = desiredCards.length !== this._renderedPlayerCards.filter(Boolean).length
            || desiredCards.some((c, i) => c !== this._renderedPlayerCards[i]);

        if (changed) {
            cardsContainer.innerHTML = '';
            this._renderedPlayerCards = [null, null];
            for (let i = 0; i < desiredCards.length; i++) {
                cardsContainer.appendChild(this.createCardElement(player.holeCards[i], false, true));
                this._renderedPlayerCards[i] = desiredCards[i];
            }
        }

        // Hand strength (text-only update)
        const strengthEl = document.getElementById('hand-strength');
        if (player.holeCards.length === 2 && communityCards.length >= 3 && !player.folded) {
            const allCards = [...player.holeCards, ...communityCards];
            const result = HandEvaluator.evaluate(allCards);
            strengthEl.textContent = result ? result.name : '';
        } else {
            strengthEl.textContent = '';
        }
    }

    /**
     * Reset render cache (call when starting a completely new game).
     */
    resetCache() {
        this._renderedCommunity = [null, null, null, null, null];
        this._renderedPlayerCards = [null, null];
        // Remove all seat elements
        const container = document.getElementById('seats-container');
        if (container) container.innerHTML = '';
        this._seatElements = {};
        this._lastState = null;
    }

    /**
     * Show/hide action panel and configure buttons.
     */
    showActions(options) {
        const panel = document.getElementById('action-panel');
        panel.style.display = '';

        const checkBtn = document.getElementById('btn-check');
        const callBtn = document.getElementById('btn-call');
        const raiseBtn = document.getElementById('btn-raise');
        const raiseContainer = document.getElementById('raise-container');
        const callAmount = document.getElementById('call-amount');
        const slider = document.getElementById('raise-slider');

        checkBtn.style.display = options.canCheck ? '' : 'none';
        callBtn.style.display = options.canCall ? '' : 'none';
        raiseBtn.style.display = options.canRaise ? '' : 'none';
        raiseContainer.style.display = options.canRaise ? '' : 'none';

        if (options.canCall) {
            callAmount.textContent = `$${options.toCall}`;
        }

        if (options.canRaise) {
            slider.min = options.minRaise;
            slider.max = options.maxRaise;
            slider.value = options.minRaise;
            this.updateRaiseDisplay(options.minRaise);
        }

        document.getElementById('btn-fold').disabled = false;
        checkBtn.disabled = false;
        callBtn.disabled = false;
        raiseBtn.disabled = false;
        document.getElementById('btn-allin').disabled = false;
    }

    hideActions() {
        document.getElementById('action-panel').style.display = 'none';
        document.getElementById('raise-container').style.display = 'none';
    }

    updateRaiseDisplay(amount) {
        document.getElementById('raise-amount-display').textContent = `$${parseInt(amount).toLocaleString()}`;
    }

    showMessage(text, subtext, winnerIndices) {
        const overlay = document.getElementById('message-overlay');
        const content = document.getElementById('message-content');

        let html = `<div class="winner-name">${text}</div>`;
        if (subtext) {
            html += `<div class="hand-name">${subtext}</div>`;
        }
        content.innerHTML = html;
        overlay.style.display = '';

        setTimeout(() => {
            overlay.style.display = 'none';
        }, 2800);
    }

    showGameOver(result) {
        const modal = document.getElementById('gameover-modal');
        const title = document.getElementById('gameover-title');
        const text = document.getElementById('gameover-text');
        const stats = document.getElementById('gameover-stats');

        modal.classList.remove('hidden');

        if (result.isWinner) {
            title.textContent = '🏆 Поздравляем!';
            text.textContent = `Вы победили с ${result.playerStack.toLocaleString()} фишек!`;
        } else {
            title.textContent = '💔 Игра окончена';
            text.textContent = 'Вы потеряли все фишки. Попробуйте ещё раз!';
        }

        const profit = result.playerStack - result.startingStack;
        const profitStr = profit >= 0 ? `+${profit.toLocaleString()}` : profit.toLocaleString();
        const profitColor = profit >= 0 ? 'color: #2ecc71' : 'color: #e74c3c';

        stats.innerHTML = `
            <div class="stat-row">
                <span class="stat-label">Рук сыграно</span>
                <span class="stat-value">${result.handsPlayed}</span>
            </div>
            <div class="stat-row">
                <span class="stat-label">Рук выиграно</span>
                <span class="stat-value">${result.handsWon}</span>
            </div>
            <div class="stat-row">
                <span class="stat-label">Итоговый стек</span>
                <span class="stat-value">${result.playerStack.toLocaleString()}</span>
            </div>
            <div class="stat-row">
                <span class="stat-label">Прибыль/Убыток</span>
                <span class="stat-value" style="${profitColor}">${profitStr}</span>
            </div>
        `;
    }
}
