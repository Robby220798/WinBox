import logger from '../utils/logger.js';

/**
 * Advanced Trading Strategy with Multiple Confirmations
 * Target: 85% Win Rate
 *
 * Strategy combines:
 * - Trend following (EMA crossover)
 * - Momentum (RSI, MACD)
 * - Volatility (Bollinger Bands, ATR)
 * - Strength (ADX, Stochastic)
 */
export class AdvancedStrategy {
  constructor(config, indicators) {
    this.config = config;
    this.indicators = indicators;
    this.name = 'Advanced Multi-Indicator Strategy';
  }

  /**
   * Analyze market and generate trading signal
   */
  analyze(candles) {
    const indicatorData = this.indicators.getAllIndicators(candles);

    logger.debug('Indicator Data:', indicatorData);

    const signals = {
      trend: this.analyzeTrend(indicatorData),
      momentum: this.analyzeMomentum(indicatorData),
      volatility: this.analyzeVolatility(indicatorData),
      strength: this.analyzeStrength(indicatorData)
    };

    const decision = this.makeDecision(signals, indicatorData);

    return {
      signal: decision.signal,
      confidence: decision.confidence,
      indicators: indicatorData,
      signals: signals,
      stopLoss: decision.stopLoss,
      takeProfit: decision.takeProfit
    };
  }

  /**
   * Analyze trend using EMA and MACD
   */
  analyzeTrend(data) {
    const signals = {
      ema: 'neutral',
      macd: 'neutral',
      overall: 'neutral'
    };

    // EMA Crossover
    if (data.emaFast > data.emaSlow) {
      signals.ema = 'bullish';
    } else if (data.emaFast < data.emaSlow) {
      signals.ema = 'bearish';
    }

    // MACD Signal
    if (data.macd && data.macd.MACD > data.macd.signal) {
      signals.macd = 'bullish';
    } else if (data.macd && data.macd.MACD < data.macd.signal) {
      signals.macd = 'bearish';
    }

    // Overall trend
    if (signals.ema === 'bullish' && signals.macd === 'bullish') {
      signals.overall = 'strong_bullish';
    } else if (signals.ema === 'bearish' && signals.macd === 'bearish') {
      signals.overall = 'strong_bearish';
    } else if (signals.ema === 'bullish' || signals.macd === 'bullish') {
      signals.overall = 'weak_bullish';
    } else if (signals.ema === 'bearish' || signals.macd === 'bearish') {
      signals.overall = 'weak_bearish';
    }

    return signals;
  }

  /**
   * Analyze momentum using RSI and Stochastic
   */
  analyzeMomentum(data) {
    const signals = {
      rsi: 'neutral',
      stochastic: 'neutral',
      overall: 'neutral'
    };

    // RSI Analysis
    if (data.rsi < this.config.strategy.rsi.oversold) {
      signals.rsi = 'oversold';
    } else if (data.rsi > this.config.strategy.rsi.overbought) {
      signals.rsi = 'overbought';
    } else if (data.rsi > 50) {
      signals.rsi = 'bullish';
    } else if (data.rsi < 50) {
      signals.rsi = 'bearish';
    }

    // Stochastic Analysis
    if (data.stochastic && data.stochastic.k < 20) {
      signals.stochastic = 'oversold';
    } else if (data.stochastic && data.stochastic.k > 80) {
      signals.stochastic = 'overbought';
    } else if (data.stochastic && data.stochastic.k > data.stochastic.d) {
      signals.stochastic = 'bullish';
    } else if (data.stochastic && data.stochastic.k < data.stochastic.d) {
      signals.stochastic = 'bearish';
    }

    // Overall momentum
    if (signals.rsi === 'oversold' && signals.stochastic === 'oversold') {
      signals.overall = 'strong_oversold';
    } else if (signals.rsi === 'overbought' && signals.stochastic === 'overbought') {
      signals.overall = 'strong_overbought';
    } else if (signals.rsi === 'bullish' || signals.stochastic === 'bullish') {
      signals.overall = 'bullish';
    } else if (signals.rsi === 'bearish' || signals.stochastic === 'bearish') {
      signals.overall = 'bearish';
    }

    return signals;
  }

  /**
   * Analyze volatility using Bollinger Bands and ATR
   */
  analyzeVolatility(data) {
    const signals = {
      bb: 'neutral',
      atr: 'normal',
      overall: 'neutral'
    };

    // Bollinger Bands
    if (data.bollingerBands) {
      const { lower, middle, upper } = data.bollingerBands;
      const price = data.currentPrice;

      if (price <= lower) {
        signals.bb = 'oversold';
      } else if (price >= upper) {
        signals.bb = 'overbought';
      } else if (price > middle) {
        signals.bb = 'above_middle';
      } else if (price < middle) {
        signals.bb = 'below_middle';
      }
    }

    // ATR for volatility assessment
    if (data.atr) {
      const atrPercent = (data.atr / data.currentPrice) * 100;
      if (atrPercent > 1.5) {
        signals.atr = 'high';
      } else if (atrPercent < 0.5) {
        signals.atr = 'low';
      }
    }

    signals.overall = signals.bb;
    return signals;
  }

