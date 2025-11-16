import {
  RSI,
  EMA,
  MACD,
  BollingerBands,
  ATR,
  SMA,
  Stochastic,
  ADX
} from 'technicalindicators';

export class TechnicalIndicators {
  constructor(config) {
    this.config = config;
  }

  /**
   * Calculate RSI (Relative Strength Index)
   */
  calculateRSI(prices, period = 14) {
    return RSI.calculate({
      values: prices,
      period: period
    });
  }

  /**
   * Calculate EMA (Exponential Moving Average)
   */
  calculateEMA(prices, period) {
    return EMA.calculate({
      values: prices,
      period: period
    });
  }

  /**
   * Calculate MACD (Moving Average Convergence Divergence)
   */
  calculateMACD(prices) {
    return MACD.calculate({
      values: prices,
      fastPeriod: 12,
      slowPeriod: 26,
      signalPeriod: 9,
      SimpleMAOscillator: false,
      SimpleMASignal: false
    });
  }

  /**
   * Calculate Bollinger Bands
   */
  calculateBollingerBands(prices, period = 20, stdDev = 2) {
    return BollingerBands.calculate({
      values: prices,
      period: period,
      stdDev: stdDev
    });
  }

  /**
   * Calculate ATR (Average True Range)
   */
  calculateATR(high, low, close, period = 14) {
    return ATR.calculate({
      high: high,
      low: low,
      close: close,
      period: period
    });
  }

  /**
   * Calculate SMA (Simple Moving Average)
   */
  calculateSMA(prices, period) {
    return SMA.calculate({
      values: prices,
      period: period
    });
  }

  /**
   * Calculate Stochastic Oscillator
   */
  calculateStochastic(high, low, close, period = 14, signalPeriod = 3) {
    return Stochastic.calculate({
      high: high,
      low: low,
      close: close,
      period: period,
      signalPeriod: signalPeriod
    });
  }

  /**
   * Calculate ADX (Average Directional Index)
   */
  calculateADX(high, low, close, period = 14) {
    return ADX.calculate({
      high: high,
      low: low,
      close: close,
      period: period
    });
  }

  /**
   * Get all indicators for analysis
   */
  getAllIndicators(candles) {
    const close = candles.map(c => c.close);
    const high = candles.map(c => c.high);
    const low = candles.map(c => c.low);
    const open = candles.map(c => c.open);

    const rsi = this.calculateRSI(close, this.config.strategy.rsi.period);
    const emaFast = this.calculateEMA(close, this.config.strategy.ema.fast);
    const emaSlow = this.calculateEMA(close, this.config.strategy.ema.slow);
    const macd = this.calculateMACD(close);
    const bb = this.calculateBollingerBands(
      close,
      this.config.strategy.bollingerBands.period,
      this.config.strategy.bollingerBands.stdDev
    );
    const atr = this.calculateATR(high, low, close, this.config.strategy.atr.period);
    const stochastic = this.calculateStochastic(high, low, close);
    const adx = this.calculateADX(high, low, close);

    return {
      rsi: rsi[rsi.length - 1],
      emaFast: emaFast[emaFast.length - 1],
      emaSlow: emaSlow[emaSlow.length - 1],
      macd: macd[macd.length - 1],
      bollingerBands: bb[bb.length - 1],
      atr: atr[atr.length - 1],
      stochastic: stochastic[stochastic.length - 1],
      adx: adx[adx.length - 1],
      currentPrice: close[close.length - 1]
    };
  }
}

export default TechnicalIndicators;
