/**
 * Main entry point — connects UI, Game, GTO, and user interactions.
 */

(function () {
    let game = null;
    const ui = new PokerUI();
    const gtoChart = new GTOChart();
    let currentOptions = null;

    // ===== Splash Screen Logic =====
    const splashScreen = document.getElementById('splash-screen');
    const gameScreen = document.getElementById('game-screen');
    const startBtn = document.getElementById('start-game-btn');

    // Bot count selector
    let selectedBotCount = 3;
    document.querySelectorAll('.bot-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.bot-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            selectedBotCount = parseInt(btn.dataset.count);
        });
    });

    // Stack selector
    let selectedStack = 1000;
    document.querySelectorAll('.stack-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.stack-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            selectedStack = parseInt(btn.dataset.stack);
        });
    });

    // Blind selector
    let selectedSB = 10, selectedBB = 20;
    document.querySelectorAll('.blind-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.blind-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            selectedSB = parseInt(btn.dataset.sb);
            selectedBB = parseInt(btn.dataset.bb);
        });
    });

    // Start game
    startBtn.addEventListener('click', () => {
        const playerName = document.getElementById('player-name').value.trim() || 'Игрок';
        startGame(playerName, selectedBotCount, selectedStack, selectedSB, selectedBB);
    });

    function startGame(playerName, botCount, stack, sb, bb) {
        // Reset UI cache for fresh game
        ui.resetCache();

        // Transition screens
        splashScreen.classList.add('hidden');
        setTimeout(() => {
            splashScreen.style.display = 'none';
            gameScreen.classList.remove('hidden');
        }, 500);

        // Calculate seat positions
        ui.calculateSeatPositions(botCount + 1);

        // Create game
        game = new PokerGame({
            playerName,
            botCount,
            startingStack: stack,
            smallBlind: sb,
            bigBlind: bb
        });

        // Wire up callbacks
        game.onUpdate = (state) => {
            ui.render(state);
            // Update GTO chart with current hand
            const player = state.players[0];
            if (player && player.holeCards && player.holeCards.length === 2 && !player.folded) {
                gtoChart.highlightHand(player.holeCards);
            } else {
                gtoChart.highlightHand(null);
            }
        };
        game.onPlayerTurn = (options) => {
            currentOptions = options;
            ui.showActions(options);
        };
        game.onShowMessage = (text, subtext, winners) => ui.showMessage(text, subtext, winners);
        game.onGameOver = (result) => {
            ui.hideActions();
            setTimeout(() => ui.showGameOver(result), 500);
        };

        game.isRunning = true;
        game.startHand();
    }

    // ===== Action Buttons =====
    document.getElementById('btn-fold').addEventListener('click', () => {
        if (!game || !currentOptions) return;
        ui.hideActions();
        currentOptions = null;
        game.handlePlayerAction('fold');
    });

    document.getElementById('btn-check').addEventListener('click', () => {
        if (!game || !currentOptions) return;
        ui.hideActions();
        currentOptions = null;
        game.handlePlayerAction('check');
    });

    document.getElementById('btn-call').addEventListener('click', () => {
        if (!game || !currentOptions) return;
        ui.hideActions();
        currentOptions = null;
        game.handlePlayerAction('call');
    });

    document.getElementById('btn-raise').addEventListener('click', () => {
        if (!game || !currentOptions) return;
        const slider = document.getElementById('raise-slider');
        const amount = parseInt(slider.value);
        ui.hideActions();
        currentOptions = null;
        game.handlePlayerAction('raise', amount);
    });

    document.getElementById('btn-allin').addEventListener('click', () => {
        if (!game || !currentOptions) return;
        ui.hideActions();
        currentOptions = null;
        game.handlePlayerAction('allin');
    });

    // Raise slider
    document.getElementById('raise-slider').addEventListener('input', (e) => {
        ui.updateRaiseDisplay(e.target.value);
    });

    // Raise presets
    document.querySelectorAll('.preset-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            if (!currentOptions) return;
            const slider = document.getElementById('raise-slider');
            const multiplier = parseFloat(btn.dataset.multiplier);

            let amount;
            if (multiplier === 0.5) {
                // Half pot
                amount = Math.floor(currentOptions.pot / 2) + currentOptions.currentBet;
            } else if (multiplier === 1) {
                // Full pot
                amount = currentOptions.pot + currentOptions.currentBet;
            } else {
                // x times the big blind
                amount = currentOptions.currentBet + (game.bigBlind * multiplier);
            }

            amount = Math.max(parseInt(slider.min), Math.min(amount, parseInt(slider.max)));
            slider.value = amount;
            ui.updateRaiseDisplay(amount);
        });
    });

    // ===== Restart =====
    document.getElementById('restart-btn').addEventListener('click', () => {
        document.getElementById('gameover-modal').classList.add('hidden');
        gameScreen.classList.add('hidden');
        splashScreen.style.display = '';
        gtoChart.close();
        setTimeout(() => {
            splashScreen.classList.remove('hidden');
        }, 100);
    });

    // ===== Menu Button =====
    document.getElementById('menu-btn').addEventListener('click', () => {
        if (!game) return;
        game.isRunning = false;
        gameScreen.classList.add('hidden');
        splashScreen.style.display = '';
        gtoChart.close();
        setTimeout(() => {
            splashScreen.classList.remove('hidden');
        }, 300);
    });

    // ===== Keyboard shortcuts =====
    document.addEventListener('keydown', (e) => {
        // Don't intercept if typing in an input field
        if (e.target.tagName === 'INPUT') return;
        if (!currentOptions) return;

        switch (e.key.toLowerCase()) {
            case 'f':
                document.getElementById('btn-fold').click();
                break;
            case 'c':
                if (currentOptions.canCheck) {
                    document.getElementById('btn-check').click();
                } else if (currentOptions.canCall) {
                    document.getElementById('btn-call').click();
                }
                break;
            case 'r':
                if (currentOptions.canRaise) {
                    document.getElementById('btn-raise').click();
                }
                break;
            case 'a':
                document.getElementById('btn-allin').click();
                break;
        }
    });
})();
