// src/engine/negotiationEngine.js

import { gameState } from '../state.js';
import { adjustReputation } from '../actions/economy.js';
import { logAction } from '../utils/telemetry.js';

const BUYERS = {
    fair: {
        id: 'fair',
        name: 'Fair Buyer',
        baseAcceptance: 0.75,
        maxPremium: 1.12,
        reputationOnDeal: 1,
        reputationOnReject: 0
    },
    aggressive: {
        id: 'aggressive',
        name: 'Aggressive Buyer',
        baseAcceptance: 0.45,
        maxPremium: 1.04,
        reputationOnDeal: -1,
        reputationOnReject: 1
    },
    cooperative: {
        id: 'cooperative',
        name: 'SHG Cooperative Buyer',
        baseAcceptance: 0.65,
        maxPremium: 1.15,
        reputationOnDeal: 2,
        reputationOnReject: 0
    }
};

export function getBuyerProfile(type = 'fair') {
    return BUYERS[type] || BUYERS.fair;
}

export function makeCounterOffer(cropId, askPrice, buyerType = 'fair') {
    const buyer = getBuyerProfile(buyerType);
    const marketPrice = gameState.economy.marketPrices[cropId];

    if (!Number.isFinite(askPrice) || !Number.isFinite(marketPrice)) {
        return { accepted: false, counterPrice: 0, buyer };
    }

    const reputationBonus = (gameState.economy.reputation - 50) / 500;
    const acceptablePrice = marketPrice * (buyer.maxPremium + reputationBonus);
    const accepted = askPrice <= acceptablePrice;
    const counterPrice = accepted
        ? Math.round(askPrice)
        : Math.round(marketPrice * Math.min(buyer.maxPremium, 1.08 + reputationBonus));

    adjustReputation(accepted ? buyer.reputationOnDeal : buyer.reputationOnReject);

    logAction('NEGOTIATION', {
        cropId,
        askPrice,
        buyerType: buyer.id,
        accepted,
        counterPrice
    });

    return {
        accepted,
        counterPrice,
        buyer
    };
}
