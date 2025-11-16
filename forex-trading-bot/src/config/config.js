import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: join(__dirname, '../../.env') });

export const config = {
  broker: {
    name: process.env.BROKER || 'OANDA',
    oanda: {
      apiKey: process.env.OANDA_API_KEY || '',
      accountId: process.env.OANDA_ACCOUNT_ID || '',
      practice: process.env.OANDA_PRACTICE === 'true',
      apiUrl: process.env.OANDA_API_URL || 'https://api-fxpractice.oanda.com'
    }
  },

  trading: {
    pairs: (process.env.TRADE_PAIRS || 'EUR_USD,GBP_USD,USD_JPY').split(','),
    riskPerTrade: parseFloat(process.env.RISK_PER_TRADE || '2'),
    maxDailyLoss: parseFloat(process.env.MAX_DAILY_LOSS || '6'),
    maxOpenTrades: parseInt(process.env.MAX_OPEN_TRADES || '3'),
    positionSize: parseInt(process.env.POSITION_SIZE || '1000'),
    timeframe: process.env.TIMEFRAME || 'H1'
  },

  strategy: {
    rsi: {
      period: parseInt(process.env.RSI_PERIOD || '14'),
      oversold: parseInt(process.env.RSI_OVERSOLD || '30'),
      overbought: parseInt(process.env.RSI_OVERBOUGHT || '70')
    },
    ema: {
      fast: parseInt(process.env.EMA_FAST || '12'),
      slow: parseInt(process.env.EMA_SLOW || '26')
    },
    macd: {
      fastPeriod: 12,
      slowPeriod: 26,
      signalPeriod: parseInt(process.env.MACD_SIGNAL || '9')
    },
    bollingerBands: {
      period: parseInt(process.env.BB_PERIOD || '20'),
      stdDev: parseInt(process.env.BB_STD || '2')
    },
    atr: {
      period: parseInt(process.env.ATR_PERIOD || '14')
    }
  },

  riskManagement: {
    stopLossATRMultiplier: parseFloat(process.env.STOP_LOSS_ATR_MULTIPLIER || '2'),
    takeProfitATRMultiplier: parseFloat(process.env.TAKE_PROFIT_ATR_MULTIPLIER || '3'),
    trailingStopEnabled: process.env.TRAILING_STOP_ENABLED === 'true',
    trailingStopDistance: parseInt(process.env.TRAILING_STOP_DISTANCE || '50')
  },

  bot: {
    dryRun: process.env.DRY_RUN !== 'false',
    logLevel: process.env.LOG_LEVEL || 'info'
  },

  notifications: {
    telegram: {
      enabled: process.env.TELEGRAM_ENABLED === 'true',
      botToken: process.env.TELEGRAM_BOT_TOKEN || '',
      chatId: process.env.TELEGRAM_CHAT_ID || ''
    }
  }
};

export default config;
