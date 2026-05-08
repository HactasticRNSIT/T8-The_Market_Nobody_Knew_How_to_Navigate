// src/app.js — Retro RPG Glue Layer
// Wires the 16-bit UI to every backend module.
// DOES NOT modify any backend logic.

import { gameState, cropCatalog } from './state.js';
import { loadGame, clearSave } from './utils/storage.js';
import { nextTurn } from './engine/timeEngine.js';
import { getLatestReport } from './engine/reportEngine.js';
import {
    buySeeds,
    sellProduce,
    processGoods,
    transportGoods,
    getBestSellingDecision,
    shouldProcessGoods
} from './actions/playerChoice.js';
import { processTransaction } from './actions/economy.js';

// ═══════════════════════════════════════════
// CONSTANTS & MAPS
// ═══════════════════════════════════════════

const CROP_EMOJI = {
    cabbage: '🥬', tomato: '🍅', pumpkin: '🎃',
    wheat: '🌾', rice: '🍚', tomato_puree: '🫙'
};
const CROP_NAME = {
    cabbage: 'Cabbage', tomato: 'Tomato', pumpkin: 'Pumpkin',
    wheat: 'Wheat', rice: 'Rice', tomato_puree: 'Tomato Puree'
};
const SEASON_EMOJI = { Spring: '🌱', Monsoon: '🌧️', Winter: '❄️' };
const WEATHER_EMOJI = { Sunny: '☀️', Rainy: '🌧️', Extreme: '🌪️' };

const SEED_CATALOG = Object.fromEntries(
    Object.values(cropCatalog).map(crop => [
        crop.id,
        { cost: crop.seedPrice, validSeasons: crop.validSeasons }
    ])
);

const RANDOM_EVENTS = [
    { icon: '🐛', text: 'Pest Attack! Bugs devour your fields. Pay 300G for pesticide?',
      yesCost: 300, yesText: 'Buy Pesticide (300G)', noText: 'Ignore', noEffect: 'spoil' },
    { icon: '🌊', text: 'Flash Flood! Your warehouse is threatened. Pay 500G to sandbag?',
      yesCost: 500, yesText: 'Sandbag (500G)', noText: 'Risk It', noEffect: 'spoil' },
    { icon: '🎪', text: 'Village Festival! Tourists want to buy. Prices spike temporarily!',
      yesCost: 0, yesText: 'Celebrate!', noText: null, noEffect: null, isGood: true },
    { icon: '🐂', text: 'Your bullock is sick! Pay 200G for the vet or lose transport.',
      yesCost: 200, yesText: 'Call Vet (200G)', noText: 'Skip', noEffect: null },
    { icon: '🌈', text: 'Perfect weather! Your crops thrive. Spoilage reduced this turn.',
      yesCost: 0, yesText: 'Wonderful!', noText: null, noEffect: null, isGood: true },
    { icon: '🏦', text: 'Tax collector arrives! Pay 400G in seasonal taxes.',
      yesCost: 400, yesText: 'Pay Tax (400G)', noText: 'Evade (risky)', noEffect: 'fine' }
];

// ═══════════════════════════════════════════
// DOM CACHE
// ═══════════════════════════════════════════

const $ = id => document.getElementById(id);
const DOM = {
    startScreen: $('start-screen'),
    hubScreen: $('hub-screen'),
    capital: $('ui-capital'),
    season: $('ui-season'),
    seasonIcon: $('ui-season-icon'),
    weather: $('ui-weather'),
    weatherIcon: $('ui-weather-icon'),
    turn: $('ui-turn'),
    storage: $('ui-storage'),
    storageLabel: $('ui-storage-label'),
    storageFill: $('ui-storage-fill'),
    shopList: $('shop-list'),
    shopSeasonNote: $('shop-season-note'),
    invList: $('inv-list'),
    marketPrices: $('market-prices'),
    sellSelect: $('sell-crop-select'),
    transportSelect: $('transport-crop-select'),
    processQty: $('process-qty'),
    processInfo: $('process-info'),
    sellQty: $('sell-qty'),
    transportQty: $('transport-qty'),
    transportDistance: $('transport-distance'),
    transportMode: $('transport-mode'),
    eventIcon: $('event-icon'),
    eventText: $('event-text'),
    eventActions: $('event-actions'),
    nudgeBanner: $('nudge-banner'),
    nudgeText: $('nudge-text'),
};

