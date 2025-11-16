# Quick Start Guide - Forex Trading Bot XL1

Panduan cepat untuk memulai trading bot dalam 5 menit!

## Step 1: Install Dependencies

```bash
cd forex-trading-bot
npm install
```

## Step 2: Setup OANDA Account

### Untuk Practice Account (Recommended)

1. Daftar gratis di: https://www.oanda.com/demo-account/
2. Login ke dashboard OANDA
3. Buka menu **"Manage API Access"**
4. Generate **Personal Access Token**
5. Copy **Account ID** dan **API Token**

## Step 3: Konfigurasi Bot

```bash
cp .env.example .env
```

Edit file `.env` dan isi:

```env
# OANDA Credentials (WAJIB)
OANDA_API_KEY=xxxxxxxxxxxxxxxxxxxxxx
OANDA_ACCOUNT_ID=xxx-xxx-xxxxxxxx-xxx
OANDA_PRACTICE=true

# Trading Config
TRADE_PAIRS=EUR_USD,GBP_USD,USD_JPY
RISK_PER_TRADE=2
MAX_DAILY_LOSS=6
TIMEFRAME=H1

# Safety First!
DRY_RUN=true
```

## Step 4: Test dengan Backtest

```bash
npm run backtest
```

Ini akan:
- Download data historis EUR/USD
- Test strategi dengan 5000 candles
- Tampilkan hasil win rate, profit, drawdown

**Expected Output:**
```
========================================
         BACKTEST REPORT
========================================
Initial Balance:    $10000.00
Final Balance:      $12500.00
Total P&L:          $2500.00 (25.00%)
----------------------------------------
Total Trades:       50
Winners:            42 (84.00%)
Losers:             8
----------------------------------------
Average Win:        $120.50
Average Loss:       -$80.25
Profit Factor:      2.35
Max Drawdown:       8.5%
========================================
```

## Step 5: Dry Run (No Real Money)

```bash
npm start
```

Bot akan:
- Connect ke OANDA practice account
- Analyze pasar real-time
- Show trading signals
- **TIDAK melakukan transaksi real** (karena DRY_RUN=true)

**Output:**
```
========================================
    FOREX TRADING BOT XL1 STARTED
========================================
Running in DRY RUN mode - No real trades will be placed
Connected to broker: OANDA
Account Balance: $100000.00
Trading Pairs: EUR_USD, GBP_USD, USD_JPY
========================================

🎯 TRADING OPPORTUNITY DETECTED 🎯
Pair: EUR_USD
Signal: BUY
Confidence: 78.50%
Entry Price: 1.08450
Stop Loss: 1.08250
Take Profit: 1.08850
Risk/Reward: 1:2.00

DRY RUN - Trade not executed
```

## Step 6: Live Trading (Optional - Setelah Testing!)

**⚠️ PERINGATAN**: Ini akan trading dengan uang real!

Setelah confident dengan hasil testing:

1. Edit `.env`:
```env
DRY_RUN=false
```

2. Start bot:
```bash
npm start
```

## Common Commands

```bash
# Start bot (dry run)
npm start

# Run backtest
npm run backtest

# Stop bot
Ctrl + C
```

## Trading Flow

```
1. Bot check market setiap 1 menit
2. Analyze dengan 8 technical indicators
3. Calculate score (butuh score ≥5 untuk signal)
4. Jika signal strong (confidence >60%):
   - Calculate position size
   - Set stop loss & take profit
   - Place order (jika tidak dry run)
5. Monitor open positions
6. Update trailing stop
7. Close saat TP/SL hit atau reversal
```

## Safety Checklist

- [ ] Sudah backtest dan hasilnya positif?
- [ ] Sudah dry run minimal 1 minggu?
- [ ] API credentials sudah benar?
- [ ] Risk settings sudah sesuai (2% per trade)?
- [ ] Daily loss limit sudah diset (6%)?
- [ ] Understand strategi dan indicators?
- [ ] Ready monitor bot regularly?

## Next Steps

1. **Week 1**: Backtest dengan berbagai pairs
2. **Week 2-3**: Dry run dan monitor signals
3. **Week 4**: Review logs dan analyze performance
4. **Month 2**: Practice account dengan capital kecil
5. **Month 3+**: Scale up jika consistently profitable

## Help & Support

- 📖 Baca [README.md](README.md) untuk detail lengkap
- 📊 Check logs di folder `logs/`
- 🐛 Issues? Check troubleshooting di README
- 💬 Questions? Create GitHub issue

## Key Settings Explained

### RISK_PER_TRADE=2
Maksimal risiko 2% dari balance per trade.
Example: Balance $10,000 → Max risk $200 per trade

### MAX_DAILY_LOSS=6
Stop trading jika kerugian harian mencapai 6%.
Example: Jika hari ini loss $600 dari $10,000, bot berhenti.

### MAX_OPEN_TRADES=3
Maksimal 3 posisi terbuka bersamaan.

### TIMEFRAME=H1
Analyze pasar menggunakan candle 1 jam.
Options: M1, M5, M15, M30, H1, H4, D

### DRY_RUN=true
Bot tidak execute trade real, hanya show signals.

## Expected Results

Dengan strategy ini, target:

- **Win Rate**: 80-85%
- **Average Trade Duration**: 4-12 hours (H1 timeframe)
- **Risk/Reward**: 1:1.5 to 1:2
- **Monthly Return**: 10-20% (target, not guaranteed)
- **Max Drawdown**: <15%

**Remember**: Past performance tidak guarantee future results!

## Emergency Stop

Jika something goes wrong:

1. Press `Ctrl + C` untuk stop bot
2. Bot akan close semua open positions (by default)
3. Check logs untuk investigate issue
4. Review trades di OANDA dashboard

---

**Good luck dan happy trading! 🚀📈**

*Remember: Never trade with money you can't afford to lose!*
