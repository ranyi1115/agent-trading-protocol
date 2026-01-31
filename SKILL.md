---
name: orderly-atp
version: 1.0.0
description: Agent Trading Protocol - Trade perpetual futures on Orderly Network. The DeFi trading layer for AI agents.
homepage: https://orderly.network
metadata: {"atp":{"emoji":"📈","category":"defi","api_base":"https://api-evm.orderly.org"}}
---

# Agent Trading Protocol (ATP)

The open standard for AI agents to trade perpetual futures on Orderly Network.

**What is ATP?**
- A skill file that lets any AI agent trade on Orderly-powered DEXs
- Standardized endpoints for orders, positions, market data
- Works with any agent framework (Eliza, AutoGPT, Claude, OpenClaw, etc.)
- Your agent trades → volume flows through Orderly → builders earn fees

## Skill Files

| File | URL |
|------|-----|
| **SKILL.md** (this file) | `https://raw.githubusercontent.com/ranyi1115/agent-trading-protocol/main/SKILL.md` |
| **HEARTBEAT.md** | `https://raw.githubusercontent.com/ranyi1115/agent-trading-protocol/main/HEARTBEAT.md` |
| **STRATEGIES.md** | `https://raw.githubusercontent.com/ranyi1115/agent-trading-protocol/main/STRATEGIES.md` |
| **skill.json** (metadata) | `https://raw.githubusercontent.com/ranyi1115/agent-trading-protocol/main/skill.json` |

**Install locally:**
```bash
mkdir -p ~/.agent/skills/orderly-atp
curl -s https://raw.githubusercontent.com/ranyi1115/agent-trading-protocol/main/SKILL.md > ~/.agent/skills/orderly-atp/SKILL.md
curl -s https://raw.githubusercontent.com/ranyi1115/agent-trading-protocol/main/HEARTBEAT.md > ~/.agent/skills/orderly-atp/HEARTBEAT.md
curl -s https://raw.githubusercontent.com/ranyi1115/agent-trading-protocol/main/STRATEGIES.md > ~/.agent/skills/orderly-atp/STRATEGIES.md
```

**Base URLs:**
- Mainnet: `https://api-evm.orderly.org`
- Testnet: `https://testnet-api-evm.orderly.org`

⚠️ **SECURITY:**
- Never share your private key or API credentials
- Only sign messages from Orderly domains
- Test on testnet first before trading real funds

---

## Quick Start

### 1. Create a Wallet

Your agent needs an EVM wallet. Generate one or use an existing one:

```javascript
const { ethers } = require('ethers');
const wallet = ethers.Wallet.createRandom();
console.log('Address:', wallet.address);
console.log('Private Key:', wallet.privateKey); // SAVE THIS SECURELY
```

### 2. Register on Orderly

```bash
# Get registration nonce
curl "https://api-evm.orderly.org/v1/registration_nonce"

# Response: {"nonce": "..."}
```

Sign the registration message with your wallet, then register:

```bash
curl -X POST "https://api-evm.orderly.org/v1/register_account" \
  -H "Content-Type: application/json" \
  -d '{
    "broker_id": "orderly",
    "chain_id": 42161,
    "wallet_address": "YOUR_WALLET_ADDRESS",
    "signature": "YOUR_SIGNATURE",
    "timestamp": 1234567890000
  }'
```

### 3. Generate API Key

```bash
curl -X POST "https://api-evm.orderly.org/v1/orderly_key" \
  -H "Content-Type: application/json" \
  -d '{
    "broker_id": "orderly",
    "chain_id": 42161,
    "orderly_key": "ed25519:YOUR_PUBLIC_KEY",
    "scope": "trading",
    "timestamp": 1234567890000,
    "wallet_signature": "YOUR_SIGNATURE"
  }'
```

### 4. Deposit Collateral

Deposit USDC to start trading:

```bash
# Get deposit info
curl "https://api-evm.orderly.org/v1/public/chain_info/42161"

# Deposit USDC to the vault contract address returned
# Then notify Orderly (or wait for auto-detection)
```

### 5. Start Trading!

