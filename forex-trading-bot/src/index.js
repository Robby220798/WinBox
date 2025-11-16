import config from './config/config.js';
import { OandaBroker } from './brokers/oandaBroker.js';
import { TechnicalIndicators } from './indicators/technicalIndicators.js';
import { AdvancedStrategy } from './strategies/advancedStrategy.js';
import { TradingBot } from './bot/tradingBot.js';
import logger from './utils/logger.js';

/**
 * Main Entry Point for Forex Trading Bot
 */
async function main() {
  try {
    logger.info('Initializing Forex Trading Bot XL1...');

    // Validate configuration
    if (!config.broker.oanda.apiKey || !config.broker.oanda.accountId) {
      logger.error('Missing OANDA API credentials. Please configure .env file');
      logger.info('Copy .env.example to .env and fill in your credentials');
      process.exit(1);
    }

    // Initialize components
    const broker = new OandaBroker(config);
    const indicators = new TechnicalIndicators(config);
    const strategy = new AdvancedStrategy(config, indicators);

    // Create bot instance
    const bot = new TradingBot(config, broker, strategy, indicators);

    // Handle graceful shutdown
    process.on('SIGINT', async () => {
      logger.info('\nReceived SIGINT signal');
      await bot.stop();
      process.exit(0);
    });

    process.on('SIGTERM', async () => {
      logger.info('\nReceived SIGTERM signal');
      await bot.stop();
      process.exit(0);
    });

    // Start the bot
    await bot.start();

  } catch (error) {
    logger.error('Fatal error:', error);
    process.exit(1);
  }
}

// Run the bot
main();

export default main;
