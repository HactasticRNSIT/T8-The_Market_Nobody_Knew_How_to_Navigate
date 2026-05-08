// src/engine/reportEngine.js

import { gameState } from '../state.js';
import { logAction } from '../utils/telemetry.js';

function logsForTurn(turn, season) {
    return gameState.telemetry.filter(log =>
        log.turn === turn &&
        log.season === season
    );
}

function sumTransaction(logs, predicate) {
    return logs
        .filter(log => log.type === 'TRANSACTION' && predicate(log.data))
        .reduce((total, log) => total + Math.abs(log.data.amount || 0), 0);
}

function getBestSellingCrop(logs) {
    const sales = {};

    logs.forEach(log => {
        if (log.type === 'MARKET_SALE' || log.type === 'SELL_PRODUCE' || log.type === 'TRANSPORT_GOODS') {
            const cropId = log.data.cropId;
            if (!cropId) return;

            const revenue = log.data.cityRevenue || (log.data.price || 0) * (log.data.quantity || 0);
            sales[cropId] = (sales[cropId] || 0) + revenue;
        }
    });

    const best = Object.entries(sales).sort((a, b) => b[1] - a[1])[0];
    return best ? { cropId: best[0], revenue: Math.round(best[1]) } : null;
}

function buildInsights({ profitLoss, storageLosses, transportExpenses, shgUsage, eventsFaced }) {
    const insights = [];

    if (profitLoss > 0) {
        insights.push('You ended the season with positive cash flow. Reinvest carefully in the next sowing phase.');
    } else if (profitLoss < 0) {
        insights.push('This season reduced your capital. Review seed costs, transport choices, and unsold inventory.');
    }

    if (transportExpenses > 0) {
        insights.push('Transporting to city markets can increase margins, but transport cost and spoilage must be covered.');
    }

    if (storageLosses > 0) {
        insights.push('Stored crops suffered spoilage. Faster sales or processing can protect value in humid weather.');
    }

    if (shgUsage > 0) {
        insights.push('Using SHG/cooperative channels improved bargaining power and reputation.');
    }

    if (eventsFaced > 0) {
        insights.push('Risk events shaped the season. Preventive spending can stabilize yield and storage outcomes.');
    }

    if (insights.length === 0) {
        insights.push('Compare local, city, middleman, and cooperative prices before deciding where to sell.');
    }

    return insights;
}

function calculateSustainabilityScore({ profitLoss, storageLosses, transportExpenses, shgUsage }) {
    let score = 50;

    if (profitLoss > 0) score += 15;
    if (profitLoss < 0) score -= 10;
    if (storageLosses === 0) score += 10;
    if (storageLosses > 0) score -= Math.min(15, storageLosses);
    if (transportExpenses > 0 && profitLoss > 0) score += 5;
    if (transportExpenses > 500 && profitLoss <= 0) score -= 5;
    if (shgUsage > 0) score += 10;

    return Math.max(0, Math.min(100, Math.round(score)));
}

export function generateEndOfSeasonReport() {
    const completedTurn = gameState.world.currentTurn;
    const completedSeason = gameState.world.currentSeason;
    const logs = logsForTurn(completedTurn, completedSeason);
    const startingCapital = gameState.world.turnStartCapital;
    const endingCapital = gameState.economy.capital;
    const profitLoss = endingCapital - startingCapital;

    const storageLosses = logs
        .filter(log => log.type === 'SPOILAGE')
        .reduce((total, log) => total + (log.data.quantityLost || 0), 0);

    const transportExpenses = sumTransaction(logs, data => data.type === 'TRANSPORT_PAYMENT');
    const negotiationLogs = logs.filter(log => log.type === 'NEGOTIATION');
    const marketSales = logs.filter(log => log.type === 'MARKET_SALE' || log.type === 'TRANSPORT_GOODS');
    const shgUsage = logs.filter(log => log.type === 'MARKET_SALE' && log.data.channel === 'shg').length;
    const eventsFaced = logs.filter(log => log.type === 'EVENT_TRIGGERED' || log.type === 'EVENT_CHOICE').length;
    const bestSellingCrop = getBestSellingCrop(logs);
    const sustainabilityScore = calculateSustainabilityScore({
        profitLoss,
        storageLosses,
        transportExpenses,
        shgUsage
    });

    const report = {
        turn: completedTurn,
        seasonCompleted: completedSeason,
        weather: gameState.world.weather,
        economic: {
            startingCapital,
            endingCapital,
            profitLoss,
            bestSellingCrop,
            storageLosses,
            transportExpenses
        },
        gameplay: {
            negotiationAttempts: negotiationLogs.length,
            successfulNegotiations: negotiationLogs.filter(log => log.data.accepted).length,
            marketDecisions: marketSales.length,
            shgUsage,
            eventsFaced
        },
        insights: buildInsights({
            profitLoss,
            storageLosses,
            transportExpenses,
            shgUsage,
            eventsFaced
        }),
        sustainabilityScore,
        createdAt: Date.now()
    };

    gameState.world.lastReport = report;
    gameState.reports.push(report);

    if (gameState.reports.length > 20) {
        gameState.reports.shift();
    }

    logAction('END_SEASON_REPORT', report);
    return report;
}

export function getLatestReport() {
    return gameState.world.lastReport || gameState.reports[gameState.reports.length - 1] || null;
}