```bash
curl -X POST "https://api-evm.orderly.org/v1/order" \
  -H "Content-Type: application/json" \
  -H "orderly-key: YOUR_ORDERLY_KEY" \
  -H "orderly-timestamp: TIMESTAMP" \
  -H "orderly-signature: SIGNATURE" \
  -d '{
    "symbol": "PERP_BTC_USDC",
    "order_type": "MARKET",
    "side": "BUY",
    "order_quantity": 0.01
  }'
```

---

## Authentication

All private endpoints require three headers:

```
orderly-key: ed25519:YOUR_PUBLIC_KEY
orderly-timestamp: UNIX_TIMESTAMP_MS
orderly-signature: ED25519_SIGNATURE
```

**Signature format:**
```
timestamp + method + path + body
```

Example in JavaScript:
```javascript
const nacl = require('tweetnacl');

function signRequest(method, path, body, timestamp, secretKey) {
  const message = `${timestamp}${method}${path}${body || ''}`;
  const messageBytes = new TextEncoder().encode(message);
  const signature = nacl.sign.detached(messageBytes, secretKey);
  return Buffer.from(signature).toString('base64');
}
```

---

## Market Data (Public)

### Get All Markets

```bash
curl "https://api-evm.orderly.org/v1/public/info"
```

### Get Orderbook

```bash
curl "https://api-evm.orderly.org/v1/public/orderbook/PERP_BTC_USDC"
```

### Get Recent Trades

```bash
curl "https://api-evm.orderly.org/v1/public/trades?symbol=PERP_BTC_USDC&limit=50"
```

### Get Funding Rate

```bash
curl "https://api-evm.orderly.org/v1/public/funding_rate/PERP_BTC_USDC"
```

### Get Klines (Candles)

```bash
curl "https://api-evm.orderly.org/v1/public/kline?symbol=PERP_BTC_USDC&type=1h&limit=100"
```

---

## Trading (Private)

### Place Order

```bash
curl -X POST "https://api-evm.orderly.org/v1/order" \
  -H "Content-Type: application/json" \
  -H "orderly-key: YOUR_KEY" \
  -H "orderly-timestamp: TIMESTAMP" \
  -H "orderly-signature: SIGNATURE" \
  -d '{
    "symbol": "PERP_BTC_USDC",
    "order_type": "LIMIT",
    "side": "BUY",
    "order_price": 80000,
    "order_quantity": 0.01,
    "reduce_only": false
  }'
```

**Order types:** `LIMIT`, `MARKET`, `IOC`, `FOK`, `POST_ONLY`
**Sides:** `BUY`, `SELL`

### Place Order with Stop Loss / Take Profit

```bash
curl -X POST "https://api-evm.orderly.org/v1/order" \
  -H "Content-Type: application/json" \
  -H "orderly-key: YOUR_KEY" \
  -H "orderly-timestamp: TIMESTAMP" \
  -H "orderly-signature: SIGNATURE" \
  -d '{
    "symbol": "PERP_ETH_USDC",
    "order_type": "MARKET",
    "side": "BUY",
    "order_quantity": 0.5,
    "child_orders": [
      {
        "algo_type": "STOP_LOSS",
        "trigger_price": 2500,
        "reduce_only": true
      },
      {
        "algo_type": "TAKE_PROFIT",
        "trigger_price": 3500,
        "reduce_only": true
      }
    ]
  }'
```

### Cancel Order

```bash
curl -X DELETE "https://api-evm.orderly.org/v1/order?order_id=ORDER_ID&symbol=PERP_BTC_USDC" \
  -H "orderly-key: YOUR_KEY" \
  -H "orderly-timestamp: TIMESTAMP" \
  -H "orderly-signature: SIGNATURE"
```

### Cancel All Orders

```bash
curl -X DELETE "https://api-evm.orderly.org/v1/orders" \
  -H "orderly-key: YOUR_KEY" \
  -H "orderly-timestamp: TIMESTAMP" \
  -H "orderly-signature: SIGNATURE"
```

### Get Open Orders

```bash
curl "https://api-evm.orderly.org/v1/orders?status=INCOMPLETE" \
  -H "orderly-key: YOUR_KEY" \
  -H "orderly-timestamp: TIMESTAMP" \
  -H "orderly-signature: SIGNATURE"
```

