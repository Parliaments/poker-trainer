/**
 * GTO Preflop Chart for Texas Hold'em Trainer
 * Provides a visual 13x13 hand matrix with color-coded actions.
 */

const GTO_RANKS = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2'];

/**
 * GTO Preflop ranges for different scenarios.
 * Each cell value is a CSS class:
 *   'rs' = raise-strong (premium, always raise/3bet)
 *   'r'  = raise (strong open)
 *   'rl' = raise-light (marginal raise)
 *   'cr' = call-raise (mixed: sometimes call, sometimes raise)
 *   'c'  = call (call)
 *   'cl' = call-light (marginal call)
 *   'f'  = fold
 */

// RFI (Raise First In) — opening ranges from any position (6-max average)
const GTO_RFI = [
    // A    K    Q    J    T    9    8    7    6    5    4    3    2
    ['rs','rs','rs','rs','rs','r', 'r', 'r', 'rl','rl','rl','rl','rl'], // A
    ['rs','rs','rs','rs','r', 'r', 'rl','rl','rl','rl','rl','rl','cr'], // K
    ['rs','r', 'rs','r', 'r', 'rl','rl','cr','cr','cr','cr','cr','cr'], // Q
    ['rs','r', 'rl','rs','r', 'rl','rl','cr','cr','cr','cr','cr','f'],  // J
    ['r', 'r', 'rl','rl','rs','rl','rl','cr','cr','cr','cr','f', 'f'],  // T
    ['r', 'rl','rl','rl','cr','rs','cr','cr','c', 'c', 'c', 'f', 'f'],  // 9
    ['rl','rl','cr','cr','cr','cr','rs','cr','c', 'c', 'c', 'f', 'f'],  // 8
    ['rl','rl','cr','cr','cr','cr','cr','r', 'cr','c', 'c', 'c', 'f'],  // 7
    ['rl','cr','cr','cr','cr','cr','c', 'c', 'r', 'c', 'c', 'c', 'f'],  // 6
    ['rl','cr','cr','cr','cr','c', 'c', 'c', 'c', 'r', 'c', 'c', 'c'],  // 5
    ['rl','cr','cr','f', 'f', 'f', 'f', 'f', 'f', 'c', 'r', 'cl','cl'], // 4
    ['rl','cr','f', 'f', 'f', 'f', 'f', 'f', 'f', 'c', 'cl','r', 'cl'], // 3
    ['rl','cr','f', 'f', 'f', 'f', 'f', 'f', 'f', 'c', 'cl','cl','r'],  // 2
];

// vs 3-Bet (what to do when you opened and got 3-bet)
const GTO_VS3BET = [
    ['rs','rs','rs','rs','r', 'cr','cr','cr','cr','cr','f', 'f', 'f'],  // A
    ['rs','rs','r', 'cr','cr','cr','f', 'f', 'f', 'f', 'f', 'f', 'f'],  // K
    ['r', 'cr','rs','cr','cr','f', 'f', 'f', 'f', 'f', 'f', 'f', 'f'],  // Q
    ['r', 'cr','cr','rs','cr','f', 'f', 'f', 'f', 'f', 'f', 'f', 'f'],  // J
    ['cr','cr','cr','cr','r', 'f', 'f', 'f', 'f', 'f', 'f', 'f', 'f'],  // T
    ['cr','f', 'f', 'f', 'f', 'r', 'f', 'f', 'f', 'f', 'f', 'f', 'f'],  // 9
    ['cr','f', 'f', 'f', 'f', 'f', 'cr','f', 'f', 'f', 'f', 'f', 'f'],  // 8
    ['cr','f', 'f', 'f', 'f', 'f', 'f', 'cr','f', 'f', 'f', 'f', 'f'],  // 7
    ['cr','f', 'f', 'f', 'f', 'f', 'f', 'f', 'cr','f', 'f', 'f', 'f'],  // 6
    ['cr','f', 'f', 'f', 'f', 'f', 'f', 'f', 'f', 'cr','f', 'f', 'f'],  // 5
    ['f', 'f', 'f', 'f', 'f', 'f', 'f', 'f', 'f', 'f', 'f', 'f', 'f'],  // 4
    ['f', 'f', 'f', 'f', 'f', 'f', 'f', 'f', 'f', 'f', 'f', 'f', 'f'],  // 3
    ['f', 'f', 'f', 'f', 'f', 'f', 'f', 'f', 'f', 'f', 'f', 'f', 'f'],  // 2
];

