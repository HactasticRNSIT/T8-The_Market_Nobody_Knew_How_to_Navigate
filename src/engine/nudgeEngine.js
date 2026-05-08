// src/engine/nudgeEngine.js

import { gameState, cropCatalog } from '../state.js';
import { getCurrentStorageLoad } from '../actions/economy.js';
import { getMarketOptions } from './marketEngine.js';
import { getLearningFeedback } from '../utils/telemetry.js';

export function getContextualNudges() {
    const nudges = [];
    const season = gameState.world.season;
    const phase = gameState.world.currentPhase;
    const storageLoad = getCurrentStorageLoad();

    if (phase === 'SOWING') {
        Object.values(cropCatalog).forEach(crop => {
            if (crop.validSeasons.includes(season)) {
                nudges.push(`${season}: ${crop.name} is in season. Wrong-season purchases will fail.`);
            }
        });
    }

    if (gameState.world.weather === 'Rainy') {
        nudges.push('High humidity may spoil stored crops next turn.');
    }

    if (gameState.world.weather === 'Extreme') {
        nudges.push('Extreme weather raises scarcity prices but can reduce yield and increase spoilage.');
    }

    if (storageLoad > gameState.economy.storageLimit * 0.8) {
        nudges.push('Storage is nearly full. Sell, process, or avoid overbuying seeds.');
    }

    if (gameState.economy.capital < 500) {
        nudges.push('Capital is low. Middleman sales reduce price but provide quick cash.');
    }

    const stocked = gameState.inventory.find(item => item.qty > 0);
    if (stocked) {
        const options = getMarketOptions(stocked.id).filter(option => option.price !== null);
        const best = options.sort((a, b) => b.price - a.price)[0];
        if (best) {
            nudges.push(`Best visible ${stocked.id} rate: ${best.label} at ${best.price}/kg.`);
        }
    }

    nudges.push(getLearningFeedback());

    gameState.world.lastNudges = nudges.slice(0, 4);
    return gameState.world.lastNudges;
}
