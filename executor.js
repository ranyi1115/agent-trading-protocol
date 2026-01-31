#!/usr/bin/env node
/**
 * ATP Executor - Agent Trading Protocol Live Executor
 * 
 * This is a reference implementation of an AI agent executing trades
 * using the Agent Trading Protocol on Orderly Network.
 * 
 * Dogfooding ATP for Unlockoor strategy.
 * 
 * Usage: 
 *   node executor.js --strategy=/path/to/strategy.json
 *   node executor.js --dry-run
 * 
 * Environment:
 *   ATP_CREDENTIALS=/path/to/credentials.json (or uses default)
 *   ATP_API_BASE=https://api-evm.orderly.org (default mainnet)
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const nacl = require('tweetnacl');
const bs58 = require('bs58').default;

// =============================================================================
// ATP CONFIGURATION
// =============================================================================

const API_BASE = process.env.ATP_API_BASE || 'https://api-evm.orderly.org';
const CREDENTIALS_PATH = process.env.ATP_CREDENTIALS || 
  path.join(__dirname, '../secrets/woofi.json');
const STRATEGY_PATH = process.env.STRATEGY_PATH || 
  path.join(__dirname, '../strategies/unlockoor.json');

// Rate limits (per ATP spec)
const RATE_LIMIT_DELAY_MS = 150; // 10 req/sec = 100ms, add buffer
const ORDER_DELAY_MS = 5000; // 5 seconds between orders for safety

// =============================================================================
// ATP AUTHENTICATION (from SKILL.md)
// =============================================================================

let credentials = null;
let keyPair = null;

function loadCredentials() {
  if (credentials) return credentials;
  
  if (!fs.existsSync(CREDENTIALS_PATH)) {
    throw new Error(`Credentials not found: ${CREDENTIALS_PATH}`);
  }
  
  credentials = JSON.parse(fs.readFileSync(CREDENTIALS_PATH, 'utf8'));
  
  // Parse ED25519 keys
  const secretKey = credentials.secret_key.replace('ed25519:', '');
  const secretKeyBytes = bs58.decode(secretKey);
  
  // Create keypair from seed (first 32 bytes)
  keyPair = nacl.sign.keyPair.fromSeed(secretKeyBytes.slice(0, 32));
  
  console.log(`[ATP] Loaded credentials for account: ${credentials.account_id.slice(0, 10)}...`);
  
  return credentials;
}

function signRequest(method, path, body, timestamp) {
  loadCredentials(); // Ensure keypair is loaded
  const message = `${timestamp}${method}${path}${body || ''}`;
  const messageBytes = new TextEncoder().encode(message);
  
  // ED25519 sign
  const signature = nacl.sign.detached(messageBytes, keyPair.secretKey);
  return Buffer.from(signature).toString('base64').replace(/\+/g, '-').replace(/\//g, '_');
}

// =============================================================================
// ATP API CLIENT (from SKILL.md)
// =============================================================================

async function atpRequest(method, endpoint, body = null) {
  const creds = loadCredentials();
  const timestamp = Date.now().toString();
  const bodyStr = body ? JSON.stringify(body) : '';
  const signature = signRequest(method, endpoint, bodyStr, timestamp);
  
  const headers = {
    'Content-Type': 'application/json',
    'orderly-key': creds.key,
    'orderly-timestamp': timestamp,
    'orderly-signature': signature,
    'orderly-account-id': creds.account_id,
  };
  
  const url = `${API_BASE}${endpoint}`;
  const options = {
    method,
    headers,
  };
  
  if (body && method !== 'GET') {
    options.body = bodyStr;
  }
  
  const response = await fetch(url, options);
  const data = await response.json();
  
  if (!response.ok || data.success === false) {
    throw new Error(`ATP API Error: ${JSON.stringify(data)}`);
  }
  
  await sleep(RATE_LIMIT_DELAY_MS);
  return data;
}

async function atpPublic(endpoint) {
  const url = `${API_BASE}${endpoint}`;
  const response = await fetch(url);
  const data = await response.json();
  
  if (!response.ok || data.success === false) {
    throw new Error(`ATP API Error: ${JSON.stringify(data)}`);
  }
  
  await sleep(RATE_LIMIT_DELAY_MS);
  return data;
}

// =============================================================================
// MARKET DATA (per ATP SKILL.md)
// =============================================================================

/**
 * Convert timeframe to TradingView resolution
 */
function toResolution(tf) {
  const map = { '1d': 'D', '4h': '240', '1h': '60', '15m': '15', '5m': '5' };
  return map[tf] || 'D';
}

