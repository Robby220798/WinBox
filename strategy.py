"""
Forex Trading Strategy dengan Multiple Indicators
Target: High Win Rate dengan Risk Management
"""

import pandas as pd
import numpy as np
from ta.trend import MACD, EMAIndicator, SMAIndicator
from ta.momentum import RSIIndicator, StochasticOscillator
from ta.volatility import BollingerBands, AverageTrueRange
from ta.volume import OnBalanceVolumeIndicator


class ForexStrategy:
    """
    Multi-Indicator Trading Strategy
    Kombinasi: Trend Following + Momentum + Volatility
    """
    
    def __init__(self, config=None):
        self.config = config or {}
        
        # Strategy Parameters
        self.rsi_period = self.config.get('rsi_period', 14)
        self.rsi_overbought = self.config.get('rsi_overbought', 70)
        self.rsi_oversold = self.config.get('rsi_oversold', 30)
        
        self.macd_fast = self.config.get('macd_fast', 12)
        self.macd_slow = self.config.get('macd_slow', 26)
        self.macd_signal = self.config.get('macd_signal', 9)
        
        self.ema_fast = self.config.get('ema_fast', 20)
        self.ema_slow = self.config.get('ema_slow', 50)
        self.sma_trend = self.config.get('sma_trend', 200)
        
        self.bb_period = self.config.get('bb_period', 20)
        self.bb_std = self.config.get('bb_std', 2)
        
        self.atr_period = self.config.get('atr_period', 14)
        self.atr_multiplier = self.config.get('atr_multiplier', 2.0)
        
    def calculate_indicators(self, df):
        """
        Calculate all technical indicators
        """
        df = df.copy()
        
        # Trend Indicators
        ema_fast = EMAIndicator(close=df['close'], window=self.ema_fast)
        df['ema_fast'] = ema_fast.ema_indicator()
        
        ema_slow = EMAIndicator(close=df['close'], window=self.ema_slow)
        df['ema_slow'] = ema_slow.ema_indicator()
        
        sma_trend = SMAIndicator(close=df['close'], window=self.sma_trend)
        df['sma_trend'] = sma_trend.sma_indicator()
        
        # MACD
        macd = MACD(
            close=df['close'],
            window_fast=self.macd_fast,
            window_slow=self.macd_slow,
            window_sign=self.macd_signal
        )
        df['macd'] = macd.macd()
        df['macd_signal'] = macd.macd_signal()
        df['macd_diff'] = macd.macd_diff()
        
        # RSI
        rsi = RSIIndicator(close=df['close'], window=self.rsi_period)
        df['rsi'] = rsi.rsi()
        
        # Stochastic
        stoch = StochasticOscillator(
            high=df['high'],
            low=df['low'],
            close=df['close'],
            window=14,
            smooth_window=3
        )
        df['stoch_k'] = stoch.stoch()
        df['stoch_d'] = stoch.stoch_signal()
        
        # Bollinger Bands
        bb = BollingerBands(
            close=df['close'],
            window=self.bb_period,
            window_dev=self.bb_std
        )
        df['bb_upper'] = bb.bollinger_hband()
        df['bb_middle'] = bb.bollinger_mavg()
        df['bb_lower'] = bb.bollinger_lband()
        df['bb_width'] = bb.bollinger_wband()
        
        # ATR for volatility
        atr = AverageTrueRange(
            high=df['high'],
            low=df['low'],
            close=df['close'],
            window=self.atr_period
        )
        df['atr'] = atr.average_true_range()
        
        # Volume
        if 'volume' in df.columns:
            obv = OnBalanceVolumeIndicator(close=df['close'], volume=df['volume'])
            df['obv'] = obv.on_balance_volume()
        
        return df
    
    def identify_trend(self, df):
        """
        Identify market trend: UPTREND, DOWNTREND, SIDEWAYS
        """
        latest = df.iloc[-1]
        
        # Multiple timeframe trend confirmation
        price = latest['close']
        ema_fast = latest['ema_fast']
        ema_slow = latest['ema_slow']
        sma_trend = latest['sma_trend']
        
        # Strong uptrend
        if price > ema_fast > ema_slow > sma_trend:
            return 'UPTREND'
        # Strong downtrend
        elif price < ema_fast < ema_slow < sma_trend:
            return 'DOWNTREND'
        else:
            return 'SIDEWAYS'
    
    def generate_signals(self, df):
        """
        Generate BUY/SELL signals based on multiple indicators
        Returns: 'BUY', 'SELL', or 'NEUTRAL'
        """
        if len(df) < self.sma_trend + 10:
            return 'NEUTRAL', 0
        
        df = self.calculate_indicators(df)
        
        latest = df.iloc[-1]
        prev = df.iloc[-2]
        
        trend = self.identify_trend(df)
        
        # Signal counters
        buy_signals = 0
        sell_signals = 0
        max_signals = 6  # Total number of signal checks
        
        # 1. Trend Direction (Most Important)
        if trend == 'UPTREND':
            buy_signals += 2
        elif trend == 'DOWNTREND':
            sell_signals += 2
        
        # 2. EMA Crossover
        if latest['ema_fast'] > latest['ema_slow'] and prev['ema_fast'] <= prev['ema_slow']:
            buy_signals += 1
        elif latest['ema_fast'] < latest['ema_slow'] and prev['ema_fast'] >= prev['ema_slow']:
            sell_signals += 1
        
        # 3. MACD Crossover
        if latest['macd'] > latest['macd_signal'] and prev['macd'] <= prev['macd_signal']:
            buy_signals += 1
        elif latest['macd'] < latest['macd_signal'] and prev['macd'] >= prev['macd_signal']:
            sell_signals += 1
        
        # 4. RSI Conditions
        if latest['rsi'] < self.rsi_oversold and latest['rsi'] > prev['rsi']:
            buy_signals += 1
        elif latest['rsi'] > self.rsi_overbought and latest['rsi'] < prev['rsi']:
            sell_signals += 1
        
        # 5. Stochastic
        if latest['stoch_k'] < 20 and latest['stoch_k'] > latest['stoch_d']:
            buy_signals += 1
        elif latest['stoch_k'] > 80 and latest['stoch_k'] < latest['stoch_d']:
            sell_signals += 1
        
        # 6. Bollinger Bands
        if latest['close'] < latest['bb_lower'] and trend != 'DOWNTREND':
            buy_signals += 1
        elif latest['close'] > latest['bb_upper'] and trend != 'UPTREND':
            sell_signals += 1
        
        # Calculate signal strength (0-100)
        buy_strength = (buy_signals / max_signals) * 100
        sell_strength = (sell_signals / max_signals) * 100
        
        # Decision Logic: Need at least 60% confirmation
        if buy_signals >= 4 and buy_strength >= 60:
            return 'BUY', buy_strength
        elif sell_signals >= 4 and sell_strength >= 60:
            return 'SELL', sell_strength
        else:
            return 'NEUTRAL', max(buy_strength, sell_strength)
    
    def calculate_stop_loss_take_profit(self, df, signal_type, entry_price, risk_reward_ratio=2.0):
        """
        Calculate dynamic stop loss and take profit based on ATR
        """
        latest = df.iloc[-1]
        atr = latest['atr']
        
        if signal_type == 'BUY':
            stop_loss = entry_price - (atr * self.atr_multiplier)
            take_profit = entry_price + (atr * self.atr_multiplier * risk_reward_ratio)
        elif signal_type == 'SELL':
            stop_loss = entry_price + (atr * self.atr_multiplier)
            take_profit = entry_price - (atr * self.atr_multiplier * risk_reward_ratio)
        else:
            stop_loss = None
            take_profit = None
        
        return stop_loss, take_profit
    
    def should_close_position(self, df, position_type, entry_price):
        """
        Check if we should close current position based on exit signals
        """
        signal, strength = self.generate_signals(df)
        
        # Close long position if sell signal
        if position_type == 'BUY' and signal == 'SELL' and strength >= 60:
            return True, 'Exit signal detected'
        
        # Close short position if buy signal
        if position_type == 'SELL' and signal == 'BUY' and strength >= 60:
            return True, 'Exit signal detected'
        
        # Check for trend reversal
        trend = self.identify_trend(df)
        if position_type == 'BUY' and trend == 'DOWNTREND':
            return True, 'Trend reversal'
        if position_type == 'SELL' and trend == 'UPTREND':
            return True, 'Trend reversal'
        
        return False, ''
