/* ═══════════════════════════════════════════════════════════════
   StockPulse — Client Application
   WebSocket-powered real-time stock dashboard
   ═══════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  // ─── DOM References ─────────────────────────────────────────
  const loginScreen = document.getElementById('login-screen');
  const dashboardScreen = document.getElementById('dashboard-screen');
  const loginForm = document.getElementById('login-form');
  const emailInput = document.getElementById('email-input');
  const logoutBtn = document.getElementById('logout-btn');
  const userEmailDisplay = document.getElementById('user-email-display');
  const userAvatar = document.getElementById('user-avatar');
  const connectionStatus = document.getElementById('connection-status');
  const marketClock = document.getElementById('market-clock');
  const stockMarketplace = document.getElementById('stock-marketplace');
  const portfolioGrid = document.getElementById('portfolio-grid');
  const portfolioEmpty = document.getElementById('portfolio-empty');
  const subscriptionCount = document.getElementById('subscription-count');
  const liveTickerContent = document.getElementById('live-ticker-content');
  const toastContainer = document.getElementById('toast-container');

  // ─── State ──────────────────────────────────────────────────
  let ws = null;
  let currentEmail = null;
  let subscriptions = new Set();
  let supportedStocks = [];
  let stockData = {};
  let reconnectAttempts = 0;
  const MAX_RECONNECT = 5;

  // ─── Initialize ─────────────────────────────────────────────
  function init() {
    loginForm.addEventListener('submit', handleLogin);
    logoutBtn.addEventListener('click', handleLogout);
    updateMarketClock();
    setInterval(updateMarketClock, 1000);
  }

  // ─── Market Clock ───────────────────────────────────────────
  function updateMarketClock() {
    const now = new Date();
    const time = now.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
    const date = now.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
    if (marketClock) {
      marketClock.textContent = `${date} • ${time}`;
    }
  }

  // ─── WebSocket Connection ───────────────────────────────────
  function connectWebSocket() {
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    ws = new WebSocket(`${protocol}//${location.host}`);

    ws.onopen = () => {
      console.log('WebSocket connected');
      reconnectAttempts = 0;
      updateConnectionStatus(true);

      // Auto-login if we have an email
      if (currentEmail) {
        ws.send(JSON.stringify({ type: 'LOGIN', email: currentEmail }));
      }
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        handleMessage(msg);
      } catch (err) {
        console.error('Failed to parse message:', err);
      }
    };

    ws.onclose = () => {
      console.log('WebSocket disconnected');
      updateConnectionStatus(false);
      attemptReconnect();
    };

    ws.onerror = (err) => {
      console.error('WebSocket error:', err);
    };
  }

  function attemptReconnect() {
    if (reconnectAttempts < MAX_RECONNECT) {
      reconnectAttempts++;
      const delay = Math.min(1000 * Math.pow(2, reconnectAttempts), 10000);
      console.log(`Reconnecting in ${delay}ms (attempt ${reconnectAttempts})`);
      setTimeout(connectWebSocket, delay);
    }
  }

  function updateConnectionStatus(connected) {
    connectionStatus.className = `connection-badge ${connected ? 'connected' : 'disconnected'}`;
    connectionStatus.querySelector('span:last-child').textContent = connected ? 'Live' : 'Offline';
  }

  // ─── Message Handler ───────────────────────────────────────
  function handleMessage(msg) {
    switch (msg.type) {
      case 'LOGIN_SUCCESS':
        onLoginSuccess(msg);
        break;
      case 'SUBSCRIBE_SUCCESS':
        subscriptions = new Set(msg.subscriptions);
        renderMarketplace();
        updateSubscriptionCount();
        showToast(`Subscribed to ${msg.ticker}`, 'success');
        break;
      case 'UNSUBSCRIBE_SUCCESS':
        subscriptions = new Set(msg.subscriptions);
        removePortfolioCard(msg.ticker);
        renderMarketplace();
        updateSubscriptionCount();
        updateLiveTicker();
        showToast(`Unsubscribed from ${msg.ticker}`, 'info');
        break;
      case 'PRICE_UPDATE':
        handlePriceUpdate(msg.data);
        break;
      case 'ERROR':
        showToast(msg.message, 'error');
        break;
    }
  }

  // ─── Login / Logout ─────────────────────────────────────────
  function handleLogin(e) {
    e.preventDefault();
    const email = emailInput.value.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      showToast('Please enter a valid email address', 'error');
      return;
    }

    currentEmail = email;
    connectWebSocket();
  }

  function onLoginSuccess(msg) {
    currentEmail = msg.email;
    subscriptions = new Set(msg.subscriptions);
    supportedStocks = msg.supportedStocks;

    // Update UI
    userEmailDisplay.textContent = msg.email;
    userAvatar.textContent = msg.email.charAt(0).toUpperCase();

    // Switch screens
    loginScreen.classList.remove('active');
    dashboardScreen.classList.add('active');

    // Render components
    renderMarketplace();
    updateSubscriptionCount();
    updatePortfolioVisibility();

    showToast(`Welcome back, ${msg.email.split('@')[0]}!`, 'success');
  }

  function handleLogout() {
    if (ws) {
      ws.close();
    }
    currentEmail = null;
    subscriptions.clear();
    stockData = {};

    dashboardScreen.classList.remove('active');
    loginScreen.classList.add('active');
    emailInput.value = '';

    // Clear portfolio
    portfolioGrid.innerHTML = '';
    liveTickerContent.innerHTML = '<span class="ticker-placeholder">Subscribe to stocks to see live prices here</span>';
  }

  // ─── Marketplace Rendering ─────────────────────────────────
  function renderMarketplace() {
    stockMarketplace.innerHTML = '';

    supportedStocks.forEach((stock) => {
      const isSubscribed = subscriptions.has(stock.ticker);
      const card = document.createElement('div');
      card.className = 'market-card';
      card.id = `market-card-${stock.ticker}`;
      card.innerHTML = `
        <div class="market-card-info">
          <div class="market-card-icon" style="background: ${stock.color}">
            ${stock.ticker.substring(0, 2)}
          </div>
          <div class="market-card-details">
            <h3>${stock.ticker}</h3>
            <p>${stock.name}</p>
          </div>
        </div>
        <button class="${isSubscribed ? 'btn-unsubscribe' : 'btn-subscribe'}"
                id="btn-${stock.ticker}"
                onclick="window.__stockAction('${stock.ticker}', ${isSubscribed})">
          ${isSubscribed ? 'Unsubscribe' : 'Subscribe'}
        </button>
      `;
      stockMarketplace.appendChild(card);
    });
  }

  // Global action handler
  window.__stockAction = function (ticker, isSubscribed) {
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      showToast('Connection lost. Reconnecting...', 'error');
      return;
    }
    ws.send(JSON.stringify({
      type: isSubscribed ? 'UNSUBSCRIBE' : 'SUBSCRIBE',
      ticker: ticker,
    }));
  };

  // ─── Portfolio Rendering ───────────────────────────────────
  function handlePriceUpdate(data) {
    Object.keys(data).forEach((ticker) => {
      const update = data[ticker];
      stockData[ticker] = update;

      const existingCard = document.getElementById(`portfolio-${ticker}`);
      if (existingCard) {
        updatePortfolioCard(ticker, update);
      } else {
        createPortfolioCard(ticker, update);
      }
    });

    updatePortfolioVisibility();
    updateLiveTicker();
  }

  function createPortfolioCard(ticker, data) {
    const card = document.createElement('div');
    card.className = 'portfolio-card';
    card.id = `portfolio-${ticker}`;
    card.style.setProperty('--card-accent', data.color);

    const isUp = data.change >= 0;
    const dir = isUp ? 'up' : 'down';
    const arrow = isUp ? '▲' : '▼';
    const sign = isUp ? '+' : '';

    card.innerHTML = `
      <div class="portfolio-card-header">
        <div class="portfolio-card-identity">
          <div class="portfolio-card-icon" style="background: ${data.color}">
            ${ticker.substring(0, 2)}
          </div>
          <div>
            <div class="portfolio-card-ticker">${ticker}</div>
            <div class="portfolio-card-name">${data.name}</div>
          </div>
        </div>
        <div class="portfolio-card-status ${dir}">
          <span>${arrow}</span>
          <span>${dir === 'up' ? 'Bullish' : 'Bearish'}</span>
        </div>
      </div>

      <div class="portfolio-card-price">
        <div class="price-current" id="price-${ticker}">$${data.price.toFixed(2)}</div>
        <div class="price-change ${dir}" id="change-${ticker}">
          <span class="arrow">${arrow}</span>
          <span>${sign}${data.change.toFixed(2)} (${sign}${data.changePercent.toFixed(2)}%)</span>
        </div>
      </div>

      <div class="sparkline-container">
        <canvas class="sparkline-canvas" id="sparkline-${ticker}"></canvas>
      </div>

      <div class="portfolio-card-stats">
        <div class="stat-item">
          <div class="stat-label">Open</div>
          <div class="stat-value" id="open-${ticker}">$${data.open.toFixed(2)}</div>
        </div>
        <div class="stat-item">
          <div class="stat-label">High</div>
          <div class="stat-value" id="high-${ticker}">$${data.high.toFixed(2)}</div>
        </div>
        <div class="stat-item">
          <div class="stat-label">Low</div>
          <div class="stat-value" id="low-${ticker}">$${data.low.toFixed(2)}</div>
        </div>
      </div>
    `;

    portfolioGrid.appendChild(card);

    // Animate entrance
    card.style.opacity = '0';
    card.style.transform = 'translateY(20px) scale(0.95)';
    requestAnimationFrame(() => {
      card.style.transition = 'all 0.4s cubic-bezier(0.16, 1, 0.3, 1)';
      card.style.opacity = '1';
      card.style.transform = 'translateY(0) scale(1)';
    });

    // Draw initial sparkline
    if (data.history && data.history.length > 1) {
      drawSparkline(ticker, data.history, data.color);
    }
  }

  function updatePortfolioCard(ticker, data) {
    const card = document.getElementById(`portfolio-${ticker}`);
    if (!card) return;

    const isUp = data.change >= 0;
    const dir = isUp ? 'up' : 'down';
    const arrow = isUp ? '▲' : '▼';
    const sign = isUp ? '+' : '';
    const priceUp = data.price >= data.prevPrice;

    // Update price with flash effect
    const priceEl = document.getElementById(`price-${ticker}`);
    priceEl.textContent = `$${data.price.toFixed(2)}`;
    priceEl.className = `price-current ${priceUp ? 'up' : 'down'}`;

    // Flash the card border
    card.classList.remove('flash-up', 'flash-down');
    void card.offsetWidth; // force reflow
    card.classList.add(priceUp ? 'flash-up' : 'flash-down');

    // Update change
    const changeEl = document.getElementById(`change-${ticker}`);
    changeEl.className = `price-change ${dir}`;
    changeEl.innerHTML = `
      <span class="arrow">${arrow}</span>
      <span>${sign}${data.change.toFixed(2)} (${sign}${data.changePercent.toFixed(2)}%)</span>
    `;

    // Update status badge
    const statusEl = card.querySelector('.portfolio-card-status');
    statusEl.className = `portfolio-card-status ${dir}`;
    statusEl.innerHTML = `<span>${arrow}</span><span>${dir === 'up' ? 'Bullish' : 'Bearish'}</span>`;

    // Update stats
    document.getElementById(`high-${ticker}`).textContent = `$${data.high.toFixed(2)}`;
    document.getElementById(`low-${ticker}`).textContent = `$${data.low.toFixed(2)}`;

    // Update sparkline
    if (data.history && data.history.length > 1) {
      drawSparkline(ticker, data.history, data.color);
    }
  }

  function removePortfolioCard(ticker) {
    const card = document.getElementById(`portfolio-${ticker}`);
    if (card) {
      card.style.transition = 'all 0.3s ease';
      card.style.opacity = '0';
      card.style.transform = 'scale(0.9)';
      setTimeout(() => card.remove(), 300);
    }
    delete stockData[ticker];
  }

  function updatePortfolioVisibility() {
    const hasStocks = subscriptions.size > 0;
    portfolioEmpty.style.display = hasStocks ? 'none' : 'flex';
    portfolioGrid.style.display = hasStocks ? 'grid' : 'none';
  }

  function updateSubscriptionCount() {
    subscriptionCount.textContent = `${subscriptions.size} Stock${subscriptions.size !== 1 ? 's' : ''}`;
  }

  // ─── Sparkline Drawing ─────────────────────────────────────
  function drawSparkline(ticker, history, color) {
    const canvas = document.getElementById(`sparkline-${ticker}`);
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();

    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;
    const padding = 4;

    const min = Math.min(...history);
    const max = Math.max(...history);
    const range = max - min || 1;

    ctx.clearRect(0, 0, w, h);

    // Draw gradient fill
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, `${color}25`);
    gradient.addColorStop(1, `${color}00`);

    ctx.beginPath();
    ctx.moveTo(padding, h - padding);

    history.forEach((val, i) => {
      const x = padding + (i / (history.length - 1)) * (w - padding * 2);
      const y = h - padding - ((val - min) / range) * (h - padding * 2);
      if (i === 0) {
        ctx.lineTo(x, y);
      } else {
        const prevX = padding + ((i - 1) / (history.length - 1)) * (w - padding * 2);
        const prevY = h - padding - ((history[i - 1] - min) / range) * (h - padding * 2);
        const cpX = (prevX + x) / 2;
        ctx.bezierCurveTo(cpX, prevY, cpX, y, x, y);
      }
    });

    ctx.lineTo(w - padding, h - padding);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();

    // Draw line
    ctx.beginPath();
    history.forEach((val, i) => {
      const x = padding + (i / (history.length - 1)) * (w - padding * 2);
      const y = h - padding - ((val - min) / range) * (h - padding * 2);
      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        const prevX = padding + ((i - 1) / (history.length - 1)) * (w - padding * 2);
        const prevY = h - padding - ((history[i - 1] - min) / range) * (h - padding * 2);
        const cpX = (prevX + x) / 2;
        ctx.bezierCurveTo(cpX, prevY, cpX, y, x, y);
      }
    });

    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Draw endpoint dot
    const lastX = w - padding;
    const lastY = h - padding - ((history[history.length - 1] - min) / range) * (h - padding * 2);

    ctx.beginPath();
    ctx.arc(lastX, lastY, 3, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(lastX, lastY, 6, 0, Math.PI * 2);
    ctx.fillStyle = `${color}30`;
    ctx.fill();
  }

  // ─── Live Ticker Bar ───────────────────────────────────────
  function updateLiveTicker() {
    if (subscriptions.size === 0) {
      liveTickerContent.innerHTML = '<span class="ticker-placeholder">Subscribe to stocks to see live prices here</span>';
      liveTickerContent.style.animation = 'none';
      return;
    }

    let html = '';
    // Duplicate items for seamless scrolling
    for (let repeat = 0; repeat < 3; repeat++) {
      subscriptions.forEach((ticker) => {
        const data = stockData[ticker];
        if (!data) return;

        const isUp = data.change >= 0;
        const sign = isUp ? '+' : '';
        const dir = isUp ? 'up' : 'down';

        html += `
          <div class="ticker-live-item">
            <span class="ticker-symbol">${ticker}</span>
            <span class="ticker-price" style="color: ${isUp ? 'var(--color-profit)' : 'var(--color-loss)'}">
              $${data.price.toFixed(2)}
            </span>
            <span class="ticker-change ${dir}">
              ${sign}${data.changePercent.toFixed(2)}%
            </span>
          </div>
          <span class="ticker-separator"></span>
        `;
      });
    }

    liveTickerContent.innerHTML = html;
    liveTickerContent.style.animation = `liveTicker ${subscriptions.size * 8}s linear infinite`;
  }

  // ─── Toast Notifications ───────────────────────────────────
  function showToast(message, type = 'info') {
    const icons = {
      success: '✓',
      error: '✕',
      info: 'ℹ',
    };

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
      <div class="toast-icon">${icons[type]}</div>
      <span>${message}</span>
    `;

    toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('toast-out');
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }

  // ─── Boot ───────────────────────────────────────────────────
  init();
})();