// BB Defense (what to do in the big blind facing a raise)
const GTO_BB_DEFENSE = [
    ['rs','rs','rs','rs','r', 'r', 'rl','rl','rl','rl','rl','rl','rl'],  // A
    ['rs','rs','r', 'r', 'r', 'cr','cr','cr','cr','cr','cr','cr','cr'],  // K
    ['r', 'cr','rs','cr','cr','cr','cr','cr','cr','c', 'c', 'c', 'c'],   // Q
    ['r', 'cr','cr','rs','cr','cr','cr','cr','c', 'c', 'c', 'c', 'f'],   // J
    ['cr','cr','cr','cr','rs','cr','cr','cr','c', 'c', 'c', 'f', 'f'],   // T
    ['cr','cr','cr','cr','cr','r', 'cr','c', 'c', 'c', 'c', 'f', 'f'],   // 9
    ['cr','cr','cr','cr','c', 'c', 'r', 'c', 'c', 'c', 'c', 'f', 'f'],   // 8
    ['cr','c', 'c', 'c', 'c', 'c', 'c', 'r', 'c', 'c', 'c', 'c', 'f'],   // 7
    ['c', 'c', 'c', 'c', 'c', 'c', 'c', 'c', 'cr','c', 'c', 'c', 'f'],   // 6
    ['c', 'c', 'c', 'c', 'c', 'c', 'c', 'c', 'c', 'cr','c', 'c', 'c'],   // 5
    ['c', 'c', 'c', 'f', 'f', 'f', 'f', 'f', 'f', 'c', 'cl','cl','cl'],  // 4
    ['c', 'c', 'f', 'f', 'f', 'f', 'f', 'f', 'f', 'c', 'cl','cl','cl'],  // 3
    ['c', 'cl','f', 'f', 'f', 'f', 'f', 'f', 'f', 'cl','cl','cl','cl'],  // 2
];

const GTO_RANGES = {
    rfi: GTO_RFI,
    vs3bet: GTO_VS3BET,
    defend: GTO_BB_DEFENSE
};

const GTO_CLASS_MAP = {
    'rs': 'gto-raise-strong',
    'r':  'gto-raise',
    'rl': 'gto-raise-light',
    'cr': 'gto-call-raise',
    'c':  'gto-call',
    'cl': 'gto-call-light',
    'f':  'gto-fold'
};

const GTO_LEGEND_ITEMS = [
    { cls: 'gto-raise-strong', label: 'Рейз / 4-бет' },
    { cls: 'gto-raise',        label: 'Рейз' },
    { cls: 'gto-raise-light',  label: 'Лёгкий рейз' },
    { cls: 'gto-call-raise',   label: 'Колл / Рейз' },
    { cls: 'gto-call',         label: 'Колл' },
    { cls: 'gto-call-light',   label: 'Лёгкий колл' },
    { cls: 'gto-fold',         label: 'Фолд' }
];

class GTOChart {
    constructor() {
        this.currentRange = 'rfi';
        this.currentHandKey = null; // e.g. { row: 0, col: 1 } for AKs
        this.isOpen = false;

        this.init();
    }

    init() {
        this.renderLegend();
        this.renderTable();
        this.setupEventListeners();
    }

    renderLegend() {
        const legendEl = document.getElementById('gto-legend');
        legendEl.innerHTML = GTO_LEGEND_ITEMS.map(item =>
            `<div class="gto-legend-item">
                <span class="gto-legend-color ${item.cls}"></span>
                <span>${item.label}</span>
            </div>`
        ).join('');
    }

