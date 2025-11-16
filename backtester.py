"""
Backtesting Engine untuk Forex Trading Strategy
Test strategy dengan historical data
"""

import pandas as pd
import numpy as np
from datetime import datetime, timedelta
import json
from strategy import ForexStrategy
from risk_manager import RiskManager


class Backtester:
    """
    Backtest trading strategy dengan historical data
    """
    
    def __init__(self, strategy, risk_manager, initial_balance=10000):
        self.strategy = strategy
        self.risk_manager = risk_manager
        self.initial_balance = initial_balance
        self.balance = initial_balance
        
        # Trade tracking
        self.trades = []
        self.open_position = None
        self.equity_curve = []
        
    def load_data(self, filepath):
        """
        Load historical data from CSV
        Expected columns: time, open, high, low, close, volume
        """
        try:
            df = pd.read_csv(filepath)
            
            # Ensure required columns exist
            required_cols = ['time', 'open', 'high', 'low', 'close']
            for col in required_cols:
                if col not in df.columns:
                    raise ValueError(f"Missing required column: {col}")
            
            # Convert time to datetime
            df['time'] = pd.to_datetime(df['time'])
            df = df.sort_values('time').reset_index(drop=True)
            
            print(f"Loaded {len(df)} bars of historical data")
            print(f"Date range: {df['time'].min()} to {df['time'].max()}")
            
            return df
            
        except Exception as e:
            print(f"Error loading data: {e}")
            return None
    
    def generate_sample_data(self, symbol='EURUSD', days=365):
        """
        Generate sample data for testing (when real data not available)
        """
        print(f"Generating {days} days of sample data for {symbol}...")
        
        # Generate dates
        end_date = datetime.now()
        start_date = end_date - timedelta(days=days)
        dates = pd.date_range(start=start_date, end=end_date, freq='1H')
        
        # Generate realistic price data using random walk
        np.random.seed(42)
        returns = np.random.normal(0.0001, 0.01, len(dates))
        
        # Starting price
        if symbol == 'EURUSD':
            start_price = 1.1000
        elif symbol == 'GBPUSD':
            start_price = 1.3000
        elif symbol == 'USDJPY':
            start_price = 110.00
        else:
            start_price = 1.0000
        
        # Generate OHLC data
        close_prices = start_price * (1 + returns).cumprod()
        
        data = []
        for i, date in enumerate(dates):
            close = close_prices[i]
            high = close * (1 + abs(np.random.normal(0, 0.002)))
            low = close * (1 - abs(np.random.normal(0, 0.002)))
            open_price = close_prices[i-1] if i > 0 else start_price
            volume = np.random.randint(1000, 10000)
            
            data.append({
                'time': date,
                'open': open_price,
                'high': high,
                'low': low,
                'close': close,
                'volume': volume
            })
        
        df = pd.DataFrame(data)
        print(f"Generated {len(df)} bars")
        
        return df
    
    def run_backtest(self, df, verbose=True):
        """
        Run backtest on historical data
        """
        print("\n" + "="*60)
        print("STARTING BACKTEST")
        print("="*60)
        
        self.balance = self.initial_balance
        self.trades = []
        self.open_position = None
        self.equity_curve = [{'time': df.iloc[0]['time'], 'balance': self.balance}]
        
        # Need enough data for indicators
        min_bars = 250
        
        for i in range(min_bars, len(df)):
            current_bar = df.iloc[i]
            historical_data = df.iloc[:i+1].copy()
            
            # Check if we have open position
            if self.open_position:
                self._check_exit(current_bar, historical_data, verbose)
            else:
                self._check_entry(current_bar, historical_data, verbose)
            
            # Record equity
            self.equity_curve.append({
                'time': current_bar['time'],
                'balance': self.balance
            })
        
        # Close any remaining position
        if self.open_position:
            self._force_close_position(df.iloc[-1], "End of backtest")
        
        # Calculate statistics
        stats = self._calculate_statistics()
        
        return stats
    
    def _check_entry(self, current_bar, historical_data, verbose):
        """
        Check for entry signals
        """
        signal, strength = self.strategy.generate_signals(historical_data)
        
        if signal in ['BUY', 'SELL']:
            # Validate trade with risk manager
            can_trade, reason = self.risk_manager.validate_trade(self.balance, 0)
            
            if not can_trade:
                if verbose:
                    print(f"[{current_bar['time']}] Trade rejected: {reason}")
                return
            
            # Calculate stop loss and take profit
            entry_price = current_bar['close']
            stop_loss, take_profit = self.strategy.calculate_stop_loss_take_profit(
                historical_data, signal, entry_price, self.risk_manager.risk_reward_ratio
            )
            
            # Calculate position size
            lot_size = self.risk_manager.calculate_position_size(
                self.balance, entry_price, stop_loss
            )
            
            # Open position
            self.open_position = {
                'type': signal,
                'entry_time': current_bar['time'],
                'entry_price': entry_price,
                'stop_loss': stop_loss,
                'take_profit': take_profit,
                'lot_size': lot_size,
                'signal_strength': strength
            }
            
            if verbose:
                print(f"\n[{current_bar['time']}] 🔔 {signal} SIGNAL (Strength: {strength:.1f}%)")
                print(f"  Entry: {entry_price:.5f}")
                print(f"  Stop Loss: {stop_loss:.5f}")
                print(f"  Take Profit: {take_profit:.5f}")
                print(f"  Lot Size: {lot_size}")
    
    def _check_exit(self, current_bar, historical_data, verbose):
        """
        Check for exit conditions (stop loss, take profit, or exit signal)
        """
        if not self.open_position:
            return
        
        pos = self.open_position
        current_price = current_bar['close']
        high = current_bar['high']
        low = current_bar['low']
        
        # Check stop loss and take profit
        if pos['type'] == 'BUY':
            # Check if stop loss hit
            if low <= pos['stop_loss']:
                self._close_position(current_bar, pos['stop_loss'], "Stop Loss", verbose)
                return
            
            # Check if take profit hit
            if high >= pos['take_profit']:
                self._close_position(current_bar, pos['take_profit'], "Take Profit", verbose)
                return
        
        elif pos['type'] == 'SELL':
            # Check if stop loss hit
            if high >= pos['stop_loss']:
                self._close_position(current_bar, pos['stop_loss'], "Stop Loss", verbose)
                return
            
            # Check if take profit hit
            if low <= pos['take_profit']:
                self._close_position(current_bar, pos['take_profit'], "Take Profit", verbose)
                return
        
        # Check for exit signal
        should_exit, reason = self.strategy.should_close_position(
            historical_data, pos['type'], pos['entry_price']
        )
        
        if should_exit:
            self._close_position(current_bar, current_price, reason, verbose)
    
    def _close_position(self, current_bar, exit_price, reason, verbose):
        """
        Close current position and record trade
        """
        pos = self.open_position
        
        # Calculate profit/loss
        if pos['type'] == 'BUY':
            pnl = (exit_price - pos['entry_price']) * pos['lot_size'] * 100000  # Standard lot
        else:  # SELL
            pnl = (pos['entry_price'] - exit_price) * pos['lot_size'] * 100000
        
        # Update balance
        self.balance += pnl
        
        # Record trade
        trade = {
            'entry_time': pos['entry_time'],
            'exit_time': current_bar['time'],
            'type': pos['type'],
            'entry_price': pos['entry_price'],
            'exit_price': exit_price,
            'stop_loss': pos['stop_loss'],
            'take_profit': pos['take_profit'],
            'lot_size': pos['lot_size'],
            'pnl': pnl,
            'balance': self.balance,
            'exit_reason': reason,
            'signal_strength': pos['signal_strength']
        }
        
        self.trades.append(trade)
        
        # Update risk manager
        self.risk_manager.record_trade_result(pnl, self.balance)
        
        if verbose:
            result = "✅ WIN" if pnl > 0 else "❌ LOSS"
            print(f"\n[{current_bar['time']}] {result} - {reason}")
            print(f"  Exit: {exit_price:.5f}")
            print(f"  P&L: ${pnl:.2f}")
            print(f"  Balance: ${self.balance:.2f}")
        
        # Clear position
        self.open_position = None
    
    def _force_close_position(self, current_bar, reason):
        """
        Force close position at end of backtest
        """
        if self.open_position:
            self._close_position(current_bar, current_bar['close'], reason, True)
    
    def _calculate_statistics(self):
        """
        Calculate backtest statistics
        """
        if not self.trades:
            return {
                'error': 'No trades executed',
                'total_trades': 0
            }
        
        df_trades = pd.DataFrame(self.trades)
        
        # Basic stats
        total_trades = len(df_trades)
        winning_trades = len(df_trades[df_trades['pnl'] > 0])
        losing_trades = len(df_trades[df_trades['pnl'] < 0])
        
        win_rate = (winning_trades / total_trades * 100) if total_trades > 0 else 0
        
        # P&L stats
        total_pnl = df_trades['pnl'].sum()
        avg_win = df_trades[df_trades['pnl'] > 0]['pnl'].mean() if winning_trades > 0 else 0
        avg_loss = df_trades[df_trades['pnl'] < 0]['pnl'].mean() if losing_trades > 0 else 0
        
        # Profit factor
        gross_profit = df_trades[df_trades['pnl'] > 0]['pnl'].sum()
        gross_loss = abs(df_trades[df_trades['pnl'] < 0]['pnl'].sum())
        profit_factor = gross_profit / gross_loss if gross_loss > 0 else 0
        
        # Drawdown
        equity_df = pd.DataFrame(self.equity_curve)
        equity_df['peak'] = equity_df['balance'].cummax()
        equity_df['drawdown'] = (equity_df['balance'] - equity_df['peak']) / equity_df['peak'] * 100
        max_drawdown = equity_df['drawdown'].min()
        
        # Return
        total_return = ((self.balance - self.initial_balance) / self.initial_balance) * 100
        
        stats = {
            'initial_balance': self.initial_balance,
            'final_balance': self.balance,
            'total_return': total_return,
            'total_pnl': total_pnl,
            'total_trades': total_trades,
            'winning_trades': winning_trades,
            'losing_trades': losing_trades,
            'win_rate': win_rate,
            'avg_win': avg_win,
            'avg_loss': avg_loss,
            'profit_factor': profit_factor,
            'max_drawdown': max_drawdown,
            'best_trade': df_trades['pnl'].max(),
            'worst_trade': df_trades['pnl'].min(),
        }
        
        return stats
    
    def print_results(self, stats):
        """
        Print backtest results
        """
        print("\n" + "="*60)
        print("BACKTEST RESULTS")
        print("="*60)
        
        if 'error' in stats:
            print(f"Error: {stats['error']}")
            return
        
        print(f"\n💰 PERFORMANCE:")
        print(f"  Initial Balance:  ${stats['initial_balance']:,.2f}")
        print(f"  Final Balance:    ${stats['final_balance']:,.2f}")
        print(f"  Total Return:     {stats['total_return']:.2f}%")
        print(f"  Total P&L:        ${stats['total_pnl']:,.2f}")
        
        print(f"\n📊 TRADE STATISTICS:")
        print(f"  Total Trades:     {stats['total_trades']}")
        print(f"  Winning Trades:   {stats['winning_trades']}")
        print(f"  Losing Trades:    {stats['losing_trades']}")
        print(f"  Win Rate:         {stats['win_rate']:.2f}%")
        
        print(f"\n💵 PROFIT/LOSS:")
        print(f"  Average Win:      ${stats['avg_win']:.2f}")
        print(f"  Average Loss:     ${stats['avg_loss']:.2f}")
        print(f"  Profit Factor:    {stats['profit_factor']:.2f}")
        print(f"  Best Trade:       ${stats['best_trade']:.2f}")
        print(f"  Worst Trade:      ${stats['worst_trade']:.2f}")
        
        print(f"\n📉 RISK METRICS:")
        print(f"  Max Drawdown:     {stats['max_drawdown']:.2f}%")
        
        print("\n" + "="*60)
        
        # Evaluation
        print("\n🎯 STRATEGY EVALUATION:")
        if stats['win_rate'] >= 60:
            print("  ✅ Win rate is good (>60%)")
        else:
            print("  ⚠️  Win rate needs improvement (<60%)")
        
        if stats['profit_factor'] >= 1.5:
            print("  ✅ Profit factor is good (>1.5)")
        else:
            print("  ⚠️  Profit factor needs improvement (<1.5)")
        
        if stats['max_drawdown'] > -20:
            print("  ✅ Drawdown is acceptable (>-20%)")
        else:
            print("  ⚠️  Drawdown is too high (<-20%)")
        
        print("\n" + "="*60)
    
    def save_results(self, stats, filename='backtest_results.json'):
        """
        Save backtest results to JSON file
        """
        # Convert trades to serializable format
        trades_data = []
        for trade in self.trades:
            trade_copy = trade.copy()
            trade_copy['entry_time'] = str(trade_copy['entry_time'])
            trade_copy['exit_time'] = str(trade_copy['exit_time'])
            trades_data.append(trade_copy)
        
        results = {
            'statistics': stats,
            'trades': trades_data,
            'equity_curve': [
                {'time': str(e['time']), 'balance': e['balance']}
                for e in self.equity_curve
            ]
        }
        
        with open(filename, 'w') as f:
            json.dump(results, f, indent=2)
        
        print(f"\n💾 Results saved to {filename}")


if __name__ == '__main__':
    # Example usage
    print("Forex Trading Bot - Backtester")
    print("="*60)
    
    # Initialize strategy and risk manager
    strategy = ForexStrategy()
    risk_manager = RiskManager({
        'risk_percent': 1.0,
        'risk_reward_ratio': 2.0,
        'max_daily_loss': 5.0
    })
    
    # Initialize backtester
    backtester = Backtester(strategy, risk_manager, initial_balance=10000)
    
    # Generate sample data (or load from CSV)
    df = backtester.generate_sample_data('EURUSD', days=365)
    
    # Run backtest
    stats = backtester.run_backtest(df, verbose=False)
    
    # Print results
    backtester.print_results(stats)
    
    # Save results
    backtester.save_results(stats)
