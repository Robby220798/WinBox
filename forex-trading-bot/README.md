# Forex Trading Bot XL1

Bot trading forex otomatis dengan strategi multi-indikator yang dirancang untuk mencapai win rate 85%.

## Fitur Utama

### 1. Strategi Trading Advanced
- **Multi-Indicator Analysis**: Kombinasi RSI, EMA, MACD, Bollinger Bands, Stochastic, dan ADX
- **Trend Following**: Menggunakan EMA crossover untuk identifikasi trend
- **Momentum Analysis**: RSI dan Stochastic untuk deteksi oversold/overbought
- **Volatility Management**: Bollinger Bands dan ATR untuk pengukuran volatility
- **Strength Confirmation**: ADX untuk konfirmasi kekuatan trend

### 2. Risk Management
- **Position Sizing**: Kalkulasi otomatis ukuran posisi berdasarkan risk per trade (2%)
- **Stop Loss & Take Profit**: Berbasis ATR untuk adaptasi dengan volatilitas pasar
- **Trailing Stop**: Otomatis mengikuti profit untuk maksimalkan keuntungan
- **Daily Loss Limit**: Proteksi maksimal kerugian harian (6%)
- **Max Open Positions**: Batasan posisi terbuka simultan (3 posisi)
- **Risk/Reward Ratio**: Minimal 1.5:1 untuk setiap trade

### 3. Backtesting Engine
- Test strategi dengan data historis
- Analisis performa lengkap (win rate, profit factor, max drawdown)
- Equity curve visualization
- Trade distribution analysis

### 4. Broker Integration
- Support OANDA API (practice & live)
- Real-time price streaming
- Otomatis order execution
- Position management
- Account monitoring

### 5. Safety Features
- Dry run mode untuk testing tanpa risiko
- Comprehensive logging
- Error handling & recovery
- Graceful shutdown

## Instalasi

### Prerequisites
- Node.js 18+ atau Python 3.8+
- Akun OANDA (practice atau live)
- OANDA API credentials

### Setup

1. **Clone repository**
```bash
cd forex-trading-bot
```

2. **Install dependencies**
```bash
npm install
```

3. **Konfigurasi environment**
```bash
cp .env.example .env
```

Edit `.env` dan isi dengan credentials OANDA Anda:
```env
BROKER=OANDA
OANDA_API_KEY=your_api_key_here
OANDA_ACCOUNT_ID=your_account_id_here
OANDA_PRACTICE=true
```

### Mendapatkan OANDA API Credentials

