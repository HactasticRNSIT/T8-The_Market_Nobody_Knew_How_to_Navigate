// src/actions/economy.js

import { gameState, cropCatalog, processedCatalog } from '../state.js';
import { logAction } from '../utils/telemetry.js';

export const SEED_CATALOG = Object.fromEntries(
    Object.values(cropCatalog).map(crop => [
        crop.id,
        { cost: crop.seedPrice, validSeasons: crop.validSeasons }
    ])
);

export function clampNumber(value, min, max) {
    if (!Number.isFinite(value)) return min;
    return Math.max(min, Math.min(max, value));
}

export function isValidQuantity(quantity) {
    return typeof quantity === 'number' && Number.isFinite(quantity) && quantity > 0;
}

export function getOrCreateInventoryItem(cropId) {
    let inventoryItem = gameState.harvestedInventory.find(crop => crop.id === cropId);

    if (!inventoryItem) {
        const crop = cropCatalog[cropId];
        const product = processedCatalog[cropId];
        inventoryItem = {
            id: cropId,
            name: crop?.name || product?.name || cropId,
            qty: 0,
            spoilageRate: crop?.spoilageRate ?? product?.spoilageRate ?? 0.05,
            seedPrice: crop?.seedPrice ?? 0,
            seasons: crop?.validSeasons ?? []
        };
        gameState.harvestedInventory.push(inventoryItem);
    }

    gameState.inventory = gameState.harvestedInventory;
    return inventoryItem;
}

export function getCurrentStorageLoad() {
    return gameState.harvestedInventory.reduce((total, item) => total + Math.max(0, Number(item.qty) || 0), 0);
}

export function hasStorageSpace(deltaQuantity) {
    return getCurrentStorageLoad() + deltaQuantity <= gameState.economy.storageLimit;
}

export function processTransaction(amount, type, reason) {
    if (typeof amount !== 'number' || !Number.isFinite(amount)) {
        console.error('[ECONOMY ERROR] Invalid transaction amount');
        return false;
    }

    const roundedAmount = Math.round(amount);

    if (roundedAmount < 0 && gameState.economy.capital < Math.abs(roundedAmount)) {
        console.warn(`[ECONOMY DECLINED] Insufficient funds for: ${reason}`);
        return false;
    }

    gameState.economy.capital += roundedAmount;

    logAction('TRANSACTION', {
        amount: roundedAmount,
        type,
        reason,
        newBalance: gameState.economy.capital
    });

    return true;
}

export function buySeeds(cropId, quantity) {
    if (!isValidQuantity(quantity)) {
        console.warn('[BUY FAILED] Invalid quantity');
        return false;
    }

    const seedInfo = SEED_CATALOG[cropId];
    const currentSeason = gameState.world.season;

    if (!seedInfo) {
        console.error(`[SYSTEM ERROR] ${cropId} not found in seed catalog`);
        return false;
    }

    if (!seedInfo.validSeasons.includes(currentSeason)) {
        console.warn(`[GAME RULE] Cannot plant ${cropId} during ${currentSeason}`);
        return false;
    }

    const totalCost = Math.round(seedInfo.cost * quantity);
    const paymentSuccess = processTransaction(
        -totalCost,
        'SEED_PURCHASE',
        `Bought ${quantity}kg of ${cropId} seeds`
    );

    if (!paymentSuccess) return false;

    const crop = cropCatalog[cropId];
    const plantedCrop = {
        cropId,
        plantedQuantity: quantity,
        turnsGrown: 0,
        requiredTurns: crop.growthTurns,
        seasonPlanted: currentSeason
    };

    gameState.plantedCrops.push(plantedCrop);
    gameState.farm.activeCrops = gameState.plantedCrops;
    gameState.world.currentPhase = 'GROWING';
    gameState.world.phaseIndex = 1;
    adjustSustainability(crop.sustainability);

    logAction('CROP_PLANTED', {
        cropId,
        quantity,
        season: currentSeason
    });

    return true;
}

export function sellCrop(cropId, quantity, priceOverride = null, saleType = 'CROP_SALE') {
    if (!isValidQuantity(quantity)) {
        console.warn('[SELL FAILED] Invalid quantity');
        return false;
    }

    const inventoryItem = gameState.harvestedInventory.find(crop => crop.id === cropId);

    if (!inventoryItem || inventoryItem.qty < quantity) {
        console.warn(`[INVENTORY ERROR] Cannot sell ${quantity}kg of ${cropId}.`);
        return false;
    }

    const currentPrice = priceOverride ?? gameState.economy.marketPrices[cropId];

    if (typeof currentPrice !== 'number' || !Number.isFinite(currentPrice) || currentPrice < 0) {
        console.error(`[MARKET ERROR] Invalid market price for ${cropId}`);
        return false;
    }

    const totalRevenue = Math.round(currentPrice * quantity);
    const success = processTransaction(
        totalRevenue,
        saleType,
        `Sold ${quantity}kg of ${cropId} at ${Math.round(currentPrice)}/kg`
    );

    if (!success) return false;

    inventoryItem.qty -= quantity;

    logAction('INVENTORY_UPDATE', {
        cropId,
        quantityRemoved: quantity,
        totalQuantity: inventoryItem.qty
    });

    return true;
}

export function applySpoilage(weather = gameState.world.weather) {
    let weatherModifier = 1.0;
    if (weather === 'Rainy') weatherModifier = 1.2;
    if (weather === 'Extreme') weatherModifier = 1.5;

    gameState.harvestedInventory.forEach(crop => {
        if (crop.qty <= 0) return;

        let loss = Math.floor(crop.qty * ((crop.spoilageRate || 0) * weatherModifier));
        if (loss > crop.qty) loss = crop.qty;
        if (loss <= 0) return;

        crop.qty -= loss;

        const marketPrice = gameState.economy.marketPrices[crop.id] || 0;
        const economicLoss = Math.round(loss * marketPrice);

        logAction('SPOILAGE', {
            cropId: crop.id,
            quantityLost: loss,
            economicLoss,
            weather,
            remainingQuantity: crop.qty
        });
    });
}

export function adjustReputation(delta) {
    gameState.economy.reputation = clampNumber(gameState.economy.reputation + delta, 0, 100);
    return gameState.economy.reputation;
}

export function adjustSustainability(delta) {
    gameState.economy.sustainabilityScore = clampNumber(gameState.economy.sustainabilityScore + delta, 0, 100);
    return gameState.economy.sustainabilityScore;
}
