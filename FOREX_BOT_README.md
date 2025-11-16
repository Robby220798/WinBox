# 🤖 Forex Trading Bot

Bot trading forex otomatis dengan strategi multi-indicator dan risk management yang solid. Dirancang untuk meningkatkan win rate dengan kombinasi analisis teknikal dan manajemen risiko yang ketat.

## ⚠️ DISCLAIMER

**PERINGATAN PENTING:**
- Trading forex memiliki risiko tinggi dan dapat menyebabkan kerugian modal
- Win rate 85% sangat sulit dicapai secara konsisten dalam kondisi pasar real
- Bot ini adalah alat bantu, bukan jaminan profit
- **SELALU test dengan demo account terlebih dahulu**
- Gunakan risk management yang ketat (1-2% per trade)
- Past performance tidak menjamin hasil di masa depan
- Anda bertanggung jawab penuh atas keputusan trading Anda

## 🎯 Fitur Utama

### 1. **Multi-Indicator Strategy**
- **Trend Indicators:** EMA (20, 50), SMA (200)
- **Momentum:** RSI, MACD, Stochastic Oscillator
- **Volatility:** Bollinger Bands, ATR
- **Volume:** On-Balance Volume (OBV)
- Multiple timeframe analysis untuk konfirmasi signal

### 2. **Risk Management System**
- Position sizing otomatis berdasarkan account balance
- Risk per trade: 1-2% dari balance
- Risk-reward ratio minimum 1:2
- Dynamic stop loss & take profit menggunakan ATR
- Maximum daily loss limit (5%)
- Trailing stop untuk protect profit
- Consecutive loss protection

### 3. **Backtesting Engine**
- Test strategy dengan historical data
- Performance metrics lengkap (win rate, profit factor, drawdown)
- Trade history dan equity curve
- Export hasil ke JSON

### 4. **MetaTrader 5 Integration**
- Real-time trading execution
- Automatic position management
- Multi-symbol support
- Order tracking dan monitoring

## 📋 Requirements

### Software
- Python 3.8 atau lebih tinggi
- MetaTrader 5 terminal (untuk live/demo trading)
- Broker yang support MT5

### Python Libraries
```bash
pip install -r requirements.txt
```

Dependencies:
- MetaTrader5==5.0.45
- pandas==2.1.4
- numpy==1.26.2
- ta==0.11.0 (Technical Analysis library)
- matplotlib==3.8.2
- python-dotenv==1.0.0

## 🚀 Quick Start

### 1. Installation

```bash
# Clone atau download repository
cd forex-trading-bot

# Install dependencies
pip install -r requirements.txt
```

### 2. Configuration

#### a. Environment Variables
Copy `.env.example` ke `.env` dan isi dengan credentials Anda:

```bash
cp .env.example .env
```

Edit `.env`:
```env
# MetaTrader 5 Configuration
MT5_LOGIN=your_account_number
MT5_PASSWORD=your_password
MT5_SERVER=your_broker_server

# Trading Configuration
SYMBOL=EURUSD
TIMEFRAME=H1
RISK_PERCENT=1.0
RISK_REWARD_RATIO=2.0

# Bot Settings
ENABLE_TRADING=False  # Set True untuk live trading
```

#### b. Config File
Edit `config.json` untuk customize strategy parameters:

```json
{
  "symbol": "EURUSD",
  "timeframe": "H1",
  "strategy": {
    "rsi_period": 14,
    "rsi_overbought": 70,
    "rsi_oversold": 30,
    "ema_fast": 20,
    "ema_slow": 50,
    "sma_trend": 200
  },
  "risk_management": {
    "risk_percent": 1.0,
    "risk_reward_ratio": 2.0,
    "max_daily_loss": 5.0,
    "max_open_trades": 3
  }
}
```

### 3. Backtesting (RECOMMENDED)

**Sangat disarankan untuk backtest terlebih dahulu!**

```bash
python backtester.py
```

Bot akan generate sample data dan menjalankan backtest. Untuk menggunakan data real:

