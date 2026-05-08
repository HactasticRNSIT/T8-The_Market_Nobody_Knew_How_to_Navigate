// src/state.js

export const PHASES = ['SOWING', 'GROWING', 'HARVEST', 'MARKET'];
export const SEASONS = ['Spring', 'Monsoon', 'Winter'];

export const cropCatalog = {
    tomato: {
        id: 'tomato',
        name: 'Tomatoes',
        seedPrice: 15,
        basePrice: 20,
        spoilageRate: 0.20,
        validSeasons: ['Spring'],
        growthTurns: 1,
        yieldMultiplier: 1.4,
        sustainability: 1
    },
    rice: {
        id: 'rice',
        name: 'Rice',
        seedPrice: 20,
        basePrice: 30,
        spoilageRate: 0.08,
        validSeasons: ['Monsoon'],
        growthTurns: 1,
        yieldMultiplier: 1.6,
        sustainability: 0
    },
    wheat: {
        id: 'wheat',
        name: 'Wheat Grain',
        seedPrice: 10,
        basePrice: 40,
        spoilageRate: 0.05,
        validSeasons: ['Winter'],
        growthTurns: 1,
        yieldMultiplier: 1.5,
        sustainability: 1
    },
    mustard: {
        id: 'mustard',
        name: 'Mustard',
        seedPrice: 18,
        basePrice: 45,
        spoilageRate: 0.06,
        validSeasons: ['Winter'],
        growthTurns: 1,
        yieldMultiplier: 1.3,
        sustainability: 1
    },
    maize: {
        id: 'maize',
        name: 'Maize',
        seedPrice: 12,
        basePrice: 25,
        spoilageRate: 0.10,
        validSeasons: ['Spring'],
        growthTurns: 1,
        yieldMultiplier: 1.5,
        sustainability: 1
    },
    cabbage: {
        id: 'cabbage',
        name: 'Cabbage',
        seedPrice: 15,
        basePrice: 30,
        spoilageRate: 0.15,
        validSeasons: ['Spring'],
        growthTurns: 1,
        yieldMultiplier: 1.2,
        sustainability: 1
    },
    pumpkin: {
        id: 'pumpkin',
        name: 'Pumpkins',
        seedPrice: 30,
        basePrice: 60,
        spoilageRate: 0.10,
        validSeasons: ['Monsoon'],
        growthTurns: 1,
        yieldMultiplier: 1.4,
        sustainability: 0
    }
};

export const processedCatalog = {
    tomato_puree: {
        id: 'tomato_puree',
        name: 'Tomato Puree',
        input: 'tomato',
        outputRatio: 0.6,
        processingCost: 500,
        basePrice: 80,
        spoilageRate: 0.02
    }
};

const harvestedInventory = [
    { id: 'cabbage', name: 'Cabbage', qty: 0, spoilageRate: 0.15, seedPrice: 15, seasons: ['Spring'] },
    { id: 'tomato', name: 'Tomatoes', qty: 0, spoilageRate: 0.20, seedPrice: 15, seasons: ['Spring'] },
    { id: 'pumpkin', name: 'Pumpkins', qty: 0, spoilageRate: 0.10, seedPrice: 30, seasons: ['Monsoon'] },
    { id: 'wheat', name: 'Wheat Grain', qty: 0, spoilageRate: 0.05, seedPrice: 10, seasons: ['Winter'] },
    { id: 'rice', name: 'Rice', qty: 0, spoilageRate: 0.08, seedPrice: 20, seasons: ['Monsoon'] },
    { id: 'mustard', name: 'Mustard', qty: 0, spoilageRate: 0.06, seedPrice: 18, seasons: ['Winter'] },
    { id: 'maize', name: 'Maize', qty: 0, spoilageRate: 0.10, seedPrice: 12, seasons: ['Spring'] }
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
            cabbage: 30,
            tomato: 20,
            pumpkin: 60,
            wheat: 40,
            rice: 30,
            mustard: 45,
            maize: 25,
            tomato_puree: 80
        }
    },

    plantedCrops,
    harvestedInventory,
    inventory: harvestedInventory,

    farm: {
        activeCrops: plantedCrops,
        lastHarvest: []
    },

    world: {
        currentTurn: 1,
        currentSeason: 'Spring',
        season: 'Spring',
        weather: 'Sunny',
        weatherModifier: 1.0,
        yieldModifier: 1.0,
        turnsInCurrentState: 0,
        phaseIndex: 0,
        currentPhase: 'SOWING',
        pendingEvent: null,
        lastEvent: null,
        lastNudges: [],
        lastTurnAnalysis: null
    },

    telemetry: []
};