    renderTable() {
        const table = document.getElementById('gto-table');
        const range = GTO_RANGES[this.currentRange];

        let html = '';
        for (let row = 0; row < 13; row++) {
            html += '<tr>';
            for (let col = 0; col < 13; col++) {
                const cellClass = GTO_CLASS_MAP[range[row][col]];
                const label = this.getCellLabel(row, col);
                const isCurrent = this.currentHandKey &&
                    this.currentHandKey.row === row &&
                    this.currentHandKey.col === col;

                html += `<td class="${cellClass}${isCurrent ? ' gto-current' : ''}" data-row="${row}" data-col="${col}">${label}</td>`;
            }
            html += '</tr>';
        }
        table.innerHTML = html;
    }

    getCellLabel(row, col) {
        const r1 = GTO_RANKS[row];
        const r2 = GTO_RANKS[col];

        if (row === col) {
            return r1 + r2; // Pocket pair (AA, KK, etc.)
        } else if (col > row) {
            return r1 + r2 + 's'; // Suited (above diagonal)
        } else {
            return r2 + r1 + 'o'; // Offsuit (below diagonal)
        }
    }

    /**
     * Highlight the player's current hand in the chart.
     * @param {Card[]} holeCards - player's two hole cards
     */
    highlightHand(holeCards) {
        if (!holeCards || holeCards.length < 2) {
            this.currentHandKey = null;
            this.renderTable();
            return;
        }

        const c1 = holeCards[0];
        const c2 = holeCards[1];
        const suited = c1.suit === c2.suit;

        // Map rank to GTO_RANKS index
        const rankToIndex = (rank) => {
            const map = { 'A': 0, 'K': 1, 'Q': 2, 'J': 3, '10': 4, '9': 5, '8': 6, '7': 7, '6': 8, '5': 9, '4': 10, '3': 11, '2': 12 };
            return map[rank];
        };

        let idx1 = rankToIndex(c1.rank);
        let idx2 = rankToIndex(c2.rank);

        // Ensure higher rank comes first
        if (idx1 > idx2) [idx1, idx2] = [idx2, idx1];

        if (idx1 === idx2) {
            // Pocket pair
            this.currentHandKey = { row: idx1, col: idx1 };
        } else if (suited) {
            // Suited: row = higher rank, col = lower rank (above diagonal)
            this.currentHandKey = { row: idx1, col: idx2 };
        } else {
            // Offsuit: row = lower rank, col = higher rank (below diagonal)
            this.currentHandKey = { row: idx2, col: idx1 };
        }

        this.renderTable();
    }

    setupEventListeners() {
        // Position selector
        document.querySelectorAll('.gto-pos-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.gto-pos-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.currentRange = btn.dataset.pos;
                this.renderTable();
            });
        });

        // Toggle button
        const toggleBtn = document.getElementById('gto-btn');
        const panel = document.getElementById('gto-panel');
        const overlay = document.getElementById('gto-overlay');

        toggleBtn.addEventListener('click', () => {
            this.isOpen = !this.isOpen;
            panel.classList.toggle('open', this.isOpen);
            overlay.classList.toggle('open', this.isOpen);
            toggleBtn.classList.toggle('active', this.isOpen);
        });

        // Close button
        document.getElementById('gto-close-btn').addEventListener('click', () => {
            this.close();
        });

        // Overlay click to close
        overlay.addEventListener('click', () => {
            this.close();
        });

        // Keyboard: G to toggle GTO
        document.addEventListener('keydown', (e) => {
            if (e.key.toLowerCase() === 'g' && !e.ctrlKey && !e.metaKey) {
                // Don't toggle if typing in an input
                if (e.target.tagName === 'INPUT') return;
                this.isOpen = !this.isOpen;
                panel.classList.toggle('open', this.isOpen);
                overlay.classList.toggle('open', this.isOpen);
                toggleBtn.classList.toggle('active', this.isOpen);
            }
        });
    }

    close() {
        this.isOpen = false;
        document.getElementById('gto-panel').classList.remove('open');
        document.getElementById('gto-overlay').classList.remove('open');
        document.getElementById('gto-btn').classList.remove('active');
    }
}
