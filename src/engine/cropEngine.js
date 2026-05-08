// src/engine/cropEngine.js

import { gameState, cropCatalog } from '../state.js';
import {
    getOrCreateInventoryItem,
    isValidQuantity,
    buySeeds as buyAndPlantSeeds
} from '../actions/economy.js';
import { logAction } from '../utils/telemetry.js';

export function plantCrop(cropId, quantity) {
    if (!isValidQuantity(quantity)) {
        return false;
    }

    return buyAndPlantSeeds(cropId, quantity);
}

export function progressCropGrowth() {
    gameState.plantedCrops.forEach(plot => {
        plot.turnsGrown += 1;
    });

    logAction('CROP_GROWTH', {
        activeCrops: gameState.plantedCrops.map(plot => ({ ...plot }))
    });

    return gameState.plantedCrops;
}

function getWeatherYieldModifier() {
    const eventModifier = Number.isFinite(gameState.world.yieldModifier)
        ? gameState.world.yieldModifier
        : 1.0;

    if (gameState.world.weather === 'Rainy') return 1.05 * eventModifier;
    if (gameState.world.weather === 'Extreme') return 0.75 * eventModifier;
    return eventModifier;
}

export function harvestReadyCrops() {
    const ready = gameState.plantedCrops.filter(plot => plot.turnsGrown >= plot.requiredTurns);
    const remaining = gameState.plantedCrops.filter(plot => plot.turnsGrown < plot.requiredTurns);
    const harvests = [];

    ready.forEach(plot => {
        const crop = cropCatalog[plot.cropId];
        if (!crop) return;

        const yieldQty = Math.max(
            1,
            Math.floor(plot.plantedQuantity * crop.yieldMultiplier * getWeatherYieldModifier())
        );
        const inventoryItem = getOrCreateInventoryItem(plot.cropId);
        inventoryItem.qty += yieldQty;

        harvests.push({
            cropId: plot.cropId,
            plantedQuantity: plot.plantedQuantity,
            harvestedQuantity: yieldQty
        });
    });

    gameState.plantedCrops.length = 0;
    remaining.forEach(plot => gameState.plantedCrops.push(plot));
    gameState.farm.activeCrops = gameState.plantedCrops;
    gameState.farm.lastHarvest = harvests;

    if (harvests.length > 0) {
        logAction('HARVEST', { harvests });
    }

    gameState.world.yieldModifier = 1.0;

    return harvests;
}

export function getReadyHarvests() {
    return gameState.plantedCrops.filter(plot => plot.turnsGrown >= plot.requiredTurns);
}