  /**
   * Analyze market strength using ADX
   */
  analyzeStrength(data) {
    const signals = {
      adx: 'neutral',
      overall: 'neutral'
    };

    if (data.adx) {
      if (data.adx.adx > 25) {
        signals.adx = 'strong_trend';
      } else if (data.adx.adx > 20) {
        signals.adx = 'moderate_trend';
      } else {
        signals.adx = 'weak_trend';
      }

      if (data.adx.pdi > data.adx.mdi) {
        signals.overall = signals.adx === 'strong_trend' ? 'strong_bullish' : 'weak_bullish';
      } else if (data.adx.pdi < data.adx.mdi) {
        signals.overall = signals.adx === 'strong_trend' ? 'strong_bearish' : 'weak_bearish';
      }
    }

    return signals;
  }

  /**
   * Make final trading decision based on all signals
   * Requires multiple confirmations for high win rate
   */
  makeDecision(signals, data) {
    let bullishScore = 0;
    let bearishScore = 0;

    // Trend scoring (highest weight)
    if (signals.trend.overall === 'strong_bullish') bullishScore += 3;
    else if (signals.trend.overall === 'weak_bullish') bullishScore += 1;
    else if (signals.trend.overall === 'strong_bearish') bearishScore += 3;
    else if (signals.trend.overall === 'weak_bearish') bearishScore += 1;

    // Momentum scoring
    if (signals.momentum.overall === 'strong_oversold') bullishScore += 2;
    else if (signals.momentum.overall === 'bullish') bullishScore += 1;
    else if (signals.momentum.overall === 'strong_overbought') bearishScore += 2;
    else if (signals.momentum.overall === 'bearish') bearishScore += 1;

    // Volatility scoring
    if (signals.volatility.overall === 'oversold') bullishScore += 1;
    else if (signals.volatility.overall === 'overbought') bearishScore += 1;

    // Strength scoring
    if (signals.strength.overall === 'strong_bullish') bullishScore += 2;
    else if (signals.strength.overall === 'weak_bullish') bullishScore += 1;
    else if (signals.strength.overall === 'strong_bearish') bearishScore += 2;
    else if (signals.strength.overall === 'weak_bearish') bearishScore += 1;

    // Decision making - require high score for signal
    const minScore = 5; // High threshold for 85% win rate
    let signal = 'hold';
    let confidence = 0;

    if (bullishScore >= minScore && bullishScore > bearishScore) {
      signal = 'buy';
      confidence = Math.min((bullishScore / 9) * 100, 100);
    } else if (bearishScore >= minScore && bearishScore > bullishScore) {
      signal = 'sell';
      confidence = Math.min((bearishScore / 9) * 100, 100);
    }

    // Calculate stop loss and take profit based on ATR
    const atr = data.atr || 0.001;
    const stopLoss = atr * this.config.riskManagement.stopLossATRMultiplier;
    const takeProfit = atr * this.config.riskManagement.takeProfitATRMultiplier;

    logger.info(`Decision: ${signal} | Confidence: ${confidence.toFixed(2)}% | Bull Score: ${bullishScore} | Bear Score: ${bearishScore}`);

    return {
      signal,
      confidence,
      stopLoss,
      takeProfit,
      bullishScore,
      bearishScore
    };
  }

  /**
   * Check if should exit position
   */
  shouldExit(position, currentPrice, indicators) {
    const { entryPrice, type, stopLoss, takeProfit } = position;

    if (type === 'buy') {
      // Check stop loss
      if (currentPrice <= entryPrice - stopLoss) {
        return { exit: true, reason: 'stop_loss' };
      }
      // Check take profit
      if (currentPrice >= entryPrice + takeProfit) {
        return { exit: true, reason: 'take_profit' };
      }
      // Check for trend reversal
      if (indicators.rsi > 70 && indicators.macd.MACD < indicators.macd.signal) {
        return { exit: true, reason: 'trend_reversal' };
      }
    } else if (type === 'sell') {
      // Check stop loss
      if (currentPrice >= entryPrice + stopLoss) {
        return { exit: true, reason: 'stop_loss' };
      }
      // Check take profit
      if (currentPrice <= entryPrice - takeProfit) {
        return { exit: true, reason: 'take_profit' };
      }
      // Check for trend reversal
      if (indicators.rsi < 30 && indicators.macd.MACD > indicators.macd.signal) {
        return { exit: true, reason: 'trend_reversal' };
      }
    }

    return { exit: false, reason: null };
  }
}

export default AdvancedStrategy;
