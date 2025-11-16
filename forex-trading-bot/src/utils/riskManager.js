import logger from './logger.js';

/**
 * Risk Management Module
 * Manages position sizing, risk per trade, and daily loss limits
 */
export class RiskManager {
  constructor(config) {
    this.config = config;
    this.dailyPnL = 0;
    this.dailyTrades = 0;
    this.lastResetDate = new Date().toDateString();
    this.openPositions = [];
  }

  /**
   * Reset daily statistics
   */
  resetDailyStats() {
    const today = new Date().toDateString();
    if (this.lastResetDate !== today) {
      logger.info('Resetting daily statistics');
      this.dailyPnL = 0;
      this.dailyTrades = 0;
      this.lastResetDate = today;
    }
  }

  /**
   * Calculate position size based on risk
   */
  calculatePositionSize(accountBalance, stopLoss, currentPrice) {
    const riskAmount = accountBalance * (this.config.trading.riskPerTrade / 100);
    const stopLossDistance = stopLoss;

    // Calculate position size (in units)
    const positionSize = Math.floor(riskAmount / stopLossDistance);

    logger.debug(`Position size calculation: Balance=${accountBalance}, Risk=${riskAmount}, SL Distance=${stopLossDistance}, Size=${positionSize}`);

    return Math.max(positionSize, this.config.trading.positionSize);
  }

  /**
   * Check if can open new trade
   */
  canOpenTrade(accountBalance) {
    this.resetDailyStats();

    // Check daily loss limit
    const dailyLossLimit = accountBalance * (this.config.trading.maxDailyLoss / 100);
    if (Math.abs(this.dailyPnL) >= dailyLossLimit && this.dailyPnL < 0) {
      logger.warn(`Daily loss limit reached: ${this.dailyPnL.toFixed(2)}`);
      return {
        canTrade: false,
        reason: 'daily_loss_limit_reached'
      };
    }

    // Check max open positions
    if (this.openPositions.length >= this.config.trading.maxOpenTrades) {
      logger.warn(`Max open positions reached: ${this.openPositions.length}`);
      return {
        canTrade: false,
        reason: 'max_positions_reached'
      };
    }

    return {
      canTrade: true,
      reason: null
    };
  }

  /**
   * Calculate stop loss and take profit levels
   */
  calculateStopLossAndTakeProfit(entryPrice, signal, atr) {
    const stopLossDistance = atr * this.config.riskManagement.stopLossATRMultiplier;
    const takeProfitDistance = atr * this.config.riskManagement.takeProfitATRMultiplier;

    let stopLoss, takeProfit;

    if (signal === 'buy') {
      stopLoss = entryPrice - stopLossDistance;
      takeProfit = entryPrice + takeProfitDistance;
    } else {
      stopLoss = entryPrice + stopLossDistance;
      takeProfit = entryPrice - takeProfitDistance;
    }

    return {
      stopLoss: parseFloat(stopLoss.toFixed(5)),
      takeProfit: parseFloat(takeProfit.toFixed(5)),
      stopLossDistance,
      takeProfitDistance,
      riskRewardRatio: takeProfitDistance / stopLossDistance
    };
  }

  /**
   * Add position to tracking
   */
  addPosition(position) {
    this.openPositions.push({
      ...position,
      openTime: new Date()
    });
    this.dailyTrades++;
    logger.info(`Position added: ${position.instrument} ${position.type}`);
  }

  /**
   * Remove position from tracking
   */
  removePosition(instrument) {
    const index = this.openPositions.findIndex(p => p.instrument === instrument);
    if (index !== -1) {
      const position = this.openPositions.splice(index, 1)[0];
      logger.info(`Position removed: ${position.instrument}`);
      return position;
    }
    return null;
  }

  /**
   * Update position PnL
   */
  updatePositionPnL(instrument, pnl) {
    const position = this.openPositions.find(p => p.instrument === instrument);
    if (position) {
      position.unrealizedPnL = pnl;
    }
  }

  /**
   * Record trade result
   */
  recordTradeResult(profit) {
    this.dailyPnL += profit;
    logger.info(`Trade result recorded: ${profit.toFixed(2)} | Daily PnL: ${this.dailyPnL.toFixed(2)}`);
  }

  /**
   * Get daily statistics
   */
  getDailyStats() {
    this.resetDailyStats();
    return {
      dailyPnL: this.dailyPnL,
      dailyTrades: this.dailyTrades,
      openPositions: this.openPositions.length,
      date: this.lastResetDate
    };
  }

  /**
   * Calculate trailing stop
   */
  calculateTrailingStop(position, currentPrice) {
    if (!this.config.riskManagement.trailingStopEnabled) {
      return null;
    }

    const distance = this.config.riskManagement.trailingStopDistance / 10000; // pips to price

    if (position.type === 'buy') {
      const newStopLoss = currentPrice - distance;
      if (newStopLoss > position.stopLoss) {
        return parseFloat(newStopLoss.toFixed(5));
      }
    } else if (position.type === 'sell') {
      const newStopLoss = currentPrice + distance;
      if (newStopLoss < position.stopLoss) {
        return parseFloat(newStopLoss.toFixed(5));
      }
    }

    return null;
  }

  /**
   * Get open positions
   */
  getOpenPositions() {
    return this.openPositions;
  }

  /**
   * Check if risk reward ratio is acceptable
   */
  isRiskRewardAcceptable(riskRewardRatio) {
    const minRiskReward = 1.5; // Minimum 1.5:1 for 85% win rate strategy
    return riskRewardRatio >= minRiskReward;
  }

  /**
   * Calculate maximum position size based on margin
   */
  calculateMaxPositionByMargin(accountBalance, marginRequired, currentPrice) {
    const availableMargin = accountBalance * 0.9; // Use 90% of available balance
    const leverage = 50; // Typical forex leverage

    const maxUnits = Math.floor((availableMargin * leverage) / currentPrice);

    return maxUnits;
  }
}

export default RiskManager;
