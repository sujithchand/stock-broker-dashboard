const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// ─── Supported Stocks ───────────────────────────────────────────────
const SUPPORTED_STOCKS = ['GOOG', 'TSLA', 'AMZN', 'META', 'NVDA'];

const STOCK_INFO = {
  GOOG: { name: 'Alphabet Inc.', basePrice: 178.25, color: '#4285F4' },
  TSLA: { name: 'Tesla Inc.', basePrice: 248.50, color: '#E31937' },
  AMZN: { name: 'Amazon.com Inc.', basePrice: 186.75, color: '#FF9900' },
  META: { name: 'Meta Platforms Inc.', basePrice: 505.30, color: '#0668E1' },
  NVDA: { name: 'NVIDIA Corporation', basePrice: 135.40, color: '#76B900' },
};

// ─── In-Memory State ────────────────────────────────────────────────
// Current stock prices
const stockPrices = {};
SUPPORTED_STOCKS.forEach(ticker => {
  stockPrices[ticker] = {
    price: STOCK_INFO[ticker].basePrice,
    prevPrice: STOCK_INFO[ticker].basePrice,
    change: 0,
    changePercent: 0,
    high: STOCK_INFO[ticker].basePrice,
    low: STOCK_INFO[ticker].basePrice,
    open: STOCK_INFO[ticker].basePrice,
    volume: Math.floor(Math.random() * 10000000) + 1000000,
    history: [],
  };
});

// Users: email -> { subscriptions: Set<ticker> }
const users = new Map();

// WebSocket clients: ws -> { email: string }
const clients = new Map();

// ─── Stock Price Simulation ─────────────────────────────────────────
function updateStockPrices() {
  const updates = {};

  SUPPORTED_STOCKS.forEach(ticker => {
    const stock = stockPrices[ticker];
    const prevPrice = stock.price;

    // Random walk with slight upward bias
    const volatility = 0.002 + Math.random() * 0.008; // 0.2% - 1% volatility
    const direction = Math.random() > 0.48 ? 1 : -1; // slight upward bias
    const changePercent = direction * volatility;
    const newPrice = +(prevPrice * (1 + changePercent)).toFixed(2);

    stock.prevPrice = prevPrice;
    stock.price = newPrice;
    stock.change = +(newPrice - stock.open).toFixed(2);
    stock.changePercent = +(((newPrice - stock.open) / stock.open) * 100).toFixed(2);
    stock.high = Math.max(stock.high, newPrice);
    stock.low = Math.min(stock.low, newPrice);
    stock.volume += Math.floor(Math.random() * 50000);

    // Keep last 60 data points for sparkline
    stock.history.push(newPrice);
    if (stock.history.length > 60) stock.history.shift();

    updates[ticker] = {
      ticker,
      name: STOCK_INFO[ticker].name,
      color: STOCK_INFO[ticker].color,
      price: stock.price,
      prevPrice: stock.prevPrice,
      change: stock.change,
      changePercent: stock.changePercent,
      high: stock.high,
      low: stock.low,
      open: stock.open,
      volume: stock.volume,
      history: stock.history,
      timestamp: Date.now(),
    };
  });

  // Send updates only to subscribed clients
  clients.forEach((clientData, ws) => {
    if (ws.readyState === WebSocket.OPEN && clientData.email) {
      const user = users.get(clientData.email);
      if (user && user.subscriptions.size > 0) {
        const userUpdates = {};
        user.subscriptions.forEach(ticker => {
          if (updates[ticker]) {
            userUpdates[ticker] = updates[ticker];
          }
        });
        if (Object.keys(userUpdates).length > 0) {
          ws.send(JSON.stringify({
            type: 'PRICE_UPDATE',
            data: userUpdates,
          }));
        }
      }
    }
  });
}

// Update prices every second
setInterval(updateStockPrices, 1000);

