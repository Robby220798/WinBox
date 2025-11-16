import logger from '../utils/logger.js';

/**
 * Backtesting Engine
 * Test trading strategies on historical data
 */
export class Backtester {
  constructor(strategy, initialBalance = 10000) {
    this.strategy = strategy;
    this.initialBalance = initialBalance;
    this.balance = initialBalance;
    this.trades = [];
    this.openPositions = [];
    this.equity = [];
  }

  /**
   * Run backtest on historical data
   */
  async run(candles) {
    logger.info(`Starting backtest with ${candles.length} candles`);
    logger.info(`Initial balance: $${this.initialBalance}`);

    for (let i = 100; i < candles.length; i++) {
      // Get historical data up to current point
      const historicalCandles = candles.slice(0, i + 1);
      const currentCandle = candles[i];

      // Update open positions
      this.updateOpenPositions(currentCandle);

      // Check for exit signals
      this.checkExitSignals(currentCandle);

      // Only analyze if we have no open positions (one trade at a time for simplicity)
      if (this.openPositions.length === 0) {
        const analysis = this.strategy.analyze(historicalCandles);

        if (analysis.signal !== 'hold' && analysis.confidence >= 60) {
          this.openPosition(currentCandle, analysis);
        }
      }

      // Record equity
      const totalEquity = this.calculateTotalEquity(currentCandle.close);
      this.equity.push({
        time: currentCandle.time,
        equity: totalEquity,
        balance: this.balance
      });
    }

    // Close any remaining positions
    this.closeAllPositions(candles[candles.length - 1]);

    return this.generateReport();
  }

  /**
   * Open a new position
   */
  openPosition(candle, analysis) {
    const { signal, stopLoss, takeProfit, confidence } = analysis;

    const units = 1000; // Fixed position size for backtesting
    const entryPrice = candle.close;

    let slPrice, tpPrice;

    if (signal === 'buy') {
      slPrice = entryPrice - stopLoss;
      tpPrice = entryPrice + takeProfit;
    } else {
      slPrice = entryPrice + stopLoss;
      tpPrice = entryPrice - takeProfit;
    }

    const position = {
      id: this.trades.length + 1,
      type: signal,
      entryPrice,
      entryTime: candle.time,
      units,
      stopLoss: slPrice,
      takeProfit: tpPrice,
      confidence,
      unrealizedPnL: 0
    };

    this.openPositions.push(position);

    logger.debug(`Position opened: ${signal} at ${entryPrice} | SL: ${slPrice} | TP: ${tpPrice}`);
  }

  /**
   * Update open positions with current price
   */
  updateOpenPositions(candle) {
    for (const position of this.openPositions) {
      const currentPrice = candle.close;

      if (position.type === 'buy') {
        position.unrealizedPnL = (currentPrice - position.entryPrice) * position.units;
      } else {
        position.unrealizedPnL = (position.entryPrice - currentPrice) * position.units;
      }
    }
  }

  /**
   * Check if any positions should be closed
   */
  checkExitSignals(candle) {
    const positionsToClose = [];

    for (const position of this.openPositions) {
      let shouldClose = false;
      let exitReason = '';
      let exitPrice = candle.close;

      if (position.type === 'buy') {
        // Check stop loss
        if (candle.low <= position.stopLoss) {
          shouldClose = true;
          exitReason = 'stop_loss';
          exitPrice = position.stopLoss;
        }
        // Check take profit
        else if (candle.high >= position.takeProfit) {
          shouldClose = true;
          exitReason = 'take_profit';
          exitPrice = position.takeProfit;
        }
      } else {
        // Check stop loss
        if (candle.high >= position.stopLoss) {
          shouldClose = true;
          exitReason = 'stop_loss';
          exitPrice = position.stopLoss;
        }
        // Check take profit
        else if (candle.low <= position.takeProfit) {
          shouldClose = true;
          exitReason = 'take_profit';
          exitPrice = position.takeProfit;
        }
      }

      if (shouldClose) {
        positionsToClose.push({
          position,
          exitPrice,
          exitReason,
          exitTime: candle.time
        });
      }
    }

    // Close positions
    for (const { position, exitPrice, exitReason, exitTime } of positionsToClose) {
      this.closePosition(position, exitPrice, exitReason, exitTime);
    }
  }