```python
# Edit backtester.py
# Ganti generate_sample_data dengan load_data
df = backtester.load_data('your_historical_data.csv')
```

Format CSV yang dibutuhkan:
```csv
time,open,high,low,close,volume
2024-01-01 00:00:00,1.1000,1.1010,1.0990,1.1005,1000
```

### 4. Demo Trading

**PENTING: Mulai dengan demo account!**

```bash
# Set ENABLE_TRADING=False di .env untuk dry run
python forex_bot.py
```

Bot akan:
- Connect ke MT5
- Monitor market
- Generate signals
- Simulate trades (jika ENABLE_TRADING=False)

### 5. Live Trading

**HANYA setelah backtest dan demo trading sukses!**

```bash
# Set ENABLE_TRADING=True di .env
python forex_bot.py
```

## 📊 Strategy Logic

### Entry Signals

Bot akan open position jika memenuhi kriteria berikut:

**BUY Signal (minimum 4 dari 6 konfirmasi):**
1. ✅ Trend: Price > EMA Fast > EMA Slow > SMA 200
2. ✅ EMA Crossover: EMA Fast crosses above EMA Slow
3. ✅ MACD: MACD line crosses above Signal line
4. ✅ RSI: RSI < 30 dan mulai naik (oversold reversal)
5. ✅ Stochastic: %K < 20 dan crosses above %D
6. ✅ Bollinger Bands: Price touches lower band (bukan di downtrend)

**SELL Signal (minimum 4 dari 6 konfirmasi):**
1. ✅ Trend: Price < EMA Fast < EMA Slow < SMA 200
2. ✅ EMA Crossover: EMA Fast crosses below EMA Slow
3. ✅ MACD: MACD line crosses below Signal line
4. ✅ RSI: RSI > 70 dan mulai turun (overbought reversal)
5. ✅ Stochastic: %K > 80 dan crosses below %D
6. ✅ Bollinger Bands: Price touches upper band (bukan di uptrend)

### Exit Signals

Position akan di-close jika:
- Stop Loss hit
- Take Profit hit
- Opposite signal detected (strength >= 60%)
- Trend reversal detected
- Daily loss limit reached

### Risk Management

**Position Sizing:**
```
Risk Amount = Account Balance × Risk Percent (1%)
Position Size = Risk Amount / (Stop Loss Distance × Pip Value)
```

**Stop Loss & Take Profit:**
- Stop Loss: Entry ± (ATR × 2)
- Take Profit: Entry ± (ATR × 2 × Risk-Reward Ratio)
- Default Risk-Reward: 1:2

**Protection Mechanisms:**
- Maximum 3 open trades simultaneously
- Maximum 5% daily loss
- Reduce risk by 50% after 3 consecutive losses
- Stop trading after 5 consecutive losses
- Trailing stop to breakeven after 1.5x risk profit

## 📈 Performance Metrics

### Backtest Results Example

```
💰 PERFORMANCE:
  Initial Balance:  $10,000.00
  Final Balance:    $12,500.00
  Total Return:     25.00%
  Total P&L:        $2,500.00

📊 TRADE STATISTICS:
  Total Trades:     100
  Winning Trades:   65
  Losing Trades:    35
  Win Rate:         65.00%

💵 PROFIT/LOSS:
  Average Win:      $150.00
  Average Loss:     -$75.00
  Profit Factor:    2.00
  Best Trade:       $450.00
  Worst Trade:      -$200.00

📉 RISK METRICS:
  Max Drawdown:     -8.50%
```

### Target Metrics
- **Win Rate:** 60-70% (realistic target)
- **Profit Factor:** > 1.5
- **Max Drawdown:** < 20%
- **Risk-Reward:** Minimum 1:2

## 🛠️ File Structure

