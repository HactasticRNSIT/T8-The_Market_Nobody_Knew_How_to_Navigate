// src/engine/timeEngine.js

import { gameState, PHASES, SEASONS } from '../state.js';
import { updateMarketPrices } from './marketEngine.js';
import { applySpoilage } from '../actions/economy.js';
import { progressCropGrowth, harvestReadyCrops } from './cropEngine.js';
import { generateSeasonalEvent } from './eventEngine.js';
import { getContextualNudges } from './nudgeEngine.js';
import { getEndTurnAnalysis, logAction } from '../utils/telemetry.js';
import { saveGame } from '../utils/storage.js';

function debugLifecycle(label) {
    console.log(
        `[TIME] ${label} | Turn ${gameState.world.currentTurn} | ${gameState.world.currentSeason} | ${gameState.world.currentPhase}`
    );
}

function syncSeasonAliases() {
    gameState.world.currentSeason = gameState.world.currentSeason || gameState.world.season || SEASONS[0];
    gameState.world.season = gameState.world.currentSeason;
}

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
    syncSeasonAliases();

    const currentIdx = SEASONS.indexOf(gameState.world.currentSeason);
    const nextIdx = currentIdx === -1 ? 0 : (currentIdx + 1) % SEASONS.length;

    gameState.world.currentSeason = SEASONS[nextIdx];
    gameState.world.season = gameState.world.currentSeason;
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

function refreshEndOfActionState() {
    syncSeasonAliases();
    updateMarketPrices();
    gameState.world.lastNudges = getContextualNudges();
    gameState.world.lastTurnAnalysis = getEndTurnAnalysis();
    saveGame();
    debugLifecycle('State refreshed');
    return gameState;
}

export function runGrowingPhase() {
    syncSeasonAliases();
    setPhase('GROWING');
    generateWeather();
    generateSeasonalEvent();
    progressCropGrowth();
    return refreshEndOfActionState();
}

export function runHarvestPhase() {
    syncSeasonAliases();
    setPhase('HARVEST');
    progressCropGrowth();
    harvestReadyCrops();
    setPhase('MARKET');
    return refreshEndOfActionState();
}

export function completeMarketPhase() {
    syncSeasonAliases();
    setPhase('MARKET');
    applySpoilage(gameState.world.weather);

    gameState.world.currentTurn += 1;
    gameState.world.turnsInCurrentState += 1;

    logAction('TURN_ADVANCED', {
        turn: gameState.world.currentTurn,
        completedSeason: gameState.world.currentSeason
    });

    debugLifecycle('Turn incremented');
    advanceSeason();
    setPhase('SOWING');

    return refreshEndOfActionState();
}

export function endMarketAndStartNextSeason() {
    return completeMarketPhase();
}

export function nextTurn() {
    syncSeasonAliases();
    debugLifecycle('Progress requested');

    const phase = gameState.world.currentPhase;

    if (phase === 'SOWING') {
        if (gameState.plantedCrops.length === 0) {
            gameState.world.lastNudges = getContextualNudges();
            saveGame();
            debugLifecycle('Waiting for sowing action');
            return gameState;
        }

        runGrowingPhase();
        return runHarvestPhase();
    }

    if (phase === 'GROWING') {
        runGrowingPhase();
        return runHarvestPhase();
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
