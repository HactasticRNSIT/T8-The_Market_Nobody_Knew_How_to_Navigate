// src/utils/telemetry.js

import { gameState } from '../state.js';

const MAX_LOGS = 500;

export function logAction(actionType, data = {}) {
    const logEntry = {
        turn: gameState.world.currentTurn,
        phase: gameState.world.currentPhase,
        season: gameState.world.season,
        weather: gameState.world.weather,
        type: actionType,
        data,
        timestamp: Date.now()
    };

    gameState.telemetry.push(logEntry);

    if (gameState.telemetry.length > MAX_LOGS) {
        gameState.telemetry.shift();
    }

    return logEntry;
}

export function getEndTurnAnalysis() {
    const recentLogs = gameState.telemetry.slice(-10);
    const saleLogs = recentLogs.filter(log => log.type === 'CROP_SALE' || log.type === 'MARKET_SALE' || log.type === 'CITY_MARKET_REVENUE');
    const expenseLogs = recentLogs.filter(log => log.type === 'TRANSACTION' && log.data.amount < 0);

    return {
        turn: gameState.world.currentTurn,
        capital: gameState.economy.capital,
        reputation: gameState.economy.reputation,
        sustainabilityScore: gameState.economy.sustainabilityScore,
        salesThisWindow: saleLogs.length,
        expensesThisWindow: expenseLogs.length,
        message: gameState.economy.capital < 500
            ? 'Capital is low. Selling stock or choosing lower-cost transport may be safer next turn.'
            : 'Economy is stable. Compare local, city, middleman, and SHG prices before selling.'
    };
}

export function getLearningFeedback() {
    const latest = gameState.telemetry[gameState.telemetry.length - 1];

    if (!latest) {
        return 'Start by buying seasonal seeds and watching storage capacity.';
    }

    if (latest.type === 'SEED_PURCHASE') {
        return 'Seasonal buying prevents wasted capital and improves crop reliability.';
    }

    if (latest.type === 'MARKET_SALE') {
        return 'Different buyers trade convenience, risk, and price. Middlemen are safer but usually pay less.';
    }

    if (latest.type === 'PROCESS_GOODS') {
        return 'Processing can raise value and reduce spoilage, but upfront cost matters.';
    }

    if (latest.type === 'EVENT_CHOICE') {
        return 'Risk management choices affect cash flow, yield, reputation, and long-term resilience.';
    }

    return 'Good market decisions balance price, spoilage, transport risk, and available cash.';
}

export function getTelemetryForAI() {
    return JSON.stringify({
        finalResilienceScore: gameState.economy.capital,
        sustainabilityScore: gameState.economy.sustainabilityScore,
        history: gameState.telemetry
    });
}
