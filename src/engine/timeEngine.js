// src/engine/timeEngine.js

import { gameState, PHASES, SEASONS } from '../state.js';
import { updateMarketPrices } from './marketEngine.js';
import { applySpoilage } from '../actions/economy.js';
import { progressCropGrowth, harvestReadyCrops } from './cropEngine.js';
import { generateSeasonalEvent } from './eventEngine.js';
import { getContextualNudges } from './nudgeEngine.js';
import { generateEndOfSeasonReport } from './reportEngine.js';
import { getEndTurnAnalysis, logAction } from '../utils/telemetry.js';
import { saveGame } from '../utils/storage.js';

function debugLifecycle(label) {
    console.log(
        `[TIME] ${label} | Turn ${gameState.world.currentTurn} | ${gameState.world.currentSeason} | ${gameState.world.currentPhase}`
    );
}

// Fix 2: Removed syncSeasonAliases() — only currentSeason exists now

function setPhase(phase) {
    gameState.world.currentPhase = phase;
    gameState.world.phaseIndex = PHASES.indexOf(phase);

    logAction('PHASE_CHANGED', {
        turn: gameState.world.currentTurn,
        season: gameState.world.currentSeason,
        phase: gameState.world.currentPhase,
        phaseIndex: gameState.world.phaseIndex
    });

    debugLifecycle(`Phase -> ${phase}`);
}

function advanceSeason() {
    const currentIdx = SEASONS.indexOf(gameState.world.currentSeason);
    const nextIdx = currentIdx === -1 ? 0 : (currentIdx + 1) % SEASONS.length;

    // Fix 2: Only update currentSeason — no duplicate 'season' field
    gameState.world.currentSeason = SEASONS[nextIdx];
    gameState.world.turnsInCurrentState = 0;
    gameState.economy.transportCostMultiplier = 1;

    logAction('SEASON_CHANGED', {
        turn: gameState.world.currentTurn,
        season: gameState.world.currentSeason
    });

    debugLifecycle('Season advanced');
}

function generateWeather() {
    const rand = Math.random();
    let newWeather = 'Sunny';
    let weatherModifier = 1.0;

    if (rand > 0.9) {
        newWeather = 'Extreme';
        weatherModifier = 1.5;
    } else if (rand > 0.7) {
        newWeather = 'Rainy';
        weatherModifier = 1.2;
    }

    gameState.world.weather = newWeather;
    gameState.world.weatherModifier = weatherModifier;

    logAction('WEATHER_CHANGED', {
        turn: gameState.world.currentTurn,
        season: gameState.world.currentSeason,
        phase: gameState.world.currentPhase,
        weather: newWeather,
        weatherModifier
    });

    debugLifecycle(`Weather -> ${newWeather}`);
}

// Fix 6: Generate forecast for demand forecasting education
function generateForecast() {
    const weatherOptions = ['Sunny', 'Rainy', 'Extreme'];
    const trendMessages = [
        'Rice prices rising in city markets',
        'Wheat demand expected to increase',
        'Tomato surplus may lower prices',
        'Cotton export demand strengthening',
        'Sugarcane prices stable this season',
        'Processed goods commanding premium margins',
        'SHG cooperatives offering better rates',
        'Middlemen reducing buy prices this week'
    ];

    gameState.world.forecast = {
        nextWeather: weatherOptions[Math.floor(Math.random() * weatherOptions.length)],
        marketTrend: trendMessages[Math.floor(Math.random() * trendMessages.length)]
    };

    logAction('FORECAST_GENERATED', gameState.world.forecast);
    debugLifecycle(`Forecast -> ${gameState.world.forecast.nextWeather}, ${gameState.world.forecast.marketTrend}`);
}

function refreshEndOfActionState() {
    updateMarketPrices();
    generateForecast();
    gameState.world.lastNudges = getContextualNudges();
    gameState.world.lastTurnAnalysis = getEndTurnAnalysis();
    saveGame();
    debugLifecycle('State refreshed');
    return gameState;
}

export function runGrowingPhase() {
    setPhase('GROWING');
    generateWeather();
    generateSeasonalEvent();
    progressCropGrowth();
    return refreshEndOfActionState();
}

export function runHarvestPhase() {
    setPhase('HARVEST');
    progressCropGrowth();
    harvestReadyCrops();
    setPhase('MARKET');
    return refreshEndOfActionState();
}

export function completeMarketPhase() {
    setPhase('MARKET');
    applySpoilage(gameState.world.weather);
    const report = generateEndOfSeasonReport();

    gameState.world.currentTurn += 1;
    gameState.world.turnsInCurrentState += 1;

    logAction('TURN_ADVANCED', {
        turn: gameState.world.currentTurn,
        completedSeason: gameState.world.currentSeason
    });

    debugLifecycle('Turn incremented');
    advanceSeason();
    setPhase('SOWING');
    gameState.world.turnStartCapital = gameState.economy.capital;

    refreshEndOfActionState();
    gameState.world.lastReport = report;
    return gameState;
}

export function endMarketAndStartNextSeason() {
    return completeMarketPhase();
}

// Fix 5: Multi-turn growth — SOWING starts growth, GROWING loops until crops ready
export function nextTurn() {
    debugLifecycle('Progress requested');

    const phase = gameState.world.currentPhase;

    if (phase === 'SOWING') {
        if (gameState.plantedCrops.length === 0) {
            gameState.world.lastNudges = getContextualNudges();
            saveGame();
            debugLifecycle('Waiting for sowing action');
            return gameState;
        }

        // Start first growth phase — don't auto-chain to harvest
        return runGrowingPhase();
    }

    if (phase === 'GROWING') {
        runGrowingPhase();
        // Fix 5: Only transition to harvest when at least one crop is ready
        const readyCrops = gameState.plantedCrops.filter(p => p.growthRemaining <= 0);
        if (readyCrops.length > 0) {
            return runHarvestPhase();
        }
        return refreshEndOfActionState();
    }

    if (phase === 'HARVEST') {
        return runHarvestPhase();
    }

    if (phase === 'MARKET') {
        return completeMarketPhase();
    }

    setPhase('SOWING');
    return refreshEndOfActionState();
}

export function getPhaseProgression() {
    return {
        phases: [...PHASES],
        currentTurn: gameState.world.currentTurn,
        currentSeason: gameState.world.currentSeason,
        currentPhase: gameState.world.currentPhase,
        phaseIndex: gameState.world.phaseIndex
    };
}