// ═══════════════════════════════════════════
// SCREEN MANAGEMENT
// ═══════════════════════════════════════════

function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    $(screenId).classList.add('active');
}

function openModal(modalId) {
    $(modalId).classList.add('active');
}
function closeModal(modalId) {
    $(modalId).classList.remove('active');
}

// ═══════════════════════════════════════════
// NUDGE SYSTEM (Client-side advisor using backend exports)
// ═══════════════════════════════════════════

function getContextualNudges() {
    const nudges = [];
    const season = gameState.world.season;
    const capital = gameState.economy.capital;

    // Season-based seed buying tips
    for (const [cropId, info] of Object.entries(SEED_CATALOG)) {
        if (info.validSeasons.includes(season)) {
            const crop = gameState.inventory.find(c => c.id === cropId);
            const planted = gameState.plantedCrops.some(plot => plot.cropId === cropId);
            if ((!crop || crop.qty === 0) && !planted) {
                nudges.push(`${SEASON_EMOJI[season]} It's ${season}! Perfect time to buy ${cropLabel(cropId)} seeds (${info.cost}G/kg).`);
            }
        }
    }

    // Sell advice using backend getBestSellingDecision
    const stockedCrops = gameState.inventory.filter(c => c.qty > 0);
    for (const crop of stockedCrops) {
        try {
            const advice = getBestSellingDecision(crop.id);
            if (typeof advice === 'object' && advice.decision === 'SELL_NOW') {
                nudges.push(`📉 Consider selling ${CROP_NAME[crop.id] || crop.id} now at ${advice.currentPrice}G — prices may drop!`);
            } else if (typeof advice === 'object' && advice.decision === 'WAIT_FOR_BETTER_PRICE') {
                nudges.push(`📈 Hold ${CROP_NAME[crop.id] || crop.id}! Future price ~${Math.round(advice.expectedFuturePrice)}G vs current ${advice.currentPrice}G.`);
            }
        } catch(e) { /* skip */ }
    }

    // Processing advice using backend shouldProcessGoods
    const tomato = gameState.inventory.find(c => c.id === 'tomato');
    if (tomato && tomato.qty >= 20) {
        try {
            const proc = shouldProcessGoods('tomato', tomato.qty);
            if (proc && proc.shouldProcess) {
                nudges.push(`🏭 Processing ${tomato.qty}kg Tomatoes → Puree would earn ${Math.round(proc.finalProfit)}G vs ${Math.round(proc.rawRevenue)}G raw!`);
            }
        } catch(e) { /* skip */ }
    }

    // Low capital warning
    if (capital < 500) {
        nudges.push('⚠️ Low gold! Sell some crops before you run out of operating capital.');
    }

    // Storage warning
    const totalStorage = gameState.inventory.reduce((s, c) => s + c.qty, 0);
    if (totalStorage > gameState.economy.maxStorage * 0.8) {
        nudges.push('📦 Warehouse nearly full! Sell or process goods to free space.');
    }

    return nudges;
}

let nudgeTimeout = null;
function showNudge(text) {
    DOM.nudgeText.textContent = text;
    DOM.nudgeBanner.classList.add('show');
    clearTimeout(nudgeTimeout);
    nudgeTimeout = setTimeout(() => DOM.nudgeBanner.classList.remove('show'), 6000);
}

function triggerNudgeCheck() {
    const nudges = getContextualNudges();
    if (nudges.length > 0) {
        const pick = nudges[Math.floor(Math.random() * nudges.length)];
        setTimeout(() => showNudge(pick), 600);
    }
}

