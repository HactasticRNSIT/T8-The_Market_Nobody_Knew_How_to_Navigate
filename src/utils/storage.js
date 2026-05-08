// src/utils/storage.js

import { gameState, cropCatalog, processedCatalog } from '../state.js';

const SAVE_KEY = 'ruralMarketSim_SaveData';

function ensureRuntimeShape() {
    gameState.economy.storageLimit = Number.isFinite(gameState.economy.storageLimit)
        ? gameState.economy.storageLimit
        : gameState.economy.maxStorage || 1000;
    gameState.economy.maxStorage = gameState.economy.storageLimit;
    gameState.economy.reputation = Number.isFinite(gameState.economy.reputation)
        ? gameState.economy.reputation
        : 50;
    gameState.economy.sustainabilityScore = Number.isFinite(gameState.economy.sustainabilityScore)
        ? gameState.economy.sustainabilityScore
        : 50;
    gameState.economy.transportCostMultiplier = Number.isFinite(gameState.economy.transportCostMultiplier)
        ? gameState.economy.transportCostMultiplier
        : 1;
    gameState.economy.marketModifiers = gameState.economy.marketModifiers || {};

    Object.values(cropCatalog).forEach(crop => {
        if (gameState.economy.marketPrices[crop.id] === undefined) {
            gameState.economy.marketPrices[crop.id] = crop.basePrice;
        }

        let item = gameState.harvestedInventory.find(entry => entry.id === crop.id);
        if (!item) {
            item = {
                id: crop.id,
                name: crop.name,
                qty: 0,
                spoilageRate: crop.spoilageRate,
                seedPrice: crop.seedPrice,
                seasons: crop.validSeasons
            };
            gameState.harvestedInventory.push(item);
        }
    });

    Object.values(processedCatalog).forEach(product => {
        if (gameState.economy.marketPrices[product.id] === undefined) {
            gameState.economy.marketPrices[product.id] = product.basePrice;
        }
    });

    gameState.farm = gameState.farm || { activeCrops: [], lastHarvest: [] };
    gameState.plantedCrops = Array.isArray(gameState.plantedCrops) ? gameState.plantedCrops : gameState.farm.activeCrops || [];
    gameState.harvestedInventory = Array.isArray(gameState.harvestedInventory) ? gameState.harvestedInventory : gameState.inventory || [];
    gameState.inventory = gameState.harvestedInventory;
    gameState.farm.activeCrops = gameState.plantedCrops;
    gameState.farm.lastHarvest = Array.isArray(gameState.farm.lastHarvest) ? gameState.farm.lastHarvest : [];
    gameState.reports = Array.isArray(gameState.reports) ? gameState.reports : [];

    gameState.world.phaseIndex = Number.isInteger(gameState.world.phaseIndex) ? gameState.world.phaseIndex : 0;
    gameState.world.currentPhase = (gameState.world.currentPhase || 'SOWING').toUpperCase();
    gameState.world.currentSeason = gameState.world.currentSeason || gameState.world.season || 'Spring';
    if (!['Spring', 'Monsoon', 'Winter'].includes(gameState.world.currentSeason)) {
        gameState.world.currentSeason = 'Spring';
    }
    gameState.world.season = gameState.world.currentSeason;
    gameState.world.turnStartCapital = Number.isFinite(gameState.world.turnStartCapital)
        ? gameState.world.turnStartCapital
        : gameState.economy.capital;
    gameState.world.lastReport = gameState.world.lastReport || null;
    gameState.world.lastNudges = Array.isArray(gameState.world.lastNudges) ? gameState.world.lastNudges : [];
    gameState.world.pendingEvent = gameState.world.pendingEvent || null;
    gameState.world.lastEvent = gameState.world.lastEvent || null;
}

export function saveGame() {
    try {
        if (typeof localStorage === 'undefined') {
            return false;
        }

        const serializedState = JSON.stringify(gameState);
        localStorage.setItem(SAVE_KEY, serializedState);
        console.log('[STORAGE] Game saved successfully.');
        return true;
    } catch (error) {
        console.error('[STORAGE ERROR] Failed to save game to localStorage:', error);
        return false;
    }
}

export function loadGame() {
    try {
        if (typeof localStorage === 'undefined') {
            ensureRuntimeShape();
            return false;
        }

        const savedDataString = localStorage.getItem(SAVE_KEY);

        if (savedDataString) {
            const parsedData = JSON.parse(savedDataString);

            Object.assign(gameState.economy, parsedData.economy || {});
            Object.assign(gameState.world, parsedData.world || {});
            Object.assign(gameState.farm, parsedData.farm || {});

            gameState.harvestedInventory.length = 0;
            (parsedData.harvestedInventory || parsedData.inventory || []).forEach(item => gameState.harvestedInventory.push(item));

            gameState.plantedCrops.length = 0;
            (parsedData.plantedCrops || parsedData.farm?.activeCrops || []).forEach(plot => gameState.plantedCrops.push(plot));

            gameState.telemetry.length = 0;
            (parsedData.telemetry || []).forEach(log => gameState.telemetry.push(log));

            gameState.reports.length = 0;
            (parsedData.reports || []).forEach(report => gameState.reports.push(report));

            ensureRuntimeShape();
            console.log('[STORAGE] Game loaded successfully.', gameState);
            return true;
        }

        ensureRuntimeShape();
        console.log('[STORAGE] No save file found. Starting a fresh game.');
        return false;
    } catch (error) {
        console.error('[STORAGE ERROR] Failed to parse or load save data:', error);
        ensureRuntimeShape();
        return false;
    }
}

export function clearSave() {
    try {
        if (typeof localStorage === 'undefined') {
            return false;
        }

        localStorage.removeItem(SAVE_KEY);
        console.log('[STORAGE] Save file wiped.');
        return true;
    } catch (error) {
        console.error('[STORAGE ERROR] Failed to clear save data:', error);
        return false;
    }
}