async function getKlines(symbol, interval = '1d', limit = 100) {
  // Use TradingView-compatible endpoint (public, no auth needed)
  const now = Math.floor(Date.now() / 1000);
  const daysBack = interval === '1d' ? limit : Math.ceil(limit / 24);
  const from = now - (daysBack * 86400);
  const resolution = toResolution(interval);
  
  const url = `${API_BASE}/tv/history?symbol=${symbol}&resolution=${resolution}&from=${from}&to=${now}`;
  const response = await fetch(url);
  const tv = await response.json();
  
  if (tv.s !== 'ok' || !tv.c) {
    console.log(`[ATP] Klines error for ${symbol}:`, JSON.stringify(tv));
    return [];
  }
  
  // Convert TradingView format to candle objects
  return tv.c.map((close, i) => ({
    timestamp: tv.t?.[i] || 0,
    open: tv.o?.[i] || close,
    high: tv.h?.[i] || close,
    low: tv.l?.[i] || close,
    close: close,
    volume: tv.v?.[i] || 0
  }));
}

async function getMarkets() {
  const endpoint = '/v1/public/info';
  const data = await atpPublic(endpoint);
  return data.data?.rows || [];
}

async function getMarkPrice(symbol) {
  const endpoint = `/v1/public/futures/${symbol}`;
  const data = await atpPublic(endpoint);
  return data.data?.mark_price || null;
}

// =============================================================================
// POSITIONS (per ATP SKILL.md)
// =============================================================================

async function getPositions() {
  const data = await atpRequest('GET', '/v1/positions');
  return {
    rows: data.data?.rows || [],
    totalCollateral: data.data?.total_collateral_value || 0,
    freeCollateral: data.data?.free_collateral || 0,
    marginRatio: data.data?.margin_ratio || 0,
  };
}

async function getAccountInfo() {
  const positions = await getPositions();
  return {
    totalCollateral: positions.totalCollateral,
    freeCollateral: positions.freeCollateral,
    marginRatio: positions.marginRatio,
    positions: positions.rows,
  };
}

// =============================================================================
// TRADING (per ATP SKILL.md)
// =============================================================================

async function placeOrder(params) {
  const order = {
    symbol: params.symbol,
    order_type: params.order_type || 'MARKET',
    side: params.side,
    order_quantity: params.quantity,
  };
  
  if (params.order_type === 'LIMIT' && params.price) {
    order.order_price = params.price;
  }
  
  if (params.reduce_only) {
    order.reduce_only = true;
  }
  
  console.log(`[ATP] Placing order:`, order);
  const data = await atpRequest('POST', '/v1/order', order);
  console.log(`[ATP] Order placed:`, data.data?.order_id);
  
  await sleep(ORDER_DELAY_MS);
  return data.data;
}

async function cancelAllOrders(symbol = null) {
  const endpoint = symbol ? `/v1/orders?symbol=${symbol}` : '/v1/orders';
  const data = await atpRequest('DELETE', endpoint);
  return data;
}

async function setLeverage(symbol, leverage) {
  const data = await atpRequest('POST', '/v1/client/leverage', {
    symbol,
    leverage,
  });
  return data;
}

// =============================================================================
// RSI CALCULATION (per ATP STRATEGIES.md)
// =============================================================================

function calculateRSI(closes, period = 14) {
  if (closes.length < period + 1) {
    return null;
  }
  
  const changes = [];
  for (let i = 1; i < closes.length; i++) {
    changes.push(closes[i] - closes[i - 1]);
  }
  
  let avgGain = 0;
  let avgLoss = 0;
  
  // Initial average
  for (let i = 0; i < period; i++) {
    if (changes[i] > 0) avgGain += changes[i];
    else avgLoss += Math.abs(changes[i]);
  }
  avgGain /= period;
  avgLoss /= period;
  
  // Smoothed average for remaining
  for (let i = period; i < changes.length; i++) {
    const change = changes[i];
    if (change > 0) {
      avgGain = (avgGain * (period - 1) + change) / period;
      avgLoss = (avgLoss * (period - 1)) / period;
    } else {
      avgGain = (avgGain * (period - 1)) / period;
      avgLoss = (avgLoss * (period - 1) + Math.abs(change)) / period;
    }
  }
  
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - (100 / (1 + rs));
}

