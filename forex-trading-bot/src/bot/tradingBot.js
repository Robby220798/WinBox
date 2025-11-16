import logger from '../utils/logger.js';
import { RiskManager } from '../utils/riskManager.js';

/**
 * Main Trading Bot
 * Coordinates all components and executes trades
 */
export class TradingBot {
  constructor(config, broker, strategy, indicators) {
    this.config = config;
    this.broker = broker;
    this.strategy = strategy;
    this.indicators = indicators;
    this.riskManager = new RiskManager(config);
    this.isRunning = false;
    this.checkInterval = 60000; // Check every minute
  }

  /**
   * Start the trading bot
   */
  async start() {
    try {
      logger.info('========================================');
      logger.info('    FOREX TRADING BOT XL1 STARTED');
      logger.info('========================================');

      if (this.config.bot.dryRun) {
        logger.warn('Running in DRY RUN mode - No real trades will be placed');
      }

      // Verify broker connection
      const account = await this.broker.getAccount();
      logger.info(`Connected to broker: ${this.config.broker.name}`);
      logger.info(`Account ID: ${account.id}`);

      const balance = await this.broker.getBalance();
      logger.info(`Account Balance: $${balance.balance.toFixed(2)}`);
      logger.info(`Margin Available: $${balance.marginAvailable.toFixed(2)}`);

      logger.info(`Trading Pairs: ${this.config.trading.pairs.join(', ')}`);
      logger.info(`Timeframe: ${this.config.trading.timeframe}`);
      logger.info(`Risk per Trade: ${this.config.trading.riskPerTrade}%`);
      logger.info(`Max Daily Loss: ${this.config.trading.maxDailyLoss}%`);
      logger.info('========================================\n');

      this.isRunning = true;

      // Start main loop
      this.mainLoop();

    } catch (error) {
      logger.error('Failed to start bot:', error);
      throw error;
    }
  }

  /**
   * Stop the trading bot
   */
  async stop() {
    logger.info('Stopping trading bot...');
    this.isRunning = false;

    // Close all open positions if requested
    const positions = this.riskManager.getOpenPositions();
    if (positions.length > 0) {
      logger.info(`Closing ${positions.length} open positions...`);
      for (const position of positions) {
        await this.closePosition(position.instrument);
      }
    }

    logger.info('Trading bot stopped');
  }

  /**
   * Main trading loop
   */
  async mainLoop() {
    while (this.isRunning) {
      try {
        await this.checkMarkets();
        await this.sleep(this.checkInterval);
      } catch (error) {
        logger.error('Error in main loop:', error);
        await this.sleep(this.checkInterval);
      }
    }
  }

  /**
   * Check all trading pairs for opportunities
   */
  async checkMarkets() {
    logger.debug('Checking markets...');

    // Get account balance
    const balance = await this.broker.getBalance();

    // Check if can trade
    const canTrade = this.riskManager.canOpenTrade(balance.balance);
    if (!canTrade.canTrade) {
      logger.warn(`Cannot trade: ${canTrade.reason}`);
      return;
    }

    // Check each trading pair
    for (const pair of this.config.trading.pairs) {
      try {
        await this.analyzePair(pair, balance.balance);
      } catch (error) {
        logger.error(`Error analyzing ${pair}:`, error.message);
      }
    }

    // Update open positions
    await this.updateOpenPositions();

    // Log daily stats
    const stats = this.riskManager.getDailyStats();
    logger.info(`Daily Stats - PnL: $${stats.dailyPnL.toFixed(2)} | Trades: ${stats.dailyTrades} | Open: ${stats.openPositions}`);
  }

  /**
   * Analyze a trading pair
   */
  async analyzePair(instrument, accountBalance) {
    logger.debug(`Analyzing ${instrument}...`);

    // Get historical candles
    const candles = await this.broker.getCandles(
      instrument,
      500,
      this.config.trading.timeframe
    );

    // Analyze with strategy
    const analysis = this.strategy.analyze(candles);

    logger.debug(`${instrument} - Signal: ${analysis.signal} | Confidence: ${analysis.confidence.toFixed(2)}%`);

    // Check if we have a strong signal
    if (analysis.signal !== 'hold' && analysis.confidence >= 60) {
      const currentPrice = await this.broker.getCurrentPrice(instrument);

      // Calculate position size
      const positionSize = this.riskManager.calculatePositionSize(
        accountBalance,
        analysis.stopLoss,
        currentPrice.ask
      );

      // Calculate stop loss and take profit
      const sltp = this.riskManager.calculateStopLossAndTakeProfit(
        currentPrice.ask,
        analysis.signal,
        analysis.indicators.atr
      );

      // Check risk/reward ratio
      if (this.riskManager.isRiskRewardAcceptable(sltp.riskRewardRatio)) {
        logger.info(`\n🎯 TRADING OPPORTUNITY DETECTED 🎯`);
        logger.info(`Pair: ${instrument}`);
        logger.info(`Signal: ${analysis.signal.toUpperCase()}`);
        logger.info(`Confidence: ${analysis.confidence.toFixed(2)}%`);
        logger.info(`Entry Price: ${currentPrice.ask}`);
        logger.info(`Stop Loss: ${sltp.stopLoss}`);
        logger.info(`Take Profit: ${sltp.takeProfit}`);
        logger.info(`Risk/Reward: 1:${sltp.riskRewardRatio.toFixed(2)}`);
        logger.info(`Position Size: ${positionSize} units\n`);

        if (!this.config.bot.dryRun) {
          await this.openPosition(
            instrument,
            analysis.signal,
            positionSize,
            sltp.stopLoss,
            sltp.takeProfit,
            currentPrice.ask
          );
        } else {
          logger.info('DRY RUN - Trade not executed');
        }
      } else {
        logger.debug(`${instrument} - Risk/Reward ratio not acceptable: 1:${sltp.riskRewardRatio.toFixed(2)}`);
      }
    }
  }