  /**
   * Close a position
   */
  closePosition(position, exitPrice, exitReason, exitTime) {
    let pnl;

    if (position.type === 'buy') {
      pnl = (exitPrice - position.entryPrice) * position.units;
    } else {
      pnl = (position.entryPrice - exitPrice) * position.units;
    }

    this.balance += pnl;

    const trade = {
      ...position,
      exitPrice,
      exitTime,
      exitReason,
      pnl,
      pnlPercent: (pnl / this.initialBalance) * 100,
      duration: (exitTime - position.entryTime) / (1000 * 60 * 60), // hours
      winner: pnl > 0
    };

    this.trades.push(trade);

    // Remove from open positions
    const index = this.openPositions.findIndex(p => p.id === position.id);
    if (index !== -1) {
      this.openPositions.splice(index, 1);
    }

    logger.debug(`Position closed: ${trade.type} | PnL: ${pnl.toFixed(2)} | Reason: ${exitReason}`);
  }

  /**
   * Close all open positions
   */
  closeAllPositions(lastCandle) {
    for (const position of [...this.openPositions]) {
      this.closePosition(position, lastCandle.close, 'end_of_data', lastCandle.time);
    }
  }

  /**
   * Calculate total equity (balance + unrealized PnL)
   */
  calculateTotalEquity(currentPrice) {
    let unrealizedPnL = 0;

    for (const position of this.openPositions) {
      if (position.type === 'buy') {
        unrealizedPnL += (currentPrice - position.entryPrice) * position.units;
      } else {
        unrealizedPnL += (position.entryPrice - currentPrice) * position.units;
      }
    }

    return this.balance + unrealizedPnL;
  }

  /**
   * Generate backtest report
   */
  generateReport() {
    const winners = this.trades.filter(t => t.winner);
    const losers = this.trades.filter(t => !t.winner);

    const totalTrades = this.trades.length;
    const winRate = totalTrades > 0 ? (winners.length / totalTrades) * 100 : 0;

    const totalPnL = this.balance - this.initialBalance;
    const totalPnLPercent = (totalPnL / this.initialBalance) * 100;

    const avgWin = winners.length > 0
      ? winners.reduce((sum, t) => sum + t.pnl, 0) / winners.length
      : 0;

    const avgLoss = losers.length > 0
      ? losers.reduce((sum, t) => sum + t.pnl, 0) / losers.length
      : 0;

    const profitFactor = Math.abs(avgLoss) > 0
      ? (winners.reduce((sum, t) => sum + t.pnl, 0) / Math.abs(losers.reduce((sum, t) => sum + t.pnl, 0)))
      : 0;

    // Calculate max drawdown
    let maxDrawdown = 0;
    let peak = this.initialBalance;

    for (const point of this.equity) {
      if (point.equity > peak) {
        peak = point.equity;
      }
      const drawdown = ((peak - point.equity) / peak) * 100;
      if (drawdown > maxDrawdown) {
        maxDrawdown = drawdown;
      }
    }

    // Calculate Sharpe Ratio (simplified)
    const returns = this.trades.map(t => t.pnlPercent);
    const avgReturn = returns.reduce((sum, r) => sum + r, 0) / returns.length;
    const stdDev = Math.sqrt(
      returns.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / returns.length
    );
    const sharpeRatio = stdDev > 0 ? avgReturn / stdDev : 0;

    const report = {
      summary: {
        initialBalance: this.initialBalance,
        finalBalance: this.balance,
        totalPnL,
        totalPnLPercent,
        totalTrades,
        winners: winners.length,
        losers: losers.length,
        winRate,
        avgWin,
        avgLoss,
        profitFactor,
        maxDrawdown,
        sharpeRatio
      },
      trades: this.trades,
      equity: this.equity
    };

    this.printReport(report);

    return report;
  }

  /**
   * Print backtest report
   */
  printReport(report) {
    const { summary } = report;

    logger.info('\n========================================');
    logger.info('         BACKTEST REPORT');
    logger.info('========================================');
    logger.info(`Initial Balance:    $${summary.initialBalance.toFixed(2)}`);
    logger.info(`Final Balance:      $${summary.finalBalance.toFixed(2)}`);
    logger.info(`Total P&L:          $${summary.totalPnL.toFixed(2)} (${summary.totalPnLPercent.toFixed(2)}%)`);
    logger.info('----------------------------------------');
    logger.info(`Total Trades:       ${summary.totalTrades}`);
    logger.info(`Winners:            ${summary.winners} (${summary.winRate.toFixed(2)}%)`);
    logger.info(`Losers:             ${summary.losers}`);
    logger.info('----------------------------------------');
    logger.info(`Average Win:        $${summary.avgWin.toFixed(2)}`);
    logger.info(`Average Loss:       $${summary.avgLoss.toFixed(2)}`);
    logger.info(`Profit Factor:      ${summary.profitFactor.toFixed(2)}`);
    logger.info(`Max Drawdown:       ${summary.maxDrawdown.toFixed(2)}%`);
    logger.info(`Sharpe Ratio:       ${summary.sharpeRatio.toFixed(2)}`);
    logger.info('========================================\n');
  }
}

export default Backtester;