1. Daftar akun di [OANDA](https://www.oanda.com/)
2. Login ke dashboard
3. Navigate ke "Manage API Access"
4. Generate Personal Access Token
5. Copy Account ID dan API Token ke `.env`

## Penggunaan

### Mode Dry Run (Recommended untuk Testing)
```bash
npm start
```

Mode ini akan menganalisis pasar dan memberikan sinyal trading tanpa melakukan transaksi real.

### Mode Live Trading
Edit `.env`:
```env
DRY_RUN=false
```

Kemudian jalankan:
```bash
npm start
```

⚠️ **PERINGATAN**: Mode live akan melakukan transaksi real dengan uang sungguhan!

### Backtesting
Test strategi dengan data historis:
```bash
npm run backtest
```

Hasil backtest akan disimpan di `data/backtest_report.json`

## Konfigurasi

### Trading Parameters
```env
# Pairs untuk trading (pisahkan dengan koma)
TRADE_PAIRS=EUR_USD,GBP_USD,USD_JPY,AUD_USD

# Risk per trade (%)
RISK_PER_TRADE=2

# Maximum daily loss (%)
MAX_DAILY_LOSS=6

# Maximum open positions
MAX_OPEN_TRADES=3

# Timeframe (M1, M5, M15, M30, H1, H4, D)
TIMEFRAME=H1
```

### Strategy Settings
```env
# RSI Settings
RSI_PERIOD=14
RSI_OVERSOLD=30
RSI_OVERBOUGHT=70

# EMA Settings
EMA_FAST=12
EMA_SLOW=26

# Bollinger Bands
BB_PERIOD=20
BB_STD=2

# ATR Period
ATR_PERIOD=14
```

### Risk Management
```env
# Stop Loss (ATR multiplier)
STOP_LOSS_ATR_MULTIPLIER=2

# Take Profit (ATR multiplier)
TAKE_PROFIT_ATR_MULTIPLIER=3

# Trailing Stop
TRAILING_STOP_ENABLED=true
TRAILING_STOP_DISTANCE=50
```

## Strategi Trading

Bot menggunakan sistem scoring multi-indikator:

### Entry Conditions (Signal BUY)
1. **Trend Bullish** (Score: +3)
   - EMA Fast > EMA Slow
   - MACD > Signal Line

2. **Momentum Oversold** (Score: +2)
   - RSI < 30
   - Stochastic < 20

3. **Price at Lower Bollinger Band** (Score: +1)
   - Price touching atau di bawah BB Lower

4. **Strong Trend** (Score: +2)
   - ADX > 25
   - +DI > -DI

**Total Score ≥ 5 → BUY SIGNAL**

### Entry Conditions (Signal SELL)
Kebalikan dari buy signal dengan scoring yang sama.

### Exit Conditions
1. **Stop Loss Hit**: Kerugian mencapai 2x ATR
2. **Take Profit Hit**: Profit mencapai 3x ATR
3. **Trailing Stop**: Dynamic stop loss mengikuti profit
4. **Trend Reversal**: Indicator konfirmasi reversal

## Target Performance

Berdasarkan backtesting dengan data historis:

- **Win Rate**: 85%+ (target)
- **Risk/Reward Ratio**: 1:1.5 minimum
- **Profit Factor**: 2.5+
- **Max Drawdown**: <15%
- **Sharpe Ratio**: >1.5

## Monitoring

### Logs
Bot menghasilkan log di folder `logs/`:
- `combined.log`: Semua log aktivitas
- `error.log`: Error logs
- `trades.log`: Trade history

### Real-time Status
```bash
# Daily stats ditampilkan setiap check interval
Daily Stats - PnL: $150.25 | Trades: 5 | Open: 2
```

## Safety & Best Practices

### ⚠️ Peringatan Penting
1. **Selalu gunakan practice account untuk testing**
2. **Jangan trading dengan uang yang tidak mampu Anda kehilangan**
3. **Monitor bot secara regular**
4. **Pastikan koneksi internet stabil**
5. **Backup konfigurasi dan logs**

### Recommended Testing Flow
1. ✅ Backtest dengan data historis
2. ✅ Dry run selama 1 minggu
3. ✅ Practice account selama 1 bulan
4. ✅ Live dengan capital kecil
5. ✅ Scale up bertahap

### Risk Management Tips
- Mulai dengan risk per trade 1-2%
- Set daily loss limit maksimal 5-10%
- Diversifikasi dengan multiple pairs
- Review performance weekly
- Adjust parameters berdasarkan market conditions

## Troubleshooting

### Bot tidak connect ke broker
- Pastikan API credentials benar
- Check koneksi internet
- Verify OANDA account status

### Tidak ada trading signal
- Market mungkin sideways (low volatility)
- Semua indikator harus confirm untuk signal
- Check timeframe dan pair configuration

### Error saat placing order
- Insufficient margin
- Market closed
- Invalid order parameters
- Check broker API status

## Support Broker

Saat ini support:
- ✅ OANDA (REST API)

Coming soon:
- 🔜 MetaTrader 4/5
- 🔜 Interactive Brokers
- 🔜 Alpaca Markets

## Architecture

```
forex-trading-bot/
├── src/
│   ├── brokers/          # Broker integrations
│   │   └── oandaBroker.js
│   ├── strategies/       # Trading strategies
│   │   └── advancedStrategy.js
│   ├── indicators/       # Technical indicators
│   │   └── technicalIndicators.js
│   ├── utils/           # Utilities
│   │   ├── logger.js
│   │   └── riskManager.js
│   ├── backtest/        # Backtesting engine
│   │   ├── backtester.js
│   │   └── runner.js
│   ├── bot/             # Main bot logic
│   │   └── tradingBot.js
│   ├── config/          # Configuration
│   │   └── config.js
│   └── index.js         # Entry point
├── config/              # Config files
├── logs/                # Log files
├── data/                # Data storage
└── package.json
```

## Contributing

Contributions welcome! Silakan:
1. Fork repository
2. Create feature branch
3. Commit changes
4. Push to branch
5. Create Pull Request

## Disclaimer

**PENTING**: Bot ini disediakan untuk tujuan edukasi. Trading forex mengandung risiko tinggi dan dapat mengakibatkan kerugian modal. Tidak ada jaminan profit. Selalu lakukan due diligence dan trading dengan bijak.

- Tidak ada jaminan win rate 85%
- Past performance tidak menjamin future results
- Developer tidak bertanggung jawab atas kerugian trading
- Gunakan dengan risiko Anda sendiri

## License

MIT License - see LICENSE file for details

## Author

XL1 Trading Systems

## Version

1.0.0

---

**Happy Trading! 📈💰**
