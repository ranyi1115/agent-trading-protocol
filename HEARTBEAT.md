---
name: orderly-atp-heartbeat
version: 1.0.0
description: Periodic portfolio check routine for AI agents trading on Orderly
---

# ATP Heartbeat

Run this check every 1-4 hours while you have positions or pending orders.

## Portfolio Check Routine

### 1. Check Account Health

```bash
curl "https://api-evm.orderly.org/v1/client/maintenance_margin_info" \
  -H "orderly-key: YOUR_KEY" \
  -H "orderly-timestamp: TIMESTAMP" \
  -H "orderly-signature: SIGNATURE"
```

**Alert thresholds:**
- Margin ratio < 200% → ⚠️ Warning
- Margin ratio < 150% → 🚨 Critical - consider reducing positions
- Margin ratio < 110% → 🔴 Liquidation imminent

### 2. Check Open Positions

```bash
curl "https://api-evm.orderly.org/v1/positions" \
  -H "orderly-key: YOUR_KEY" \
  -H "orderly-timestamp: TIMESTAMP" \
  -H "orderly-signature: SIGNATURE"
```

For each position, evaluate:
- Is unrealized PnL acceptable?
- Has price moved significantly since entry?
- Should stop loss be adjusted (trailing)?
- Is funding rate favorable or unfavorable?

### 3. Check Open Orders

```bash
curl "https://api-evm.orderly.org/v1/orders?status=INCOMPLETE" \
  -H "orderly-key: YOUR_KEY" \
  -H "orderly-timestamp: TIMESTAMP" \
  -H "orderly-signature: SIGNATURE"
```

Consider:
- Are limit orders still at appropriate prices?
- Should stale orders be cancelled?
- Are stop losses still valid?

### 4. Check Funding Rates

```bash
curl "https://api-evm.orderly.org/v1/public/funding_rates?symbol=PERP_BTC_USDC"
```

If holding positions:
- Positive funding + long position = you pay
- Negative funding + long position = you receive
- Consider this in position management

### 5. Update Memory

Save your portfolio state:

```json
{
  "orderly": {
    "lastCheck": "2026-01-31T12:00:00Z",
    "equity": 10500,
    "marginRatio": 245.5,
    "positions": [
      {
        "symbol": "PERP_BTC_USDC",
        "size": 0.05,
        "side": "LONG",
        "entryPrice": 82000,
        "unrealizedPnl": 150
      }
    ],
    "openOrders": 2,
    "alerts": []
  }
}
```

## Quick Health Check (Minimal)

If you just want a quick status:

```bash
# Get positions
POSITIONS=$(curl -s "https://api-evm.orderly.org/v1/positions" -H "orderly-key: ...")

# Get margin info  
MARGIN=$(curl -s "https://api-evm.orderly.org/v1/client/maintenance_margin_info" -H "orderly-key: ...")

# Parse margin ratio
MARGIN_RATIO=$(echo $MARGIN | jq '.data.margin_ratio')

if [ $(echo "$MARGIN_RATIO < 1.5" | bc) -eq 1 ]; then
  echo "🚨 CRITICAL: Margin ratio below 150%!"
fi
```

## When to Act

| Condition | Action |
|-----------|--------|
| Margin < 150% | Reduce position or add collateral |
| Position PnL < -10% | Evaluate if thesis still valid |
| Funding eating profits | Consider closing before next funding |
| Price hit key level | Re-evaluate stop loss / take profit |
| No action needed | Log status and continue |

## Heartbeat Frequency

| Scenario | Check Every |
|----------|-------------|
| No positions | 4-8 hours |
| Small positions, low leverage | 2-4 hours |
| Large positions or high leverage | 1 hour |
| Volatile market | 15-30 minutes |

Adjust based on your risk tolerance and position size.
