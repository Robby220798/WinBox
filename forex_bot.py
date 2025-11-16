"""
Forex Trading Bot - Main Application
Automated trading dengan MetaTrader 5
"""

import MetaTrader5 as mt5
import pandas as pd
import time
from datetime import datetime
import os
from dotenv import load_dotenv
import json

from strategy import ForexStrategy
from risk_manager import RiskManager


class ForexTradingBot:
    """
    Main Forex Trading Bot dengan MT5 Integration
    """
    
    def __init__(self, config_file='config.json'):
        # Load configuration
        self.config = self.load_config(config_file)
        
        # Load environment variables
        load_dotenv()
        
        # MT5 credentials
        self.mt5_login = int(os.getenv('MT5_LOGIN', 0))
        self.mt5_password = os.getenv('MT5_PASSWORD', '')
        self.mt5_server = os.getenv('MT5_SERVER', '')
        
        # Trading parameters
        self.symbol = os.getenv('SYMBOL', self.config.get('symbol', 'EURUSD'))
        self.timeframe = self.get_timeframe(os.getenv('TIMEFRAME', self.config.get('timeframe', 'H1')))
        self.magic_number = self.config.get('magic_number', 123456)
        
        # Bot settings
        self.enable_trading = os.getenv('ENABLE_TRADING', 'False').lower() == 'true'
        self.check_interval = self.config.get('check_interval', 60)  # seconds
        
        # Initialize components
        self.strategy = ForexStrategy(self.config.get('strategy', {}))
        self.risk_manager = RiskManager(self.config.get('risk_management', {}))
        
        # State
        self.is_running = False
        self.current_position = None
        
    def load_config(self, config_file):
        """Load configuration from JSON file"""
        try:
            with open(config_file, 'r') as f:
                return json.load(f)
        except FileNotFoundError:
            print(f"Config file {config_file} not found. Using defaults.")
            return {}
    
    def get_timeframe(self, tf_string):
        """Convert timeframe string to MT5 constant"""
        timeframes = {
            'M1': mt5.TIMEFRAME_M1,
            'M5': mt5.TIMEFRAME_M5,
            'M15': mt5.TIMEFRAME_M15,
            'M30': mt5.TIMEFRAME_M30,
            'H1': mt5.TIMEFRAME_H1,
            'H4': mt5.TIMEFRAME_H4,
            'D1': mt5.TIMEFRAME_D1,
            'W1': mt5.TIMEFRAME_W1,
        }
        return timeframes.get(tf_string, mt5.TIMEFRAME_H1)
    
    def initialize_mt5(self):
        """Initialize MetaTrader 5 connection"""
        print("\n" + "="*60)
        print("INITIALIZING METATRADER 5")
        print("="*60)
        
        if not mt5.initialize():
            print(f"❌ MT5 initialization failed: {mt5.last_error()}")
            return False
        
        print("✅ MT5 initialized successfully")
        
        # Login to account
        if self.mt5_login and self.mt5_password and self.mt5_server:
            authorized = mt5.login(self.mt5_login, self.mt5_password, self.mt5_server)
            if not authorized:
                print(f"❌ Login failed: {mt5.last_error()}")
                mt5.shutdown()
                return False
            print(f"✅ Logged in to account {self.mt5_login}")
        else:
            print("⚠️  No credentials provided. Using current MT5 session.")
        
        # Get account info
        account_info = mt5.account_info()
        if account_info:
            print(f"\n📊 Account Information:")
            print(f"  Balance: ${account_info.balance:.2f}")
            print(f"  Equity: ${account_info.equity:.2f}")
            print(f"  Margin: ${account_info.margin:.2f}")
            print(f"  Free Margin: ${account_info.margin_free:.2f}")
            print(f"  Leverage: 1:{account_info.leverage}")
        
        # Check symbol
        symbol_info = mt5.symbol_info(self.symbol)
        if symbol_info is None:
            print(f"❌ Symbol {self.symbol} not found")
            mt5.shutdown()
            return False
        
        if not symbol_info.visible:
            if not mt5.symbol_select(self.symbol, True):
                print(f"❌ Failed to select symbol {self.symbol}")
                mt5.shutdown()
                return False
        
        print(f"✅ Symbol {self.symbol} is available")
        print("="*60 + "\n")
        
        return True
    
    def get_historical_data(self, bars=500):
        """Get historical price data from MT5"""
        rates = mt5.copy_rates_from_pos(self.symbol, self.timeframe, 0, bars)
        
        if rates is None or len(rates) == 0:
            print(f"❌ Failed to get historical data: {mt5.last_error()}")
            return None
        
        # Convert to DataFrame
        df = pd.DataFrame(rates)
        df['time'] = pd.to_datetime(df['time'], unit='s')
        
        # Rename columns
        df = df.rename(columns={
            'open': 'open',
            'high': 'high',
            'low': 'low',
            'close': 'close',
            'tick_volume': 'volume'
        })
        
        return df
    
    def get_current_positions(self):
        """Get current open positions"""
        positions = mt5.positions_get(symbol=self.symbol)
        
        if positions is None:
            return []
        
        return [pos for pos in positions if pos.magic == self.magic_number]
    
    def open_position(self, signal, entry_price, stop_loss, take_profit, lot_size):
        """Open a new position"""
        if not self.enable_trading:
            print("⚠️  Trading is disabled. Set ENABLE_TRADING=True to trade.")
            return None
        
        symbol_info = mt5.symbol_info(self.symbol)
        if symbol_info is None:
            print(f"❌ Symbol {self.symbol} not found")
            return None
        
        # Prepare request
        point = symbol_info.point
        
        if signal == 'BUY':
            order_type = mt5.ORDER_TYPE_BUY
            price = mt5.symbol_info_tick(self.symbol).ask
        else:  # SELL
            order_type = mt5.ORDER_TYPE_SELL
            price = mt5.symbol_info_tick(self.symbol).bid
        
        request = {
            "action": mt5.TRADE_ACTION_DEAL,
            "symbol": self.symbol,
            "volume": lot_size,
            "type": order_type,
            "price": price,
            "sl": stop_loss,
            "tp": take_profit,
            "deviation": 20,
            "magic": self.magic_number,
            "comment": f"ForexBot_{signal}",
            "type_time": mt5.ORDER_TIME_GTC,
            "type_filling": mt5.ORDER_FILLING_IOC,
        }
        
        # Send order
        result = mt5.order_send(request)
        
        if result.retcode != mt5.TRADE_RETCODE_DONE:
            print(f"❌ Order failed: {result.comment}")
            return None
        
        print(f"\n✅ {signal} order executed successfully!")
        print(f"  Order: #{result.order}")
        print(f"  Volume: {lot_size}")
        print(f"  Price: {result.price:.5f}")
        print(f"  SL: {stop_loss:.5f}")
        print(f"  TP: {take_profit:.5f}")
        
        return result
    
    def close_position(self, position, reason=""):
        """Close an existing position"""
        if not self.enable_trading:
            print("⚠️  Trading is disabled.")
            return None
        
        # Prepare close request
        if position.type == mt5.ORDER_TYPE_BUY:
            order_type = mt5.ORDER_TYPE_SELL
            price = mt5.symbol_info_tick(self.symbol).bid
        else:
            order_type = mt5.ORDER_TYPE_BUY
            price = mt5.symbol_info_tick(self.symbol).ask
        
        request = {
            "action": mt5.TRADE_ACTION_DEAL,
            "symbol": self.symbol,
            "volume": position.volume,
            "type": order_type,
            "position": position.ticket,
            "price": price,
            "deviation": 20,
            "magic": self.magic_number,
            "comment": f"Close_{reason}",
            "type_time": mt5.ORDER_TIME_GTC,
            "type_filling": mt5.ORDER_FILLING_IOC,
        }
        
        result = mt5.order_send(request)
        
        if result.retcode != mt5.TRADE_RETCODE_DONE:
            print(f"❌ Close order failed: {result.comment}")
            return None
        
        # Calculate P&L
        pnl = position.profit
        
        print(f"\n✅ Position closed: {reason}")
        print(f"  Ticket: #{position.ticket}")
        print(f"  P&L: ${pnl:.2f}")
        
        # Update risk manager
        account_info = mt5.account_info()
        self.risk_manager.record_trade_result(pnl, account_info.balance)
        
        return result
    
    def check_and_trade(self):
        """Main trading logic - check signals and manage positions"""
        # Get historical data
        df = self.get_historical_data()
        if df is None:
            return
        
        # Get current positions
        positions = self.get_current_positions()
        
        # Get account info
        account_info = mt5.account_info()
        if account_info is None:
            print("❌ Failed to get account info")
            return
        
        current_time = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        
        # If we have open position, check for exit
        if positions:
            position = positions[0]
            
            # Check if we should close
            position_type = 'BUY' if position.type == mt5.ORDER_TYPE_BUY else 'SELL'
            should_close, reason = self.strategy.should_close_position(
                df, position_type, position.price_open
            )
            
            if should_close:
                print(f"\n[{current_time}] 🔔 Exit signal detected: {reason}")
                self.close_position(position, reason)
            else:
                # Check for trailing stop
                current_price = df.iloc[-1]['close']
                should_adjust, new_sl = self.risk_manager.should_adjust_stop_loss(
                    position.price_open, current_price, position.sl, position_type
                )
                
                if should_adjust:
                    print(f"\n[{current_time}] 📈 Adjusting stop loss to breakeven")
                    # Note: Modifying position requires additional MT5 code
        
        # If no position, check for entry
        else:
            signal, strength = self.strategy.generate_signals(df)
            
            if signal in ['BUY', 'SELL']:
                print(f"\n[{current_time}] 🔔 {signal} signal detected (Strength: {strength:.1f}%)")
                
                # Validate trade
                can_trade, reason = self.risk_manager.validate_trade(
                    account_info.balance,
                    len(positions)
                )
                
                if not can_trade:
                    print(f"  ⚠️  Trade rejected: {reason}")
                    return
                
                # Calculate entry, SL, TP
                entry_price = df.iloc[-1]['close']
                stop_loss, take_profit = self.strategy.calculate_stop_loss_take_profit(
                    df, signal, entry_price, self.risk_manager.risk_reward_ratio
                )
                
                # Calculate position size
                symbol_info = mt5.symbol_info(self.symbol)
                lot_size = self.risk_manager.calculate_position_size(
                    account_info.balance, entry_price, stop_loss, symbol_info
                )
                
                # Calculate risk-reward
                rr = self.risk_manager.calculate_risk_reward(entry_price, stop_loss, take_profit)
                
                print(f"  Entry: {entry_price:.5f}")
                print(f"  Stop Loss: {stop_loss:.5f}")
                print(f"  Take Profit: {take_profit:.5f}")
                print(f"  Lot Size: {lot_size}")
                print(f"  Risk/Reward: 1:{rr:.2f}")
                
                # Open position
                self.open_position(signal, entry_price, stop_loss, take_profit, lot_size)
    
    def run(self):
        """Start the trading bot"""
        print("\n" + "="*60)
        print("FOREX TRADING BOT STARTED")
        print("="*60)
        print(f"Symbol: {self.symbol}")
        print(f"Timeframe: {self.timeframe}")
        print(f"Trading Enabled: {self.enable_trading}")
        print(f"Check Interval: {self.check_interval}s")
        print("="*60 + "\n")
        
        if not self.initialize_mt5():
            return
        
        self.is_running = True
        
        try:
            while self.is_running:
                try:
                    self.check_and_trade()
                    
                    # Print status
                    account_info = mt5.account_info()
                    if account_info:
                        risk_summary = self.risk_manager.get_risk_summary(account_info.balance)
                        print(f"\n[{datetime.now().strftime('%H:%M:%S')}] Status: Running | Balance: ${account_info.balance:.2f} | Daily P&L: ${risk_summary['daily_pnl']:.2f}")
                    
                    # Wait before next check
                    time.sleep(self.check_interval)
                    
                except KeyboardInterrupt:
                    raise
                except Exception as e:
                    print(f"❌ Error in trading loop: {e}")
                    time.sleep(self.check_interval)
        
        except KeyboardInterrupt:
            print("\n\n⚠️  Bot stopped by user")
        
        finally:
            self.stop()
    
    def stop(self):
        """Stop the trading bot"""
        print("\n" + "="*60)
        print("STOPPING FOREX TRADING BOT")
        print("="*60)
        
        self.is_running = False
        
        # Get final account info
        account_info = mt5.account_info()
        if account_info:
            print(f"\n📊 Final Account Status:")
            print(f"  Balance: ${account_info.balance:.2f}")
            print(f"  Equity: ${account_info.equity:.2f}")
            
            risk_summary = self.risk_manager.get_risk_summary(account_info.balance)
            print(f"\n📈 Session Summary:")
            print(f"  Daily P&L: ${risk_summary['daily_pnl']:.2f} ({risk_summary['daily_pnl_percent']})")
            print(f"  Daily Trades: {risk_summary['daily_trades']}")
            print(f"  Consecutive Wins: {risk_summary['consecutive_wins']}")
            print(f"  Consecutive Losses: {risk_summary['consecutive_losses']}")
        
        mt5.shutdown()
        print("\n✅ MT5 connection closed")
        print("="*60 + "\n")


if __name__ == '__main__':
    # Load config
    bot = ForexTradingBot('config.json')
    
    # Run bot
    bot.run()
