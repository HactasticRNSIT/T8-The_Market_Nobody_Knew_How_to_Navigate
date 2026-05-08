// src/engine/eventEngine.js

import { gameState } from '../state.js';
import {
    processTransaction,
    adjustReputation,
    adjustSustainability
} from '../actions/economy.js';
import { applyDemandSpike } from './marketEngine.js';
import { logAction } from '../utils/telemetry.js';

const EVENTS = [
    {
        id: 'drought',
        title: 'Drought detected.',
        season: ['Spring'],
        choices: [
            { id: 'irrigate', label: 'Buy irrigation support', cost: 500, yieldModifier: 1.0, sustainability: 2 },
            { id: 'risk', label: 'Risk lower yield', yieldModifier: 0.75, sustainability: -2 }
        ]
    },
    {
        id: 'pest_attack',
        title: 'Pest attack in nearby fields.',
        choices: [
            { id: 'treat', label: 'Buy pest treatment', cost: 300, spoilagePenalty: 0, sustainability: -1 },
            { id: 'ignore', label: 'Accept crop loss risk', spoilagePenalty: 0.08, sustainability: 1 }
        ]
    },
    {
        id: 'fuel_price',
        title: 'Fuel price increase announced.',
        choices: [
            { id: 'prepay', label: 'Pre-book transport fuel', cost: 250, transportMultiplier: 1.0 },
            { id: 'wait', label: 'Wait and pay later', transportMultiplier: 1.2 }
        ]
    },
    {
        id: 'transport_strike',
        title: 'Transport strike slows city routes.',
        choices: [
            { id: 'local', label: 'Plan local sale', reputation: 1 },
            { id: 'delay', label: 'Wait for city rates', spoilagePenalty: 0.05 }
        ]
    },
    {
        id: 'demand_spike',
        title: 'Demand spike for tomatoes.',
        choices: [
            { id: 'sell', label: 'Prepare to sell tomatoes', demandCrop: 'tomato', demandMultiplier: 1.35 },
            { id: 'hold', label: 'Hold inventory for later', reputation: -1 }
        ]
    },
    {
        id: 'msp',
        title: 'Government MSP announcement for wheat.',
        choices: [
            { id: 'register', label: 'Register for MSP sale', cost: 100, demandCrop: 'wheat', demandMultiplier: 1.2, reputation: 2 },
            { id: 'skip', label: 'Skip paperwork', reputation: -1 }
        ]
    }
];

export function generateSeasonalEvent() {
    if (gameState.world.pendingEvent) {
        return gameState.world.pendingEvent;
    }

    if (Math.random() > 0.45) {
        return null;
    }

    const season = gameState.world.season;
    const options = EVENTS.filter(event => !event.season || event.season.includes(season));
    const event = options[Math.floor(Math.random() * options.length)];

    gameState.world.pendingEvent = {
        id: event.id,
        title: event.title,
        choices: event.choices.map(choice => ({
            id: choice.id,
            label: choice.label
        }))
    };

    logAction('EVENT_TRIGGERED', gameState.world.pendingEvent);
    return gameState.world.pendingEvent;
}

export function resolveEventChoice(eventId, choiceId) {
    const event = EVENTS.find(item => item.id === eventId);
    const choice = event?.choices.find(item => item.id === choiceId);

    if (!event || !choice) {
        return false;
    }

    if (choice.cost && !processTransaction(-choice.cost, 'EVENT_COST', `${event.title} - ${choice.label}`)) {
        return false;
    }

    if (choice.transportMultiplier) {
        gameState.economy.transportCostMultiplier = choice.transportMultiplier;
    }

    if (choice.yieldModifier) {
        gameState.world.yieldModifier = choice.yieldModifier;
    }

    if (choice.demandCrop) {
        applyDemandSpike(choice.demandCrop, choice.demandMultiplier);
    }

    if (choice.reputation) {
        adjustReputation(choice.reputation);
    }

    if (choice.sustainability) {
        adjustSustainability(choice.sustainability);
    }

    if (choice.spoilagePenalty) {
        gameState.inventory.forEach(item => {
            const loss = Math.floor(item.qty * choice.spoilagePenalty);
            item.qty = Math.max(0, item.qty - loss);
        });
    }

    gameState.world.lastEvent = {
        id: event.id,
        choiceId: choice.id,
        title: event.title,
        label: choice.label
    };
    gameState.world.pendingEvent = null;

    logAction('EVENT_CHOICE', gameState.world.lastEvent);
    return true;
}

export function getAvailableEvents() {
    return EVENTS.map(event => ({
        id: event.id,
        title: event.title,
        choices: event.choices.map(choice => ({ id: choice.id, label: choice.label }))
    }));
}