// ─── WebSocket Handling ─────────────────────────────────────────────
wss.on('connection', (ws) => {
  console.log('New client connected');
  clients.set(ws, { email: null });

  ws.on('message', (message) => {
    try {
      const msg = JSON.parse(message);

      switch (msg.type) {
        case 'LOGIN': {
          const email = msg.email?.trim().toLowerCase();
          if (!email || !email.includes('@')) {
            ws.send(JSON.stringify({ type: 'ERROR', message: 'Invalid email address' }));
            return;
          }

          // Create user if not exists
          if (!users.has(email)) {
            users.set(email, { subscriptions: new Set() });
          }

          clients.set(ws, { email });

          const user = users.get(email);
          ws.send(JSON.stringify({
            type: 'LOGIN_SUCCESS',
            email,
            subscriptions: Array.from(user.subscriptions),
            supportedStocks: SUPPORTED_STOCKS.map(t => ({
              ticker: t,
              name: STOCK_INFO[t].name,
              color: STOCK_INFO[t].color,
            })),
          }));

          // Send initial prices for subscribed stocks
          if (user.subscriptions.size > 0) {
            const initialPrices = {};
            user.subscriptions.forEach(ticker => {
              const stock = stockPrices[ticker];
              initialPrices[ticker] = {
                ticker,
                name: STOCK_INFO[ticker].name,
                color: STOCK_INFO[ticker].color,
                price: stock.price,
                prevPrice: stock.prevPrice,
                change: stock.change,
                changePercent: stock.changePercent,
                high: stock.high,
                low: stock.low,
                open: stock.open,
                volume: stock.volume,
                history: stock.history,
                timestamp: Date.now(),
              };
            });
            ws.send(JSON.stringify({ type: 'PRICE_UPDATE', data: initialPrices }));
          }

          console.log(`User logged in: ${email}`);
          break;
        }

        case 'SUBSCRIBE': {
          const clientData = clients.get(ws);
          if (!clientData?.email) {
            ws.send(JSON.stringify({ type: 'ERROR', message: 'Please login first' }));
            return;
          }

          const ticker = msg.ticker?.toUpperCase();
          if (!SUPPORTED_STOCKS.includes(ticker)) {
            ws.send(JSON.stringify({ type: 'ERROR', message: `Stock ${ticker} is not supported` }));
            return;
          }

          const user = users.get(clientData.email);
          user.subscriptions.add(ticker);

          // Send immediate price for the newly subscribed stock
          const stock = stockPrices[ticker];
          ws.send(JSON.stringify({
            type: 'SUBSCRIBE_SUCCESS',
            ticker,
            subscriptions: Array.from(user.subscriptions),
          }));

          ws.send(JSON.stringify({
            type: 'PRICE_UPDATE',
            data: {
              [ticker]: {
                ticker,
                name: STOCK_INFO[ticker].name,
                color: STOCK_INFO[ticker].color,
                price: stock.price,
                prevPrice: stock.prevPrice,
                change: stock.change,
                changePercent: stock.changePercent,
                high: stock.high,
                low: stock.low,
                open: stock.open,
                volume: stock.volume,
                history: stock.history,
                timestamp: Date.now(),
              },
            },
          }));

          console.log(`${clientData.email} subscribed to ${ticker}`);
          break;
        }

        case 'UNSUBSCRIBE': {
          const clientData2 = clients.get(ws);
          if (!clientData2?.email) {
            ws.send(JSON.stringify({ type: 'ERROR', message: 'Please login first' }));
            return;
          }

          const ticker2 = msg.ticker?.toUpperCase();
          const user2 = users.get(clientData2.email);
          user2.subscriptions.delete(ticker2);

          ws.send(JSON.stringify({
            type: 'UNSUBSCRIBE_SUCCESS',
            ticker: ticker2,
            subscriptions: Array.from(user2.subscriptions),
          }));

          console.log(`${clientData2.email} unsubscribed from ${ticker2}`);
          break;
        }

        default:
          ws.send(JSON.stringify({ type: 'ERROR', message: 'Unknown message type' }));
      }
    } catch (err) {
      console.error('Error processing message:', err);
      ws.send(JSON.stringify({ type: 'ERROR', message: 'Invalid message format' }));
    }
  });

  ws.on('close', () => {
    const clientData = clients.get(ws);
    if (clientData?.email) {
      console.log(`User disconnected: ${clientData.email}`);
    }
    clients.delete(ws);
  });
});

// ─── Start Server ───────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`\n🚀 Stock Broker Dashboard Server running on http://localhost:${PORT}`);
  console.log(`📈 Supported stocks: ${SUPPORTED_STOCKS.join(', ')}`);
  console.log(`🔌 WebSocket server ready\n`);
});
