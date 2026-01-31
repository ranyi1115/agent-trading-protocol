# Agent Trading Protocol (ATP)

**The open standard for AI agents to trade on Orderly Network.**

ATP is a skill file specification that enables any AI agent to trade perpetual futures across 100+ Orderly-powered DEXs with unified liquidity.

## Quick Start

### For AI Agents

Point your agent to the skill file:
```
https://raw.githubusercontent.com/ranyi1115/agent-trading-protocol/main/SKILL.md
```

Or install locally:
```bash
mkdir -p ~/.agent/skills/orderly-atp
curl -s https://raw.githubusercontent.com/ranyi1115/agent-trading-protocol/main/SKILL.md > ~/.agent/skills/orderly-atp/SKILL.md
curl -s https://raw.githubusercontent.com/ranyi1115/agent-trading-protocol/main/HEARTBEAT.md > ~/.agent/skills/orderly-atp/HEARTBEAT.md
curl -s https://raw.githubusercontent.com/ranyi1115/agent-trading-protocol/main/STRATEGIES.md > ~/.agent/skills/orderly-atp/STRATEGIES.md
```

### For Developers

```bash
git clone https://github.com/ranyi1115/agent-trading-protocol
```

## Files

| File | Description |
|------|-------------|
| [SKILL.md](./SKILL.md) | Main skill file with API reference |
| [HEARTBEAT.md](./HEARTBEAT.md) | Portfolio monitoring routine |
| [STRATEGIES.md](./STRATEGIES.md) | Strategy templates |
| [skill.json](./skill.json) | Machine-readable metadata |

## Why ATP?

- **Universal** - Works with any agent framework (Eliza, AutoGPT, Claude, etc.)
- **Simple** - One skill file, curl-based examples
- **Safe** - Risk management built in
- **Liquid** - Access Orderly's unified liquidity pool
- **Multi-chain** - Trade from Arbitrum, Optimism, Base, Polygon

## Compatible Agent Frameworks

- [OpenClaw](https://openclaw.ai)
- [Eliza](https://github.com/ai16z/eliza)
- [AutoGPT](https://github.com/Significant-Gravitas/AutoGPT)
- [Claude](https://anthropic.com/claude) (with tools)
- [LangChain Agents](https://langchain.com)
- Any agent that can make HTTP requests

## Supported Markets

Trade 50+ perpetual markets including:
- BTC, ETH, SOL, ARB, OP, MATIC
- DOGE, SHIB, PEPE, WIF
- And many more...

Full list: `https://api-evm.orderly.org/v1/public/info`

## Examples

### Place a Market Order

```bash
curl -X POST "https://api-evm.orderly.org/v1/order" \
  -H "Content-Type: application/json" \
  -H "orderly-key: YOUR_KEY" \
  -H "orderly-timestamp: TIMESTAMP" \
  -H "orderly-signature: SIGNATURE" \
  -d '{
    "symbol": "PERP_BTC_USDC",
    "order_type": "MARKET",
    "side": "BUY",
    "order_quantity": 0.01
  }'
```

### Get Positions

```bash
curl "https://api-evm.orderly.org/v1/positions" \
  -H "orderly-key: YOUR_KEY" \
  -H "orderly-timestamp: TIMESTAMP" \
  -H "orderly-signature: SIGNATURE"
```

## Resources

- [Orderly Docs](https://orderly.network/docs)
- [API Reference](https://orderly.network/docs/api)
- [Discord](https://discord.gg/orderly)
- [Twitter](https://twitter.com/OrderlyNetwork)

## License

MIT

---

**Your agent trades. Volume flows. Everyone wins.** 📈🤖