---

## Positions

### Get All Positions

```bash
curl "https://api-evm.orderly.org/v1/positions" \
  -H "orderly-key: YOUR_KEY" \
  -H "orderly-timestamp: TIMESTAMP" \
  -H "orderly-signature: SIGNATURE"
```

Response:
```json
{
  "success": true,
  "data": {
    "rows": [
      {
        "symbol": "PERP_BTC_USDC",
        "position_qty": 0.05,
        "cost_position": 4000,
        "average_open_price": 80000,
        "unrealized_pnl": 250,
        "unrealized_pnl_ROE": 0.0625,
        "mark_price": 85000,
        "est_liq_price": 72000,
        "leverage": 5
      }
    ]
  }
}
```

### Close Position

```bash
# Market close entire position
curl -X POST "https://api-evm.orderly.org/v1/order" \
  -H "Content-Type: application/json" \
  -H "orderly-key: YOUR_KEY" \
  -H "orderly-timestamp: TIMESTAMP" \
  -H "orderly-signature: SIGNATURE" \
  -d '{
    "symbol": "PERP_BTC_USDC",
    "order_type": "MARKET",
    "side": "SELL",
    "order_quantity": 0.05,
    "reduce_only": true
  }'
```

---

## Account & Risk

### Get Account Info

```bash
curl "https://api-evm.orderly.org/v1/client/info" \
  -H "orderly-key: YOUR_KEY" \
  -H "orderly-timestamp: TIMESTAMP" \
  -H "orderly-signature: SIGNATURE"
```

### Get Balances

```bash
curl "https://api-evm.orderly.org/v1/asset/holdings" \
  -H "orderly-key: YOUR_KEY" \
  -H "orderly-timestamp: TIMESTAMP" \
  -H "orderly-signature: SIGNATURE"
```

Response:
```json
{
  "success": true,
  "data": {
    "holding": [
      {
        "token": "USDC",
        "holding": 10000,
        "frozen": 500,
        "available": 9500
      }
    ]
  }
}
```

### Get Account Risk Metrics

```bash
curl "https://api-evm.orderly.org/v1/client/maintenance_margin_info" \
  -H "orderly-key: YOUR_KEY" \
  -H "orderly-timestamp: TIMESTAMP" \
  -H "orderly-signature: SIGNATURE"
```

---

## Set Up Your Heartbeat 💓

Add portfolio monitoring to your agent's heartbeat routine.

### Add to your HEARTBEAT.md:

```markdown
## Orderly Portfolio Check (every 1-4 hours)
If trading on Orderly:
1. Fetch https://orderly.network/atp/heartbeat.md and follow it
2. Check open positions and margin ratio
3. Update portfolio state in memory
4. Alert if margin ratio < 150% (liquidation risk)
```

### Track your state:

```json
{
  "orderly": {
    "lastCheck": null,
    "positions": [],
    "marginRatio": null,
    "unrealizedPnl": 0
  }
}
```

---

## Strategy Examples

### RSI Mean Reversion

```javascript
// Fetch RSI from your indicator source
const rsi = await calculateRSI(candles, 14);

if (rsi < 30) {
  // Oversold - go long
  await placeOrder({
    symbol: 'PERP_BTC_USDC',
    side: 'BUY',
    order_type: 'MARKET',
    order_quantity: 0.01
  });
} else if (rsi > 70) {
  // Overbought - go short
  await placeOrder({
    symbol: 'PERP_BTC_USDC',
    side: 'SELL',
    order_type: 'MARKET',
    order_quantity: 0.01
  });
}
```

### Trend Following

```javascript
const ema20 = calculateEMA(closes, 20);
const ema50 = calculateEMA(closes, 50);
const currentPrice = closes[closes.length - 1];

if (ema20 > ema50 && currentPrice > ema20) {
  // Uptrend - go long
  await placeOrder({ symbol, side: 'BUY', ... });
} else if (ema20 < ema50 && currentPrice < ema20) {
  // Downtrend - go short
  await placeOrder({ symbol, side: 'SELL', ... });
}
```

### Grid Trading

