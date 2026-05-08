// src/engine/cropEngine.js

import { gameState, cropCatalog } from '../state.js';
import {
    getOrCreateInventoryItem,
    isValidQuantity,
    buySeeds as buyAndPlantSeeds,
    syncInventory
} from '../actions/economy.js';
import { logAction } from '../utils/telemetry.js';

export function plantCrop(cropId, quantity) {
    if (!isValidQuantity(quantity)) {
        return false;
    }

    return buyAndPlantSeeds(cropId, quantity);
}

// Fix 4: Decrement growthRemaining instead of incrementing turnsGrown
export function progressCropGrowth() {
    gameState.plantedCrops.forEach(plot => {
        plot.growthRemaining = Math.max(0, plot.growthRemaining - 1);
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

// Fix 4: Use growthRemaining <= 0 for readiness, plot.quantity for yield
export function harvestReadyCrops() {
    const ready = gameState.plantedCrops.filter(plot => plot.growthRemaining <= 0);
    const remaining = gameState.plantedCrops.filter(plot => plot.growthRemaining > 0);
    const harvests = [];

    ready.forEach(plot => {
        const crop = cropCatalog[plot.cropId];
        if (!crop) return;

        const yieldQty = Math.max(
            1,
            Math.floor(plot.quantity * crop.yieldMultiplier * getWeatherYieldModifier())
        );
        const inventoryItem = getOrCreateInventoryItem(plot.cropId);
        inventoryItem.qty += yieldQty;

        harvests.push({
            cropId: plot.cropId,
            plantedQuantity: plot.quantity,
            harvestedQuantity: yieldQty
        });
    });

    gameState.plantedCrops.length = 0;
    remaining.forEach(plot => gameState.plantedCrops.push(plot));
    gameState.farm.activeCrops = gameState.plantedCrops;
    gameState.farm.lastHarvest = harvests;

    if (harvests.length > 0) {
        // Fix 3: Sync inventory after harvest mutations
        syncInventory();
        logAction('HARVEST', { harvests });
    }

    gameState.world.yieldModifier = 1.0;

    return harvests;
}

// Fix 4: Use growthRemaining for readiness check
export function getReadyHarvests() {
    return gameState.plantedCrops.filter(plot => plot.growthRemaining <= 0);
}
