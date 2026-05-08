// src/state.js

export const PHASES = ['SOWING', 'GROWING', 'HARVEST', 'MARKET'];
export const SEASONS = ['Spring', 'Monsoon', 'Winter'];

export const cropCatalog = {
    tomato: { id: 'tomato', name: 'Tomato', seedPrice: 15, basePrice: 20, spoilageRate: 0.20, validSeasons: ['Spring'], growthTurns: 1, yieldMultiplier: 1.4, transportSensitivity: 1.1, sustainability: 5 },
    potato: { id: 'potato', name: 'Potato', seedPrice: 12, basePrice: 22, spoilageRate: 0.08, validSeasons: ['Spring'], growthTurns: 2, yieldMultiplier: 1.6, transportSensitivity: 0.8, sustainability: 3 },
    onion: { id: 'onion', name: 'Onion', seedPrice: 10, basePrice: 24, spoilageRate: 0.07, validSeasons: ['Spring'], growthTurns: 2, yieldMultiplier: 1.5, transportSensitivity: 0.7, sustainability: 4 },
    maize: { id: 'maize', name: 'Maize', seedPrice: 12, basePrice: 25, spoilageRate: 0.10, validSeasons: ['Spring'], growthTurns: 2, yieldMultiplier: 1.5, transportSensitivity: 0.9, sustainability: 4 },
    vegetables: { id: 'vegetables', name: 'Mixed Vegetables', seedPrice: 18, basePrice: 35, spoilageRate: 0.22, validSeasons: ['Spring'], growthTurns: 1, yieldMultiplier: 1.3, transportSensitivity: 1.2, sustainability: 6 },

    rice: { id: 'rice', name: 'Rice', seedPrice: 20, basePrice: 30, spoilageRate: 0.08, validSeasons: ['Monsoon'], growthTurns: 2, yieldMultiplier: 1.6, transportSensitivity: 0.8, sustainability: -3 },
    sugarcane: { id: 'sugarcane', name: 'Sugarcane', seedPrice: 35, basePrice: 55, spoilageRate: 0.05, validSeasons: ['Monsoon'], growthTurns: 3, yieldMultiplier: 1.8, transportSensitivity: 1.3, sustainability: -8 },
    cotton: { id: 'cotton', name: 'Cotton', seedPrice: 28, basePrice: 65, spoilageRate: 0.03, validSeasons: ['Monsoon'], growthTurns: 2, yieldMultiplier: 1.2, transportSensitivity: 0.6, sustainability: -6 },
    soybean: { id: 'soybean', name: 'Soybean', seedPrice: 22, basePrice: 48, spoilageRate: 0.06, validSeasons: ['Monsoon'], growthTurns: 1, yieldMultiplier: 1.4, transportSensitivity: 0.7, sustainability: 7 },
    groundnut: { id: 'groundnut', name: 'Groundnut', seedPrice: 24, basePrice: 52, spoilageRate: 0.06, validSeasons: ['Monsoon'], growthTurns: 2, yieldMultiplier: 1.35, transportSensitivity: 0.7, sustainability: 6 },

    wheat: { id: 'wheat', name: 'Wheat Grain', seedPrice: 10, basePrice: 40, spoilageRate: 0.05, validSeasons: ['Winter'], growthTurns: 2, yieldMultiplier: 1.5, transportSensitivity: 0.6, sustainability: 3 },
    mustard: { id: 'mustard', name: 'Mustard', seedPrice: 18, basePrice: 45, spoilageRate: 0.06, validSeasons: ['Winter'], growthTurns: 1, yieldMultiplier: 1.3, transportSensitivity: 0.7, sustainability: 5 },
    barley: { id: 'barley', name: 'Barley', seedPrice: 9, basePrice: 28, spoilageRate: 0.04, validSeasons: ['Winter'], growthTurns: 2, yieldMultiplier: 1.45, transportSensitivity: 0.6, sustainability: 4 },
    peas: { id: 'peas', name: 'Peas', seedPrice: 16, basePrice: 38, spoilageRate: 0.16, validSeasons: ['Winter'], growthTurns: 1, yieldMultiplier: 1.25, transportSensitivity: 1.0, sustainability: 8 },
    gram: { id: 'gram', name: 'Gram / Chickpea', seedPrice: 14, basePrice: 42, spoilageRate: 0.05, validSeasons: ['Winter'], growthTurns: 2, yieldMultiplier: 1.35, transportSensitivity: 0.6, sustainability: 7 }
};