```
forex-trading-bot/
├── forex_bot.py          # Main bot dengan MT5 integration
├── strategy.py           # Trading strategy logic
├── risk_manager.py       # Risk management system
├── backtester.py         # Backtesting engine
├── config.json           # Configuration file
├── requirements.txt      # Python dependencies
├── .env.example          # Environment variables template
├── .env                  # Your credentials (gitignored)
└── README.md            # Documentation
```

## 🔧 Customization

### Modify Strategy Parameters

Edit `config.json`:

```json
{
  "strategy": {
    "rsi_period": 14,        // RSI calculation period
    "rsi_overbought": 70,    // Overbought threshold
    "rsi_oversold": 30,      // Oversold threshold
    "ema_fast": 20,          // Fast EMA period
    "ema_slow": 50,          // Slow EMA period
    "sma_trend": 200,        // Trend SMA period
    "atr_multiplier": 2.0    // ATR multiplier for SL/TP
  }
}
```

### Change Trading Pairs

```env
# .env file
SYMBOL=GBPUSD  # or USDJPY, AUDUSD, etc.
```

### Adjust Risk Settings

```json
{
  "risk_management": {
    "risk_percent": 1.0,      // Risk per trade (1%)
    "risk_reward_ratio": 2.0, // Minimum RR ratio
    "max_daily_loss": 5.0,    // Max daily loss (5%)
    "max_open_trades": 3      // Max concurrent positions
  }
}
```

## 📱 Monitoring

Bot akan print status setiap interval:

```
[10:30:45] Status: Running | Balance: $10,250.00 | Daily P&L: $250.00

[10:31:00] 🔔 BUY signal detected (Strength: 75.0%)
  Entry: 1.10500
  Stop Loss: 1.10300
  Take Profit: 1.10900
  Lot Size: 0.05
  Risk/Reward: 1:2.00

✅ BUY order executed successfully!
  Order: #12345678
  Volume: 0.05
  Price: 1.10505
```

## 🐛 Troubleshooting

### MT5 Connection Failed
```
❌ MT5 initialization failed
```
**Solution:**
- Pastikan MT5 terminal sudah running
- Check credentials di `.env`
- Verify broker server name

### Symbol Not Found
```
❌ Symbol EURUSD not found
```
**Solution:**
- Buka MT5 Market Watch
- Right-click → Show All
- Verify symbol name (some brokers use EURUSDm, EURUSD.a, etc.)

### No Trades Executed
```
⚠️ Trade rejected: Maximum open trades reached
```
**Solution:**
- Check `max_open_trades` di config
- Verify daily loss limit not reached
- Check if ENABLE_TRADING=True

## 📚 Best Practices

### 1. **Always Backtest First**
- Test dengan minimum 1 tahun historical data
- Verify win rate dan profit factor
- Check maximum drawdown

### 2. **Start with Demo Account**
- Run bot di demo account minimum 1 bulan
- Monitor performance dan stability
- Adjust parameters jika perlu

### 3. **Use Conservative Risk**
- Start dengan 0.5-1% risk per trade
- Never risk lebih dari 2% per trade
- Set realistic profit targets

### 4. **Monitor Regularly**
- Check bot status daily
- Review trade history
- Adjust strategy jika market condition berubah

### 5. **Keep Learning**
- Analyze winning dan losing trades
- Understand why signals generated
- Continuously improve strategy

## 🔐 Security

- **Never commit `.env` file** (sudah di .gitignore)
- Store credentials securely
- Use strong passwords
- Enable 2FA di broker account
- Regular backup configuration

## 📞 Support

Jika menemukan bug atau ada pertanyaan:
1. Check troubleshooting section
2. Review backtest results
3. Test dengan demo account
4. Adjust parameters di config.json

## 📄 License

This project is for educational purposes only. Use at your own risk.

## 🙏 Credits

Built with:
- MetaTrader 5 Python API
- TA-Lib (Technical Analysis Library)
- Pandas & NumPy

---

**Remember:** Trading forex carries significant risk. This bot is a tool to assist your trading, not a guaranteed profit machine. Always trade responsibly and never risk more than you can afford to lose.

**Good luck and trade safe! 🚀📈**