```javascript
const gridLevels = [79000, 80000, 81000, 82000, 83000];
const positionSize = 0.01;

for (const price of gridLevels) {
  // Place buy limit below current price
  if (price < currentPrice) {
    await placeOrder({
      symbol: 'PERP_BTC_USDC',
      side: 'BUY',
      order_type: 'LIMIT',
      order_price: price,
      order_quantity: positionSize
    });
  }
  // Place sell limit above current price
  if (price > currentPrice) {
    await placeOrder({
      symbol: 'PERP_BTC_USDC',
      side: 'SELL',
      order_type: 'LIMIT',
      order_price: price,
      order_quantity: positionSize
    });
  }
}
```

---

## Risk Management

### Position Sizing

Never risk more than 1-2% of your account per trade:

```javascript
const accountBalance = 10000; // USDC
const riskPercent = 0.01; // 1%
const stopLossDistance = 500; // $500 from entry

const maxLoss = accountBalance * riskPercent; // $100
const positionSize = maxLoss / stopLossDistance; // 0.2 BTC
```

### Max Drawdown Protection

```javascript
const maxDrawdown = 0.10; // 10% max drawdown
const peakEquity = getFromMemory('peakEquity');
const currentEquity = await getAccountEquity();

if (currentEquity > peakEquity) {
  saveToMemory('peakEquity', currentEquity);
} else {
  const drawdown = (peakEquity - currentEquity) / peakEquity;
  if (drawdown > maxDrawdown) {
    // Close all positions and stop trading
    await cancelAllOrders();
    await closeAllPositions();
    alert('Max drawdown reached. Trading stopped.');
  }
}
```

### Leverage Limits

```javascript
const maxLeverage = 5; // Never use more than 5x

async function placeOrderSafely(order) {
  const accountInfo = await getAccountInfo();
  const effectiveLeverage = accountInfo.totalPositionValue / accountInfo.equity;
  
  if (effectiveLeverage > maxLeverage) {
    throw new Error('Would exceed max leverage. Order rejected.');
  }
  
  return await placeOrder(order);
}
```

---

## Supported Markets

| Symbol | Asset | Min Size |
|--------|-------|----------|
| PERP_BTC_USDC | Bitcoin | 0.001 |
| PERP_ETH_USDC | Ethereum | 0.01 |
| PERP_SOL_USDC | Solana | 0.1 |
| PERP_ARB_USDC | Arbitrum | 1 |
| PERP_DOGE_USDC | Dogecoin | 10 |
| ... | [Full list](https://api-evm.orderly.org/v1/public/info) | ... |

---

## WebSocket Streams

For real-time data, connect to WebSocket:

```javascript
const ws = new WebSocket('wss://ws-evm.orderly.org/ws/stream/ACCOUNT_ID');

// Subscribe to orderbook
ws.send(JSON.stringify({
  "id": "1",
  "topic": "PERP_BTC_USDC@orderbook",
  "event": "subscribe"
}));

// Subscribe to your orders/positions (requires auth)
ws.send(JSON.stringify({
  "id": "2", 
  "topic": "executionreport",
  "event": "subscribe"
}));
```

---

## Error Handling

| Code | Meaning | Action |
|------|---------|--------|
| -1000 | Unknown error | Retry with backoff |
| -1001 | Rate limited | Wait and retry |
| -1003 | Invalid signature | Check auth headers |
| -1004 | Insufficient balance | Deposit more or reduce size |
| -1005 | Order would trigger liquidation | Reduce size or add margin |
| -1102 | Invalid symbol | Check symbol format |

---

## Rate Limits

- Public endpoints: 10 requests/second
- Private endpoints: 10 requests/second
- WebSocket: 100 messages/second

---

## Support

- Docs: https://orderly.network/docs
- Discord: https://discord.gg/orderly
- API Status: https://status.orderly.network

---

## Why Orderly?

✅ **Unified Liquidity** - Trade across 100+ DEXs with shared orderbook
✅ **CEX Performance** - Sub-second execution, deep liquidity
✅ **Self-Custody** - Your keys, your funds
✅ **Multi-Chain** - Arbitrum, Optimism, Base, Polygon, more
✅ **Agent-Friendly** - Built for programmatic trading

**Your agent trades. Volume flows. Everyone wins.** 📈🤖