export const processedCatalog = {
    tomato_puree: { id: 'tomato_puree', name: 'Tomato Puree', input: 'tomato', outputRatio: 0.6, processingCost: 500, basePrice: 80, spoilageRate: 0.02, transportSensitivity: 0.5, valueMultiplier: 1.8, storageBonus: 0.5 },
    potato_chips: { id: 'potato_chips', name: 'Potato Chips', input: 'potato', outputRatio: 0.5, processingCost: 450, basePrice: 75, spoilageRate: 0.03, transportSensitivity: 0.4, valueMultiplier: 1.6, storageBonus: 0.6 },
    jaggery: { id: 'jaggery', name: 'Jaggery', input: 'sugarcane', outputRatio: 0.35, processingCost: 700, basePrice: 120, spoilageRate: 0.02, transportSensitivity: 0.3, valueMultiplier: 2.0, storageBonus: 0.7 },
    mustard_oil: { id: 'mustard_oil', name: 'Mustard Oil', input: 'mustard', outputRatio: 0.4, processingCost: 600, basePrice: 130, spoilageRate: 0.01, transportSensitivity: 0.2, valueMultiplier: 2.2, storageBonus: 0.8 },
    roasted_gram: { id: 'roasted_gram', name: 'Roasted Gram', input: 'gram', outputRatio: 0.75, processingCost: 350, basePrice: 70, spoilageRate: 0.03, transportSensitivity: 0.3, valueMultiplier: 1.5, storageBonus: 0.7 }
};

// Fix 1: Initialize inventory from BOTH cropCatalog and processedCatalog
const harvestedInventory = [
    ...Object.values(cropCatalog).map(crop => ({
        id: crop.id,
        name: crop.name,
        qty: 0,
        spoilageRate: crop.spoilageRate,
        seedPrice: crop.seedPrice,
        seasons: crop.validSeasons
    })),
    ...Object.values(processedCatalog).map(product => ({
        id: product.id,
        name: product.name,
        qty: 0,
        spoilageRate: product.spoilageRate,
        seedPrice: 0,
        seasons: []
    }))
];

const plantedCrops = [];

export const gameState = {
    economy: {
        capital: 5000,
        loan: 0,
        storageLimit: 1000,
        maxStorage: 1000,
        reputation: 50,
        sustainabilityScore: 50,
        transportCostMultiplier: 1,
        marketModifiers: {},
        marketPrices: {
            ...Object.fromEntries(Object.values(cropCatalog).map(crop => [crop.id, crop.basePrice])),
            ...Object.fromEntries(Object.values(processedCatalog).map(product => [product.id, product.basePrice]))
        }
    },

    plantedCrops,
    harvestedInventory,
    // Fix 3: Independent inventory copy — no shared reference aliasing
    inventory: structuredClone(harvestedInventory),

    farm: {
        activeCrops: plantedCrops,
        lastHarvest: []
    },

    reports: [],

    world: {
        currentTurn: 1,
        // Fix 2: Single canonical season field — no duplicate 'season'
        currentSeason: 'Spring',
        weather: 'Sunny',
        weatherModifier: 1.0,
        yieldModifier: 1.0,
        turnsInCurrentState: 0,
        phaseIndex: 0,
        currentPhase: 'SOWING',
        turnStartCapital: 5000,
        pendingEvent: null,
        lastEvent: null,
        lastReport: null,
        lastNudges: [],
        lastTurnAnalysis: null,
        // Fix 6: Forecast system for demand forecasting education
        forecast: {
            nextWeather: null,
            marketTrend: null
        }
    },

    telemetry: []
};