function ensureReportModal() {
    let modal = $('modal-report');

    if (modal) {
        return modal;
    }

    modal = document.createElement('div');
    modal.id = 'modal-report';
    modal.className = 'modal-overlay';
    modal.innerHTML = `
        <div class="modal-box">
            <div class="modal-header">
                <span>End of Season Report</span>
                <button class="modal-close" data-close="modal-report">x</button>
            </div>
            <div class="modal-body" id="report-body"></div>
        </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector('.modal-close').addEventListener('click', () => closeModal('modal-report'));
    modal.addEventListener('click', event => {
        if (event.target === modal) {
            closeModal('modal-report');
        }
    });

    return modal;
}

function renderEndSeasonReport(report) {
    if (!report) return;

    const modal = ensureReportModal();
    const body = modal.querySelector('#report-body');
    const bestCrop = report.economic.bestSellingCrop
        ? `${report.economic.bestSellingCrop.cropId} (${report.economic.bestSellingCrop.revenue}G)`
        : 'No crop sales';

    body.innerHTML = `
        <div class="action-section">
            <div class="action-section__title">Turn Summary</div>
            <p>Turn ${report.turn} - ${report.seasonCompleted}</p>
            <p>Weather: ${report.weather}</p>
        </div>
        <div class="action-section">
            <div class="action-section__title">Economic Summary</div>
            <p>Starting Capital: ${formatG(report.economic.startingCapital)}</p>
            <p>Ending Capital: ${formatG(report.economic.endingCapital)}</p>
            <p>Profit/Loss: ${formatG(report.economic.profitLoss)}</p>
            <p>Best Crop: ${bestCrop}</p>
            <p>Storage Losses: ${report.economic.storageLosses} kg</p>
            <p>Transport Expenses: ${formatG(report.economic.transportExpenses)}</p>
        </div>
        <div class="action-section">
            <div class="action-section__title">Gameplay Analysis</div>
            <p>Negotiations: ${report.gameplay.successfulNegotiations}/${report.gameplay.negotiationAttempts}</p>
            <p>Market Decisions: ${report.gameplay.marketDecisions}</p>
            <p>SHG/Cooperative Uses: ${report.gameplay.shgUsage}</p>
            <p>Risk Events Faced: ${report.gameplay.eventsFaced}</p>
        </div>
        <div class="action-section">
            <div class="action-section__title">Learning Insights</div>
            ${report.insights.map(insight => `<p>${insight}</p>`).join('')}
            <p>Sustainability Score: ${report.sustainabilityScore}/100</p>
        </div>
    `;

    openModal('modal-report');
}

// ═══════════════════════════════════════════
// UI RENDERING
// ═══════════════════════════════════════════

function formatG(n) { return n.toLocaleString('en-IN') + ' G'; }
function cropLabel(id) { return cropCatalog[id]?.name || CROP_NAME[id] || id; }

function updateHUD() {
    const w = gameState.world;
    const e = gameState.economy;
    DOM.capital.textContent = formatG(e.capital);
    DOM.season.textContent = w.season;
    DOM.seasonIcon.textContent = SEASON_EMOJI[w.season] || '🌍';
    DOM.weather.textContent = w.weather;
    DOM.weatherIcon.textContent = WEATHER_EMOJI[w.weather] || '🌤️';
    DOM.turn.textContent = w.currentTurn;
    const nextTurnButton = $('btn-next-turn');
    if (nextTurnButton) {
        nextTurnButton.textContent = w.currentPhase === 'MARKET'
            ? 'End Turn'
            : 'Advance Phase';
    }
    const total = gameState.inventory.reduce((s, c) => s + c.qty, 0);
    DOM.storage.textContent = `${total}/${e.maxStorage}`;
}

function renderShop() {
    const season = gameState.world.season;
    DOM.shopSeasonNote.textContent = `Current Season: ${SEASON_EMOJI[season] || ''} ${season}`;
    let html = '';
    for (const [id, info] of Object.entries(SEED_CATALOG)) {
        const avail = info.validSeasons.includes(season);
        const emoji = CROP_EMOJI[id] || '🌱';
        html += `<div class="shop-item" style="opacity:${avail ? 1 : 0.4}">
            <div class="shop-item__info">
                <span class="shop-item__emoji">${emoji}</span>
                <div>
                    <div class="shop-item__name">${cropLabel(id)}</div>
                    <div class="shop-item__cost">${info.cost}G / kg ${avail ? '' : '(Not in season)'}</div>
                </div>
            </div>
            <div class="qty-row">
                <input type="number" class="pixel-input" id="shop-qty-${id}" value="50" min="1" ${avail ? '' : 'disabled'}>
                <button class="wood-btn wood-btn--sm" data-buy="${id}" ${avail ? '' : 'disabled'}>Buy</button>
            </div>
        </div>`;
    }
    DOM.shopList.innerHTML = html;

    // Attach buy handlers
    DOM.shopList.querySelectorAll('[data-buy]').forEach(btn => {
        btn.addEventListener('click', () => {
            const cropId = btn.dataset.buy;
            const qty = parseInt($(`shop-qty-${cropId}`).value, 10);
            handleBuy(cropId, qty);
        });
    });
}

function renderInventory() {
    let html = '';
    const items = gameState.inventory;
    if (items.length === 0 || items.every(c => c.qty === 0)) {
        html = '<div style="font-family:var(--font-pixel);font-size:0.45rem;color:var(--wood-med);text-align:center;padding:20px;">Warehouse empty!</div>';
    } else {
        items.forEach(item => {
            if (item.qty <= 0 && !['cabbage','tomato','pumpkin','wheat'].includes(item.id)) return;
            const emoji = CROP_EMOJI[item.id] || '📦';
            html += `<div class="inv-item">
                <div class="inv-item__info">
                    <span class="inv-item__emoji">${emoji}</span>
                    <span class="inv-item__name">${cropLabel(item.id) || item.name || item.id}</span>
                </div>
                <span style="font-family:var(--font-pixel);font-size:0.55rem;">${item.qty} kg</span>
            </div>`;
        });
    }
    DOM.invList.innerHTML = html;

    // Storage bar
    const total = gameState.inventory.reduce((s, c) => s + c.qty, 0);
    const max = gameState.economy.maxStorage;
    const pct = Math.min((total / max) * 100, 100);
    DOM.storageLabel.textContent = `${total} / ${max} kg`;
    DOM.storageFill.style.width = `${pct}%`;
    DOM.storageFill.className = `storage-fill${pct > 80 ? ' storage-fill--warn' : ''}`;
}

function renderMarket() {
    const prices = gameState.economy.marketPrices;
    let html = '';
    for (const [id, price] of Object.entries(prices)) {
        const emoji = CROP_EMOJI[id] || '📦';
        html += `<div class="market-row">
            <div class="market-row__info">
                <span class="market-row__emoji">${emoji}</span>
                <span class="market-row__name">${cropLabel(id)}</span>
            </div>
            <span class="market-row__price">${price} G/kg</span>
        </div>`;
    }
    DOM.marketPrices.innerHTML = html;

    // Populate sell/transport dropdowns
    const stockOpts = gameState.inventory
        .filter(c => c.qty > 0)
        .map(c => `<option value="${c.id}">${CROP_EMOJI[c.id] || '📦'} ${cropLabel(c.id)} (${c.qty}kg)</option>`)
        .join('');
    const emptyOpt = '<option value="">No stock</option>';
    DOM.sellSelect.innerHTML = stockOpts || emptyOpt;
    DOM.transportSelect.innerHTML = stockOpts || emptyOpt;
}

// ═══════════════════════════════════════════
// ACTION HANDLERS
// ═══════════════════════════════════════════

function handleBuy(cropId, qty) {
    if (!cropId || isNaN(qty) || qty <= 0) { showNudge('⚠️ Enter a valid quantity!'); return; }
    const result = buySeeds(cropId, qty);
    if (typeof result === 'string' && result.toLowerCase().includes('successfully')) {
        showNudge(`✅ Planted ${qty}kg of ${cropLabel(cropId)}!`);
    } else {
        const msg = typeof result === 'string' ? result : 'Purchase failed — check season, funds, or storage.';
        showNudge(`❌ ${msg}`);
    }
    updateAll();
}

function handleSell() {
    const cropId = DOM.sellSelect.value;
    const qty = parseInt(DOM.sellQty.value, 10);
    if (!cropId || isNaN(qty) || qty <= 0) { showNudge('⚠️ Select crop and quantity!'); return; }
    const result = sellProduce(cropId, qty);
    if (typeof result === 'string' && result.toLowerCase().includes('successfully')) {
        const price = gameState.economy.marketPrices[cropId] || 0;
        showNudge(`✅ Sold ${qty}kg ${cropLabel(cropId)} for ${price * qty}G!`);
    } else {
        showNudge(`❌ ${typeof result === 'string' ? result : 'Sale failed.'}`);
    }
    updateAll();
}

function handleProcess() {
    const qty = parseInt(DOM.processQty.value, 10);
    if (isNaN(qty) || qty <= 0) { showNudge('⚠️ Enter tomato quantity!'); return; }
    const result = processGoods('tomato', qty);
    if (typeof result === 'string' && result.toLowerCase().includes('processed')) {
        const out = Math.floor(qty * 0.6);
        showNudge(`✅ Processed ${qty}kg Tomatoes → ${out}kg Puree!`);
        DOM.processInfo.textContent = `Output: ${out}kg Tomato Puree`;
    } else {
        showNudge(`❌ ${typeof result === 'string' ? result : 'Processing failed.'}`);
    }
    updateAll();
}

function handleTransport() {
    const cropId = DOM.transportSelect.value;
    const qty = parseInt(DOM.transportQty.value, 10);
    const dist = parseInt(DOM.transportDistance.value, 10);
    const mode = DOM.transportMode.value;
    if (!cropId || isNaN(qty) || qty <= 0 || isNaN(dist) || dist <= 0) {
        showNudge('⚠️ Fill in all transport fields!'); return;
    }
    const result = transportGoods(cropId, qty, dist, mode);
    if (typeof result === 'string' && result.toLowerCase().includes('successful')) {
        showNudge(`✅ Shipped ${qty}kg ${cropLabel(cropId)} via ${mode.replace('_', ' ')}!`);
    } else {
        showNudge(`❌ ${typeof result === 'string' ? result : 'Transport failed.'}`);
    }
    updateAll();
}

// ═══════════════════════════════════════════
// RANDOM EVENT SYSTEM
// ═══════════════════════════════════════════

function triggerRandomEvent() {
    // 40% chance of event each turn
    if (Math.random() > 0.4) return;

    const evt = RANDOM_EVENTS[Math.floor(Math.random() * RANDOM_EVENTS.length)];
    DOM.eventIcon.textContent = evt.icon;
    DOM.eventText.textContent = evt.text;

    let html = '';
    html += `<button class="wood-btn wood-btn--sm" id="evt-yes">${evt.yesText}</button>`;
    if (evt.noText) {
        html += `<button class="wood-btn wood-btn--red wood-btn--sm" id="evt-no">${evt.noText}</button>`;
    }
    DOM.eventActions.innerHTML = html;
    openModal('modal-event');

    $('evt-yes').addEventListener('click', () => {
        if (evt.yesCost > 0) {
            if (gameState.economy.capital >= evt.yesCost) {
                processTransaction(-evt.yesCost, 'EVENT_COST', evt.text);
                showNudge(`💸 Paid ${evt.yesCost}G — crisis averted!`);
            } else {
                showNudge('❌ Not enough gold!');
            }
        } else {
            showNudge(evt.isGood ? '🌈 Lucky break!' : '✅ Done!');
        }
        closeModal('modal-event');
        updateAll();
    });

    const noBtn = $('evt-no');
    if (noBtn) {
        noBtn.addEventListener('click', () => {
            if (evt.noEffect === 'spoil') {
                // Extra spoilage — lose 10% of all stock
                gameState.inventory.forEach(c => {
                    const loss = Math.floor(c.qty * 0.10);
                    c.qty = Math.max(0, c.qty - loss);
                });
                showNudge('🦠 Crops damaged! 10% stock lost.');
            } else if (evt.noEffect === 'fine') {
                const fine = 600;
                processTransaction(-Math.min(fine, gameState.economy.capital), 'EVENT_FINE', evt.text);
                showNudge(`⚖️ Caught evading! Fined ${fine}G.`);
            } else {
                showNudge('😬 Ignored the event...');
            }
            closeModal('modal-event');
            updateAll();
        });
    }
}

// ═══════════════════════════════════════════
// TURN MANAGEMENT
// ═══════════════════════════════════════════

function handleNextTurn() {
    const prevSeason = gameState.world.season;
    const prevTurn = gameState.world.currentTurn;
    const prevPhase = gameState.world.currentPhase;
    nextTurn();
    const newSeason = gameState.world.season;
    const newTurn = gameState.world.currentTurn;
    const newPhase = gameState.world.currentPhase;

    console.log(`[APP] UI sync | Turn ${prevTurn} -> ${newTurn} | ${prevSeason} -> ${newSeason} | ${prevPhase} -> ${newPhase}`);

    if (prevSeason !== newSeason) {
        showNudge(`🌍 Season changed: ${prevSeason} → ${SEASON_EMOJI[newSeason]} ${newSeason}!`);
    }

    updateAll();
    if (prevPhase === 'MARKET' && newTurn > prevTurn) {
        renderEndSeasonReport(getLatestReport());
    }
    triggerRandomEvent();

    // Delayed nudge check
    setTimeout(triggerNudgeCheck, 1500);
}

// ═══════════════════════════════════════════
// MASTER UPDATE
// ═══════════════════════════════════════════

function updateAll() {
    updateHUD();
    renderShop();
    renderInventory();
    renderMarket();
}

// ═══════════════════════════════════════════
// INIT & BOOT
// ═══════════════════════════════════════════

function init() {
    if ('serviceWorker' in navigator) {
        const swPath = window.location.pathname.includes('/public/')
            ? './sw.js'
            : './service-worker.js';

        navigator.serviceWorker.register(swPath).catch(error => {
            console.warn('[APP] Service worker registration skipped:', error);
        });
    }

    // Step 1: Start screen → Hub transition
    $('btn-start').addEventListener('click', () => {
        loadGame();
        showScreen('hub-screen');
        updateAll();
        setTimeout(triggerNudgeCheck, 800);
    });

    // Nav buttons
    $('btn-shop').addEventListener('click', () => { renderShop(); openModal('modal-shop'); });
    $('btn-crops').addEventListener('click', () => { openModal('modal-crops'); });
    $('btn-inventory').addEventListener('click', () => { renderInventory(); openModal('modal-inventory'); });
    $('btn-market').addEventListener('click', () => { renderMarket(); openModal('modal-market'); });

    // Action buttons
    $('btn-sell').addEventListener('click', handleSell);
    $('btn-process').addEventListener('click', handleProcess);
    $('btn-transport').addEventListener('click', handleTransport);
    $('btn-next-turn').addEventListener('click', handleNextTurn);

    $('btn-reset-game').addEventListener('click', () => {
        if (confirm('🗑️ Wipe all save data and restart?')) {
            clearSave();
            location.reload();
        }
    });

    // Modal close buttons
    document.querySelectorAll('.modal-close').forEach(btn => {
        btn.addEventListener('click', () => closeModal(btn.dataset.close));
    });

    // Click outside modal to close
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) overlay.classList.remove('active');
        });
    });

    // Nudge close
    $('nudge-close').addEventListener('click', () => DOM.nudgeBanner.classList.remove('show'));

    console.log('[APP] Gram Meadows Retro UI booted.');
}

window.addEventListener('DOMContentLoaded', init);