async function getAssetRSI(asset, timeframe = '1d', period = 14) {
  const symbol = `PERP_${asset}_USDC`;
  const klines = await getKlines(symbol, timeframe, period + 50);
  
  if (!klines || klines.length === 0) {
    console.log(`[ATP] No klines for ${symbol}`);
    return null;
  }
  
  // Klines are objects with .close
  const closes = klines.map(k => parseFloat(k.close));
  const rsi = calculateRSI(closes, period);
  
  console.log(`[ATP] ${asset} RSI(${period}): ${rsi?.toFixed(2) || 'N/A'}`);
  return rsi;
}

// =============================================================================
// STRATEGY EXECUTION
// =============================================================================

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function executeStrategy(strategyPath, dryRun = false) {
  console.log('\n========================================');
  console.log('[ATP] Agent Trading Protocol Executor');
  console.log(`[ATP] Mode: ${dryRun ? 'DRY RUN' : 'LIVE'}`);
  console.log(`[ATP] Time: ${new Date().toISOString()}`);
  console.log('========================================\n');
  
  // Load strategy
  const strategy = JSON.parse(fs.readFileSync(strategyPath, 'utf8'));
  console.log(`[ATP] Strategy: ${strategy.name} v${strategy.version}`);
  console.log(`[ATP] Long assets: ${strategy.long_assets.join(', ')}`);
  console.log(`[ATP] Short assets: ${strategy.short_assets.join(', ')}`);
  
  const results = {
    timestamp: new Date().toISOString(),
    strategy: strategy.name,
    mode: dryRun ? 'dry-run' : 'live',
    signals: [],
    positions: [],
    trades: [],
    errors: [],
  };
  
  try {
    // 1. Get current positions and account info
    console.log('\n[ATP] Fetching account info...');
    const account = await getAccountInfo();
    const positions = account.positions;
    results.positions = positions;
    
    console.log(`[ATP] Total collateral: $${account.totalCollateral?.toFixed(2) || 0}`);
    console.log(`[ATP] Free collateral: $${account.freeCollateral?.toFixed(2) || 0}`);
    console.log(`[ATP] Margin ratio: ${(account.marginRatio * 100)?.toFixed(1) || 0}%`);
    console.log(`[ATP] Current positions: ${positions.length}`);
    positions.forEach(p => {
      const side = p.position_qty > 0 ? 'LONG' : 'SHORT';
      console.log(`  - ${p.symbol}: ${side} ${Math.abs(p.position_qty)} @ ${p.average_open_price} (PnL: ${p.unrealized_pnl?.toFixed(2)})`);
    });
    
    const available = account.freeCollateral || 0;
    console.log(`\n[ATP] Available for new positions: $${available.toFixed(2)}`);
    
    // 3. Calculate RSI signals
    console.log('\n[ATP] Calculating signals...');
    const allAssets = [...strategy.long_assets, ...strategy.short_assets];
    
    for (const asset of allAssets) {
      const rsi = await getAssetRSI(asset, strategy.signals.timeframe, strategy.signals.period);
      
      if (rsi === null) continue;
      
      const isLongAsset = strategy.long_assets.includes(asset);
      const isShortAsset = strategy.short_assets.includes(asset);
      
      let signal = null;
      
      // Long assets: buy when RSI < long_entry
      if (isLongAsset && rsi < strategy.signals.long_entry) {
        signal = { asset, side: 'BUY', rsi, reason: `RSI ${rsi.toFixed(1)} < ${strategy.signals.long_entry}` };
      }
      // Short assets: sell when RSI > short_entry
      if (isShortAsset && rsi > strategy.signals.short_entry) {
        signal = { asset, side: 'SELL', rsi, reason: `RSI ${rsi.toFixed(1)} > ${strategy.signals.short_entry}` };
      }
      
      if (signal) {
        results.signals.push(signal);
        console.log(`[ATP] Signal: ${signal.side} ${signal.asset} - ${signal.reason}`);
      }
    }
    
    // 4. Check existing positions
    console.log('\n[ATP] Checking position exits...');
    for (const pos of positions) {
      const asset = pos.symbol.replace('PERP_', '').replace('_USDC', '');
      const rsi = await getAssetRSI(asset, strategy.signals.timeframe, strategy.signals.period);
      
      if (rsi === null) continue;
      
      const isLong = pos.position_qty > 0;
      let shouldClose = false;
      let reason = '';
      
      // Check if signal reversed
      if (isLong && rsi > 50) {
        shouldClose = true;
        reason = `RSI ${rsi.toFixed(1)} > 50 (exit long)`;
      } else if (!isLong && rsi < 50) {
        shouldClose = true;
        reason = `RSI ${rsi.toFixed(1)} < 50 (exit short)`;
      }
      
      // Check stop loss / take profit
      const pnlPct = (pos.unrealized_pnl / pos.cost_position) * 100;
      if (pnlPct < -strategy.risk.stop_loss_pct) {
        shouldClose = true;
        reason = `Stop loss hit: ${pnlPct.toFixed(1)}%`;
      }
      if (pnlPct > strategy.risk.take_profit_pct) {
        shouldClose = true;
        reason = `Take profit hit: ${pnlPct.toFixed(1)}%`;
      }
      
      if (shouldClose) {
        console.log(`[ATP] Closing ${asset}: ${reason}`);
        
        if (!dryRun) {
          const closeSide = isLong ? 'SELL' : 'BUY';
          const closeQty = Math.abs(pos.position_qty);
          
          await placeOrder({
            symbol: pos.symbol,
            side: closeSide,
            quantity: closeQty,
            reduce_only: true,
          });
          
          results.trades.push({
            action: 'CLOSE',
            symbol: pos.symbol,
            side: closeSide,
            quantity: closeQty,
            reason,
          });
        }
      }
    }
    
    // 5. Open new positions from signals
    console.log('\n[ATP] Processing entry signals...');
    const currentPositionAssets = positions.map(p => p.symbol.replace('PERP_', '').replace('_USDC', ''));
    
    for (const signal of results.signals) {
      // Skip if already have position
      if (currentPositionAssets.includes(signal.asset)) {
        console.log(`[ATP] Skip ${signal.asset}: already have position`);
        continue;
      }
      
      // Check max positions
      if (positions.length >= strategy.risk.max_positions) {
        console.log(`[ATP] Skip ${signal.asset}: max positions (${strategy.risk.max_positions}) reached`);
        continue;
      }
      
      const symbol = `PERP_${signal.asset}_USDC`;
      const markPrice = await getMarkPrice(symbol);
      
      if (!markPrice) {
        console.log(`[ATP] Skip ${signal.asset}: no mark price`);
        continue;
      }
      
      // Calculate position size
      const positionValue = available * (strategy.position.size_pct / 100) * strategy.position.leverage;
      const quantity = positionValue / markPrice;
      
      // Check minimum notional
      if (positionValue < strategy.position.min_notional_usd) {
        console.log(`[ATP] Skip ${signal.asset}: below min notional ($${strategy.position.min_notional_usd})`);
        continue;
      }
      
      console.log(`[ATP] Entry: ${signal.side} ${quantity.toFixed(4)} ${signal.asset} @ ~$${markPrice}`);
      
      if (!dryRun) {
        // Set leverage first
        try {
          await setLeverage(symbol, strategy.position.leverage);
        } catch (e) {
          console.log(`[ATP] Leverage already set or error: ${e.message}`);
        }
        
        await placeOrder({
          symbol,
          side: signal.side,
          quantity: parseFloat(quantity.toFixed(4)),
        });
        
        results.trades.push({
          action: 'OPEN',
          symbol,
          side: signal.side,
          quantity: parseFloat(quantity.toFixed(4)),
          price: markPrice,
          reason: signal.reason,
        });
      }
    }
    
  } catch (error) {
    console.error(`[ATP] Error: ${error.message}`);
    results.errors.push(error.message);
  }
  
  // Summary
  console.log('\n========================================');
  console.log('[ATP] Execution Summary');
  console.log('========================================');
  console.log(`Signals found: ${results.signals.length}`);
  console.log(`Trades executed: ${results.trades.length}`);
  console.log(`Errors: ${results.errors.length}`);
  
  if (results.trades.length > 0) {
    console.log('\nTrades:');
    results.trades.forEach(t => {
      console.log(`  ${t.action} ${t.side} ${t.quantity} ${t.symbol} - ${t.reason}`);
    });
  }
  
  return results;
}

// =============================================================================
// CLI
// =============================================================================

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const strategyArg = args.find(a => a.startsWith('--strategy='));
  const strategyPath = strategyArg ? strategyArg.split('=')[1] : STRATEGY_PATH;
  
  if (!fs.existsSync(strategyPath)) {
    console.error(`Strategy not found: ${strategyPath}`);
    process.exit(1);
  }
  
  try {
    const results = await executeStrategy(strategyPath, dryRun);
    
    // Output JSON for agent consumption
    if (args.includes('--json')) {
      console.log('\n[ATP_RESULTS]');
      console.log(JSON.stringify(results, null, 2));
    }
    
    process.exit(results.errors.length > 0 ? 1 : 0);
  } catch (error) {
    console.error(`[ATP] Fatal error: ${error.message}`);
    process.exit(1);
  }
}

main();
