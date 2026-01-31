---
name: orderly-atp-strategies
version: 1.0.0
description: Trading strategy templates for AI agents on Orderly
---

# ATP Strategy Templates

Ready-to-use strategy templates for AI agents. Customize parameters for your risk tolerance.

## Strategy 1: RSI Mean Reversion

**Logic:** Buy oversold, sell overbought
**Best for:** Ranging markets
**Risk:** Can fail in strong trends

```json
{
  "name": "RSI Mean Reversion",
  "type": "mean_reversion",
  "assets": ["BTC", "ETH", "SOL"],
  "timeframe": "4h",
  "signals": {
    "indicator": "rsi",
    "period": 14,
    "long_entry": 30,
    "long_exit": 50,
    "short_entry": 70,
    "short_exit": 50
  },
  "risk": {
    "stop_loss_pct": 3,
    "take_profit_pct": 6,
    "max_positions": 3,
    "position_size_pct": 5
  }
}
```

**Entry rules:**
- LONG when RSI < 30
- SHORT when RSI > 70

**Exit rules:**
- Close LONG when RSI > 50 or stop/TP hit
- Close SHORT when RSI < 50 or stop/TP hit

---

## Strategy 2: Trend Following (EMA Crossover)

**Logic:** Follow the trend
**Best for:** Trending markets
**Risk:** Whipsaws in ranging markets

```json
{
  "name": "EMA Trend Following",
  "type": "trend_following",
  "assets": ["BTC", "ETH"],
  "timeframe": "1d",
  "signals": {
    "indicator": "ema_crossover",
    "fast_period": 20,
    "slow_period": 50,
    "require_price_above": true
  },
  "risk": {
    "stop_loss_pct": 5,
    "take_profit_pct": 15,
    "trailing_stop": true,
    "trailing_pct": 3
  }
}
```

**Entry rules:**
- LONG when EMA20 > EMA50 AND price > EMA20
- SHORT when EMA20 < EMA50 AND price < EMA20

**Exit rules:**
- Trailing stop at 3% from high (longs) or low (shorts)
- Or when trend reverses

---

## Strategy 3: Bollinger Band Squeeze

**Logic:** Trade breakouts from low volatility
**Best for:** After consolidation periods
**Risk:** False breakouts

```json
{
  "name": "BB Squeeze Breakout",
  "type": "breakout",
  "assets": ["BTC", "ETH", "SOL"],
  "timeframe": "4h",
  "signals": {
    "indicator": "bb_breakout",
    "bb_period": 20,
    "bb_std": 2,
    "squeeze_threshold": 3,
    "volume_confirm": true
  },
  "risk": {
    "stop_loss_pct": 2,
    "take_profit_pct": 6,
    "max_positions": 2
  }
}
```

**Entry rules:**
- Wait for BB bandwidth < 3% (squeeze)
- LONG when price breaks above upper band
- SHORT when price breaks below lower band

---

## Strategy 4: Funding Rate Arbitrage

**Logic:** Profit from funding rate payments
**Best for:** Sustained funding rate imbalances
**Risk:** Price moves against you

```json
{
  "name": "Funding Rate Arb",
  "type": "carry",
  "assets": ["BTC", "ETH"],
  "timeframe": "8h",
  "signals": {
    "indicator": "funding_rate",
    "min_funding": 0.01,
    "direction": "counter_funding"
  },
  "risk": {
    "stop_loss_pct": 2,
    "max_hold_periods": 3,
    "hedge": false
  }
}
```

**Entry rules:**
- When funding > 0.01%: SHORT (get paid)
- When funding < -0.01%: LONG (get paid)

**Exit rules:**
- Funding normalizes or stop hit

---

## Strategy 5: Multi-Timeframe Confluence

**Logic:** Only trade when multiple timeframes agree
**Best for:** High-probability setups
**Risk:** Fewer trades, may miss moves

```json
{
  "name": "MTF Confluence",
  "type": "multi_timeframe",
  "assets": ["BTC"],
  "timeframes": ["1d", "4h", "1h"],
  "signals": {
    "daily": {
      "indicator": "trend",
      "method": "ema_200"
    },
    "4h": {
      "indicator": "rsi",
      "oversold": 40,
      "overbought": 60
    },
    "1h": {
      "indicator": "macd",
      "signal_cross": true
    }
  },
  "risk": {
    "stop_loss_pct": 2,
    "take_profit_pct": 6
  }
}
```

**Entry rules (LONG):**
1. Daily: Price above EMA200 (uptrend)
2. 4H: RSI < 40 (pullback)
3. 1H: MACD crosses above signal (momentum turning)

All three must align.

---

## Strategy 6: Grid Trading

**Logic:** Profit from volatility in a range
**Best for:** Ranging markets with clear support/resistance
**Risk:** Breakouts can cause losses

```json
{
  "name": "Grid Trading",
  "type": "grid",
  "assets": ["ETH"],
  "parameters": {
    "grid_levels": 10,
    "grid_spacing_pct": 1,
    "upper_bound": 3500,
    "lower_bound": 2500,
    "order_size": 0.1
  },
  "risk": {
    "stop_loss_below": 2400,
    "take_profit_above": 3600,
    "max_open_orders": 20
  }
}
```

**Setup:**
- Place buy limits at each grid level below price
- Place sell limits at each grid level above price
- When order fills, place opposite order one grid away

---

## Strategy 7: Momentum Scalping

**Logic:** Quick trades on strong moves
**Best for:** High volatility periods
**Risk:** Slippage, overtrading

```json
{
  "name": "Momentum Scalp",
  "type": "scalping",
  "assets": ["BTC", "ETH"],
  "timeframe": "5m",
  "signals": {
    "indicator": "rsi",
    "period": 7,
    "long_entry": 25,
    "short_entry": 75,
    "volume_spike": 2.0
  },
  "risk": {
    "stop_loss_pct": 0.5,
    "take_profit_pct": 1,
    "max_trades_per_day": 10,
    "cooldown_minutes": 30
  }
}
```

**Entry rules:**
- RSI extreme + volume spike (2x average)
- Quick in and out

---

## Risk Parameters Explained

| Parameter | Description | Typical Range |
|-----------|-------------|---------------|
| `stop_loss_pct` | Max loss per trade | 1-5% |
| `take_profit_pct` | Target profit per trade | 2-15% |
| `position_size_pct` | % of account per position | 2-10% |
| `max_positions` | Max concurrent positions | 1-5 |
| `max_leverage` | Maximum leverage to use | 1-10x |
| `trailing_stop` | Enable trailing stop | true/false |
| `trailing_pct` | Trailing stop distance | 1-5% |

## Best Practices

1. **Start small** - Test with minimal size first
2. **One strategy at a time** - Don't run conflicting strategies
3. **Monitor regularly** - Check heartbeat every few hours
4. **Adjust for volatility** - Widen stops in volatile markets
5. **Track performance** - Log all trades for analysis
6. **Kill switch** - Have a max drawdown limit

## Performance Tracking

Log each trade:

```json
{
  "trades": [
    {
      "id": "trade_001",
      "strategy": "RSI Mean Reversion",
      "symbol": "PERP_BTC_USDC",
      "side": "LONG",
      "entry_time": "2026-01-31T10:00:00Z",
      "entry_price": 82000,
      "exit_time": "2026-01-31T14:00:00Z",
      "exit_price": 83500,
      "size": 0.05,
      "pnl": 75,
      "pnl_pct": 1.83,
      "exit_reason": "take_profit"
    }
  ]
}
```

Calculate:
- Win rate
- Average win vs average loss
- Profit factor
- Sharpe ratio
- Max drawdown
