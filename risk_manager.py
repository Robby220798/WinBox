"""
Risk Management System untuk Forex Trading Bot
Mengelola position sizing, stop loss, take profit, dan risk per trade
"""

import numpy as np
from datetime import datetime


class RiskManager:
    """
    Risk Management untuk melindungi capital dan maximize profit
    """
    
    def __init__(self, config=None):
        self.config = config or {}
        
        # Risk Parameters
        self.risk_percent = self.config.get('risk_percent', 1.0)  # 1% risk per trade
        self.max_risk_percent = self.config.get('max_risk_percent', 2.0)  # Maximum 2%
        self.risk_reward_ratio = self.config.get('risk_reward_ratio', 2.0)  # 1:2 RR
        self.max_daily_loss = self.config.get('max_daily_loss', 5.0)  # 5% max daily loss
        self.max_open_trades = self.config.get('max_open_trades', 3)
        
        # Tracking
        self.daily_pnl = 0.0
        self.daily_trades = 0
        self.last_reset_date = datetime.now().date()
        self.consecutive_losses = 0
        self.consecutive_wins = 0
        
    def reset_daily_stats(self):
        """Reset daily statistics"""
        current_date = datetime.now().date()
        if current_date != self.last_reset_date:
            self.daily_pnl = 0.0
            self.daily_trades = 0
            self.last_reset_date = current_date
            print(f"Daily stats reset for {current_date}")
    
    def calculate_position_size(self, account_balance, entry_price, stop_loss_price, symbol_info=None):
        """
        Calculate optimal position size based on risk percentage
        
        Args:
            account_balance: Current account balance
            entry_price: Entry price for the trade
            stop_loss_price: Stop loss price
            symbol_info: Symbol information (for contract size, pip value, etc.)
        
        Returns:
            lot_size: Calculated lot size
        """
        if stop_loss_price is None or entry_price == stop_loss_price:
            return 0.01  # Minimum lot size
        
        # Calculate risk amount in account currency
        risk_amount = account_balance * (self.risk_percent / 100)
        
        # Adjust risk based on consecutive losses (reduce risk after losses)
        if self.consecutive_losses >= 3:
            risk_amount *= 0.5  # Reduce risk by 50% after 3 consecutive losses
            print(f"Risk reduced due to {self.consecutive_losses} consecutive losses")
        
        # Calculate price difference (in pips or points)
        price_diff = abs(entry_price - stop_loss_price)
        
        if symbol_info:
            # Use symbol info for accurate calculation
            point = symbol_info.point
            tick_value = symbol_info.trade_tick_value
            tick_size = symbol_info.trade_tick_size
            
            # Calculate pips
            pips = price_diff / point
            
            # Calculate lot size
            if tick_value > 0 and tick_size > 0:
                pip_value = tick_value / tick_size
                lot_size = risk_amount / (pips * pip_value)
            else:
                lot_size = 0.01
        else:
            # Simplified calculation (for backtesting or when symbol info not available)
            # Assume standard forex pair (1 pip = 0.0001, $10 per pip for 1 lot)
            pips = price_diff / 0.0001
            pip_value = 10  # $10 per pip for 1 standard lot
            lot_size = risk_amount / (pips * pip_value)
        
        # Round to 2 decimal places
        lot_size = round(lot_size, 2)
        
        # Apply min/max limits
        min_lot = 0.01
        max_lot = self.config.get('max_lot_size', 10.0)
        lot_size = max(min_lot, min(lot_size, max_lot))
        
        return lot_size
    
    def validate_trade(self, account_balance, current_open_trades=0):
        """
        Validate if we can open a new trade based on risk rules
        
        Returns:
            (bool, str): (can_trade, reason)
        """
        self.reset_daily_stats()
        
        # Check max open trades
        if current_open_trades >= self.max_open_trades:
            return False, f"Maximum open trades reached ({self.max_open_trades})"
        
        # Check daily loss limit
        daily_loss_percent = (self.daily_pnl / account_balance) * 100
        if daily_loss_percent <= -self.max_daily_loss:
            return False, f"Daily loss limit reached ({daily_loss_percent:.2f}%)"
        
        # Check consecutive losses (stop trading after 5 consecutive losses)
        if self.consecutive_losses >= 5:
            return False, f"Too many consecutive losses ({self.consecutive_losses}). Take a break."
        
        # Check if account balance is sufficient
        min_balance = self.config.get('min_balance', 100)
        if account_balance < min_balance:
            return False, f"Account balance too low (${account_balance:.2f})"
        
        return True, "Trade validated"
    
    def calculate_risk_reward(self, entry_price, stop_loss, take_profit):
        """
        Calculate risk-reward ratio
        """
        if stop_loss is None or take_profit is None:
            return 0
        
        risk = abs(entry_price - stop_loss)
        reward = abs(take_profit - entry_price)
        
        if risk == 0:
            return 0
        
        return reward / risk
    
    def should_adjust_stop_loss(self, entry_price, current_price, current_sl, position_type):
        """
        Check if we should move stop loss to breakeven or trailing stop
        
        Returns:
            (bool, float): (should_adjust, new_stop_loss)
        """
        if position_type == 'BUY':
            # Calculate profit in pips
            profit = current_price - entry_price
            
            # Move to breakeven if profit >= 1.5x risk
            risk = entry_price - current_sl
            if profit >= risk * 1.5:
                new_sl = entry_price + (risk * 0.2)  # Breakeven + 20% of risk
                if new_sl > current_sl:
                    return True, new_sl
            
        elif position_type == 'SELL':
            profit = entry_price - current_price
            risk = current_sl - entry_price
            
            if profit >= risk * 1.5:
                new_sl = entry_price - (risk * 0.2)
                if new_sl < current_sl:
                    return True, new_sl
        
        return False, current_sl
    
    def record_trade_result(self, profit_loss, account_balance):
        """
        Record trade result and update statistics
        """
        self.daily_pnl += profit_loss
        self.daily_trades += 1
        
        if profit_loss > 0:
            self.consecutive_wins += 1
            self.consecutive_losses = 0
            print(f"✅ Win! Consecutive wins: {self.consecutive_wins}")
        else:
            self.consecutive_losses += 1
            self.consecutive_wins = 0
            print(f"❌ Loss! Consecutive losses: {self.consecutive_losses}")
        
        # Calculate daily stats
        daily_pnl_percent = (self.daily_pnl / account_balance) * 100
        print(f"Daily P&L: ${self.daily_pnl:.2f} ({daily_pnl_percent:.2f}%)")
        print(f"Daily trades: {self.daily_trades}")
    
    def get_risk_summary(self, account_balance):
        """
        Get current risk management summary
        """
        self.reset_daily_stats()
        
        daily_pnl_percent = (self.daily_pnl / account_balance) * 100 if account_balance > 0 else 0
        
        summary = {
            'account_balance': account_balance,
            'risk_per_trade': f"{self.risk_percent}%",
            'risk_reward_ratio': f"1:{self.risk_reward_ratio}",
            'max_daily_loss': f"{self.max_daily_loss}%",
            'daily_pnl': self.daily_pnl,
            'daily_pnl_percent': f"{daily_pnl_percent:.2f}%",
            'daily_trades': self.daily_trades,
            'consecutive_wins': self.consecutive_wins,
            'consecutive_losses': self.consecutive_losses,
            'max_open_trades': self.max_open_trades
        }
        
        return summary
    
    def calculate_kelly_criterion(self, win_rate, avg_win, avg_loss):
        """
        Calculate optimal position size using Kelly Criterion
        (Optional advanced feature)
        
        Kelly % = W - [(1 - W) / R]
        W = Win rate
        R = Win/Loss ratio
        """
        if avg_loss == 0 or win_rate == 0:
            return 0
        
        win_loss_ratio = avg_win / abs(avg_loss)
        kelly_percent = win_rate - ((1 - win_rate) / win_loss_ratio)
        
        # Use fractional Kelly (25% of full Kelly for safety)
        fractional_kelly = kelly_percent * 0.25
        
        # Cap at max risk percent
        return min(fractional_kelly * 100, self.max_risk_percent)
