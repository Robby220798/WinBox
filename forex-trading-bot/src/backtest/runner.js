import config from '../config/config.js';
import { OandaBroker } from '../brokers/oandaBroker.js';
import { TechnicalIndicators } from '../indicators/technicalIndicators.js';
import { AdvancedStrategy } from '../strategies/advancedStrategy.js';
import { Backtester } from './backtester.js';
import logger from '../utils/logger.js';

/**
 * Backtest Runner
 * Runs backtests on historical forex data
 */
async function runBacktest() {
  try {
    logger.info('Starting backtest...');

    // Initialize components
    const broker = new OandaBroker(config);
    const indicators = new TechnicalIndicators(config);
    const strategy = new AdvancedStrategy(config, indicators);

    // Get historical data
    const instrument = 'EUR_USD';
    const granularity = 'H1';
    const count = 5000; // ~200 days of hourly data

    logger.info(`Fetching historical data for ${instrument}...`);
    const candles = await broker.getCandles(instrument, count, granularity);

    logger.info(`Received ${candles.length} candles`);

    // Run backtest
    const backtester = new Backtester(strategy, 10000);
    const report = await backtester.run(candles);

    // Save report to file
    const fs = await import('fs');
    const path = await import('path');
    const { fileURLToPath } = await import('url');
    const { dirname } = path;

    const __filename = fileURLToPath(import.meta.url);
    const __dirname = dirname(__filename);

    const reportPath = path.join(__dirname, '../../data/backtest_report.json');
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

    logger.info(`Backtest report saved to: ${reportPath}`);

    // Additional analysis
    logger.info('\n=== Trade Distribution ===');
    const takeProfit = report.trades.filter(t => t.exitReason === 'take_profit').length;
    const stopLoss = report.trades.filter(t => t.exitReason === 'stop_loss').length;

    logger.info(`Take Profit exits: ${takeProfit} (${((takeProfit / report.summary.totalTrades) * 100).toFixed(2)}%)`);
    logger.info(`Stop Loss exits:   ${stopLoss} (${((stopLoss / report.summary.totalTrades) * 100).toFixed(2)}%)`);

    return report;
  } catch (error) {
    logger.error('Backtest error:', error);
    throw error;
  }
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  runBacktest()
    .then(() => {
      logger.info('Backtest completed successfully');
      process.exit(0);
    })
    .catch(error => {
      logger.error('Backtest failed:', error);
      process.exit(1);
    });
}

export default runBacktest;