  /**
   * Open a new position
   */
  async openPosition(instrument, signal, units, stopLoss, takeProfit, entryPrice) {
    try {
      const orderUnits = signal === 'buy' ? units : -units;

      const order = await this.broker.placeOrder(
        instrument,
        orderUnits,
        'MARKET',
        stopLoss,
        takeProfit
      );

      logger.info(`✅ Position opened: ${signal.toUpperCase()} ${units} ${instrument}`);
      logger.info(`Order ID: ${order.orderId}`);
      logger.info(`Entry Price: ${order.price}`);

      // Track position
      this.riskManager.addPosition({
        instrument,
        type: signal,
        units,
        entryPrice: order.price,
        stopLoss,
        takeProfit,
        orderId: order.orderId
      });

    } catch (error) {
      logger.error(`Failed to open position for ${instrument}:`, error.message);
    }
  }

  /**
   * Close a position
   */
  async closePosition(instrument) {
    try {
      const position = this.riskManager.getOpenPositions().find(p => p.instrument === instrument);

      if (!position) {
        logger.warn(`No open position found for ${instrument}`);
        return;
      }

      const result = await this.broker.closePosition(
        instrument,
        position.type === 'buy' ? 'ALL' : null,
        position.type === 'sell' ? 'ALL' : null
      );

      logger.info(`✅ Position closed: ${instrument}`);

      // Calculate profit
      const profit = position.unrealizedPnL || 0;
      this.riskManager.recordTradeResult(profit);
      this.riskManager.removePosition(instrument);

      logger.info(`Profit/Loss: $${profit.toFixed(2)}`);

    } catch (error) {
      logger.error(`Failed to close position for ${instrument}:`, error.message);
    }
  }

  /**
   * Update open positions
   */
  async updateOpenPositions() {
    try {
      const brokerPositions = await this.broker.getPositions();

      for (const position of this.riskManager.getOpenPositions()) {
        const brokerPos = brokerPositions.find(p => p.instrument === position.instrument);

        if (brokerPos) {
          // Update unrealized P&L
          this.riskManager.updatePositionPnL(position.instrument, brokerPos.unrealizedPL);

          // Check trailing stop
          const currentPrice = await this.broker.getCurrentPrice(position.instrument);
          const newStopLoss = this.riskManager.calculateTrailingStop(
            position,
            currentPrice.bid
          );

          if (newStopLoss) {
            logger.info(`Updating trailing stop for ${position.instrument}: ${newStopLoss}`);
            // Update stop loss via broker
            const trades = await this.broker.getTrades();
            const trade = trades.find(t => t.instrument === position.instrument);
            if (trade) {
              await this.broker.modifyTrade(trade.tradeId, newStopLoss, position.takeProfit);
              position.stopLoss = newStopLoss;
            }
          }

          // Check for exit signals
          const candles = await this.broker.getCandles(
            position.instrument,
            100,
            this.config.trading.timeframe
          );

          const indicators = this.indicators.getAllIndicators(candles);
          const shouldExit = this.strategy.shouldExit(
            position,
            currentPrice.bid,
            indicators
          );

          if (shouldExit.exit) {
            logger.info(`Exit signal for ${position.instrument}: ${shouldExit.reason}`);
            await this.closePosition(position.instrument);
          }
        }
      }
    } catch (error) {
      logger.error('Error updating positions:', error.message);
    }
  }

  /**
   * Sleep helper
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get bot status
   */
  getStatus() {
    return {
      isRunning: this.isRunning,
      openPositions: this.riskManager.getOpenPositions(),
      dailyStats: this.riskManager.getDailyStats()
    };
  }
}

export default TradingBot;
