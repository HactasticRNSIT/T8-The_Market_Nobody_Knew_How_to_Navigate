// src/engine/marketEngine.js

import { gameState, cropCatalog, processedCatalog } from '../state.js';
import { sellCrop, isValidQuantity, adjustReputation } from '../actions/economy.js';
import { logAction } from '../utils/telemetry.js';

const BASE_PRICES = {
    ...Object.fromEntries(Object.values(cropCatalog).map(crop => [crop.id, crop.basePrice])),
    ...Object.fromEntries(Object.values(processedCatalog).map(product => [product.id, product.basePrice]))
};

const MARKET_CHANNELS = {
    local: { multiplier: 1.0, reputation: 0, label: 'Local market' },
    middleman: { multiplier: 0.85, reputation: -1, label: 'Middleman' },
    city: { multiplier: 1.25, reputation: 1, label: 'City market' },
    shg: { multiplier: 1.12, reputation: 2, label: 'SHG collective' }
};

function getSeasonModifier(cropId, season) {
    const crop = cropCatalog[cropId];
    if (!crop) return 1.0;

    if (crop.validSeasons.includes(season)) {
        return 0.85;
    }

    if (season === 'Winter' && cropId === 'tomato') return 1.35;
    if (season === 'Monsoon' && cropId === 'wheat') return 1.30;
    if (season === 'Spring' && cropId === 'rice') return 1.25;

    return 1.05;
}

function getWeatherModifier(weather) {
    if (weather === 'Rainy') return 1.12;
    if (weather === 'Extreme') return 1.35;
    return 1.0;
}

function getDemandModifier(cropId) {
    return gameState.economy.marketModifiers[cropId] || 1.0;
}

export function updateMarketPrices() {
    const season = gameState.world.season;
    const weather = gameState.world.weather;

    Object.entries(BASE_PRICES).forEach(([cropId, base]) => {
        const seasonModifier = processedCatalog[cropId] ? 1.0 : getSeasonModifier(cropId, season);
        const weatherModifier = processedCatalog[cropId] ? 1.0 : getWeatherModifier(weather);
        const demandModifier = getDemandModifier(cropId);
        const volatility = 0.95 + Math.random() * 0.1;

        gameState.economy.marketPrices[cropId] = Math.max(
            1,
            Math.round(base * seasonModifier * weatherModifier * demandModifier * volatility)
        );
    });

    gameState.economy.marketModifiers = {};

    logAction('MARKET_UPDATE', {
        season,
        weather,
        prices: { ...gameState.economy.marketPrices }
    });

    return gameState.economy.marketPrices;
}

export function getChannelPrice(cropId, channel = 'local') {
    const market = MARKET_CHANNELS[channel] || MARKET_CHANNELS.local;
    const basePrice = gameState.economy.marketPrices[cropId];

    if (typeof basePrice !== 'number' || !Number.isFinite(basePrice)) {
        return null;
    }

    return Math.max(1, Math.round(basePrice * market.multiplier));
}

export function sellToMarket(cropId, quantity, channel = 'local') {
    if (!isValidQuantity(quantity)) {
        return false;
    }

    const price = getChannelPrice(cropId, channel);
    if (price === null) {
        return false;
    }

    const market = MARKET_CHANNELS[channel] || MARKET_CHANNELS.local;
    const success = sellCrop(cropId, quantity, price, 'MARKET_SALE');

    if (!success) return false;

    adjustReputation(market.reputation);
    logAction('MARKET_SALE', {
        cropId,
        quantity,
        channel,
        price,
        label: market.label
    });

    return true;
}

export function applyDemandSpike(cropId, multiplier = 1.3) {
    if (!BASE_PRICES[cropId] || !Number.isFinite(multiplier)) {
        return false;
    }

    gameState.economy.marketModifiers[cropId] = multiplier;
    logAction('DEMAND_SPIKE', { cropId, multiplier });
    return true;
}

export function getMarketOptions(cropId) {
    return Object.keys(MARKET_CHANNELS).map(channel => ({
        channel,
        label: MARKET_CHANNELS[channel].label,
        price: getChannelPrice(cropId, channel)
    }));
}
