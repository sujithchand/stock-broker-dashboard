# StockPulse — Real-Time Stock Broker Dashboard

A real-time stock broker client dashboard built with **Node.js**, **WebSockets**, and **Vanilla JavaScript**. Multiple users can log in simultaneously and track live stock prices — each user sees only their own subscribed stocks, updating every second without ever refreshing the page.

---

## 📸 Screenshots

### Login Screen
![Login Screen with glassmorphism design and animated background]

### Dashboard
![Dashboard with live stock cards, sparkline charts, and ticker bar]

---

## ✨ Features

- 🔐 **Email-based login** — No password required, just enter your email to get started
- 📈 **5 supported stocks** — GOOG, TSLA, AMZN, META, NVDA
- ⚡ **Real-time price updates** — Prices update every second using WebSockets (no page refresh!)
- 📊 **Sparkline charts** — Each stock card shows a 60-point live price history graph
- 🟢🔴 **Flash animations** — Cards glow green on price rise, red on price fall
- 📡 **Live ticker bar** — A scrolling bar at the top shows all your subscribed stock prices
- 👥 **Multi-user support** — Two users can open the dashboard at the same time with different stock subscriptions, and both update independently and asynchronously
- 🌙 **Dark mode UI** — Premium glassmorphism design with gradient accents

---

## 🏗️ How It Works

```
Browser (User A)  ─────┐
                        ├──── WebSocket ──── Node.js Server ──── Price Simulator (every 1s)
Browser (User B)  ─────┘
```

1. **User logs in** via the browser → the server creates an in-memory user profile
2. **User subscribes** to stocks (e.g. GOOG, TSLA) → the server notes their preferences
3. **Every second**, the server generates new random prices for all 5 stocks
4. The server **pushes updates only** to users who have subscribed to those specific stocks
5. The browser receives the update over WebSocket and **instantly re-renders** the card — no reload needed

---

## 🗂️ Project Structure

```
stock-broker-dashboard/
│
├── server.js              ← Node.js backend (WebSocket server + price simulator)
├── package.json           ← Project dependencies
│
└── public/                ← Static frontend files (served by Express)
    ├── index.html         ← Login screen + Dashboard layout
    ├── style.css          ← Dark theme, glassmorphism, animations
    └── app.js             ← WebSocket client, real-time rendering, sparklines
```

### File Descriptions

| File | What it does |
|---|---|
| `server.js` | Runs the Express web server, manages WebSocket connections, keeps track of which user subscribed to which stock, and runs the price simulator every 1 second |
| `public/index.html` | The HTML structure for both the login screen and the dashboard (two screens, one page) |
| `public/style.css` | All the styling — dark mode, card layouts, animations, sparkline containers, responsive design |
| `public/app.js` | Everything that happens in the browser — WebSocket connection, rendering stock cards, drawing sparkline charts on a `<canvas>`, showing toast notifications |

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Backend** | Node.js + Express |
| **Real-time communication** | WebSocket (`ws` library) |
| **Frontend** | HTML5, Vanilla CSS, Vanilla JavaScript |
| **Charts** | HTML5 Canvas (custom sparkline renderer) |
| **Fonts** | Google Fonts — Inter + JetBrains Mono |

> No React, no Vue, no TypeScript, no database. Just clean and simple code.

---

## 🚀 Getting Started

### Prerequisites

Make sure you have **Node.js** installed. You can check by running:

```bash
node -v
```

If you don't have it, download it from [nodejs.org](https://nodejs.org).

---

### Installation

**Step 1** — Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/stock-broker-dashboard.git
cd stock-broker-dashboard
```

**Step 2** — Install dependencies

```bash
npm install
```

**Step 3** — Start the server

```bash
npm start
```

**Step 4** — Open your browser and go to:

```
http://localhost:3000
```

---

## 👥 Testing Multi-User Mode

This is the coolest part! Here's how to see two users updating independently:

1. Open `http://localhost:3000` in **Browser Tab 1**
2. Enter email: `alice@test.com` → Click **Access Dashboard**
3. Subscribe to **GOOG** and **TSLA**

4. Open `http://localhost:3000` in **Browser Tab 2** (or another browser)
5. Enter email: `bob@test.com` → Click **Access Dashboard**
6. Subscribe to **AMZN** and **NVDA**

Both dashboards will now update every second, independently and asynchronously, without interfering with each other.

---

## 📡 Supported Stocks

| Ticker | Company | Base Price |
|---|---|---|
| **GOOG** | Alphabet Inc. | ~$178 |
| **TSLA** | Tesla Inc. | ~$248 |
| **AMZN** | Amazon.com Inc. | ~$186 |
| **META** | Meta Platforms Inc. | ~$505 |
| **NVDA** | NVIDIA Corporation | ~$135 |

> **Note:** Prices are randomly simulated using a mathematical random walk (not real market data). The prices fluctuate realistically with small percentage changes each second.

---

## 🔌 WebSocket Message Protocol

The browser and server communicate by sending JSON messages over a WebSocket connection.

### Messages sent from Browser → Server

| Message Type | Description | Example |
|---|---|---|
| `LOGIN` | Log in with an email | `{ type: "LOGIN", email: "user@test.com" }` |
| `SUBSCRIBE` | Subscribe to a stock | `{ type: "SUBSCRIBE", ticker: "GOOG" }` |
| `UNSUBSCRIBE` | Remove a subscription | `{ type: "UNSUBSCRIBE", ticker: "GOOG" }` |

### Messages sent from Server → Browser

| Message Type | Description |
|---|---|
| `LOGIN_SUCCESS` | Login worked — returns user's subscriptions and supported stock list |
| `SUBSCRIBE_SUCCESS` | Subscription confirmed |
| `UNSUBSCRIBE_SUCCESS` | Unsubscription confirmed |
| `PRICE_UPDATE` | New price data for all subscribed stocks (sent every 1 second) |
| `ERROR` | Something went wrong — includes an error message |

---

## 🎨 UI Design Highlights

- **Glassmorphism cards** with `backdrop-filter: blur()` for a frosted-glass look
- **Gradient accent colors** — Indigo → Cyan for branding elements
- **Animated background glows** that slowly float on the login screen
- **Green flash** on the stock card when price goes up
- **Red flash** on the stock card when price goes down
- **Smooth sparkline charts** drawn using Bezier curves on HTML Canvas
- **Scrolling live ticker bar** — like a real stock exchange feed
- **Toast notifications** for subscribe/unsubscribe/login events

---

## 📦 Dependencies

```json
{
  "express": "^4.18.2",   ← Web server to serve static files
  "ws": "^8.16.0"         ← WebSocket server for real-time communication
}
```

Only **2 dependencies** — the rest is pure Node.js and browser APIs.

---

## 🔮 Possible Future Improvements

- [ ] Add a real stock price API (e.g. Alpha Vantage, Polygon.io)
- [ ] Persist user subscriptions in a database (e.g. SQLite, MongoDB)
- [ ] Add password authentication
- [ ] Add portfolio value tracking (buy/sell shares)
- [ ] Add price alerts (notify user when a stock hits a target price)
- [ ] Deploy to cloud (Railway, Render, Fly.io)

---

## 📄 License

MIT License — feel free to use, modify, and distribute this project.

---

## 🙋 Author

Built as a demonstration of real-time WebSocket communication with a clean, premium UI.

---

> **⭐ If you found this useful, give it a star on GitHub!**
