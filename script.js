"use strict";

/* =========================================
   VORTEX 12
   CRYPTO INTELLIGENCE TERMINAL
   DEMO SIMULATION ENGINE
========================================= */

const TOKENS = {
  BTC: {
    name: "Bitcoin",
    icon: "₿",
    color: "#f7931a",
    price: 67450,
    change: 2.84,
    volume: 38.2,
    cap: 1335,
    seed: 42
  },

  ETH: {
    name: "Ethereum",
    icon: "Ξ",
    color: "#627eea",
    price: 3521.80,
    change: 1.72,
    volume: 18.7,
    cap: 423,
    seed: 17
  },

  SOL: {
    name: "Solana",
    icon: "◎",
    color: "#9945ff",
    price: 183.44,
    change: -0.77,
    volume: 4.8,
    cap: 84.7,
    seed: 73
  },

  BNB: {
    name: "BNB",
    icon: "⬡",
    color: "#f0b90b",
    price: 612.50,
    change: 0.54,
    volume: 1.9,
    cap: 89.5,
    seed: 28
  },

  XRP: {
    name: "XRP",
    icon: "✕",
    color: "#8294a5",
    price: 0.624,
    change: -1.23,
    volume: 2.1,
    cap: 35.2,
    seed: 91
  },

  DOGE: {
    name: "Dogecoin",
    icon: "Ð",
    color: "#c2a633",
    price: 0.162,
    change: 4.31,
    volume: 1.4,
    cap: 23.4,
    seed: 56
  },

  ADA: {
    name: "Cardano",
    icon: "₳",
    color: "#3468d4",
    price: 0.482,
    change: -0.45,
    volume: 0.8,
    cap: 17.1,
    seed: 31
  },

  AVAX: {
    name: "Avalanche",
    icon: "▲",
    color: "#e84142",
    price: 36.82,
    change: 3.18,
    volume: 0.9,
    cap: 14.5,
    seed: 84
  },

  LINK: {
    name: "Chainlink",
    icon: "⬡",
    color: "#2a5ada",
    price: 18.75,
    change: 1.93,
    volume: 0.6,
    cap: 11.2,
    seed: 62
  },

  DOT: {
    name: "Polkadot",
    icon: "●",
    color: "#e6007a",
    price: 7.24,
    change: -2.16,
    volume: 0.3,
    cap: 9.8,
    seed: 49
  },

  TRX: {
    name: "TRON",
    icon: "△",
    color: "#ef0027",
    price: 0.128,
    change: 0.89,
    volume: 0.7,
    cap: 11.1,
    seed: 105
  },

  LTC: {
    name: "Litecoin",
    icon: "Ł",
    color: "#a6a9ad",
    price: 84.60,
    change: -0.31,
    volume: 0.4,
    cap: 6.3,
    seed: 116
  }
};


/* =========================================
   APPLICATION STATE
========================================= */

const TIMEFRAMES = ["1H", "4H", "1D", "1W", "1M"];

let activeToken = "BTC";
let activeTimeframe = "1D";
let activeFilter = "all";

let chartPoints = [];
let chartCoords = [];
let chartMin = 0;
let chartMax = 0;

let chartResizeObserver = null;

let favorites = new Set();

try {
  const saved = JSON.parse(
    localStorage.getItem("vortex12_favorites") || "[]"
  );

  if (Array.isArray(saved)) {
    favorites = new Set(
      saved.filter(symbol => Object.hasOwn(TOKENS, symbol))
    );
  }
} catch {
  favorites = new Set();
}


/* =========================================
   DOM REFERENCES
========================================= */

const $ = id => document.getElementById(id);

const elements = {
  chart: $("priceChart"),
  chartContainer: $("chartContainer"),
  tooltip: $("chartTooltip"),
  crosshairLine: $("crosshairLine"),
  crosshairDot: $("crosshairDot"),

  selectedIcon: $("selectedIcon"),
  selectedSymbol: $("selectedSymbol"),
  selectedName: $("selectedName"),
  selectedPrice: $("selectedPrice"),
  selectedChange: $("selectedChange"),

  statHigh: $("statHigh"),
  statLow: $("statLow"),
  statVolume: $("statVolume"),
  statCap: $("statCap"),

  totalCap: $("totalCap"),
  totalVolume: $("totalVolume"),
  bullishCount: $("bullishCount"),
  bearishCount: $("bearishCount"),

  marketTable: $("marketTableBody"),
  heatmap: $("heatmapGrid"),

  search: $("searchInput"),
  sort: $("sortSelect"),

  emptyState: $("emptyState"),
  visibleCount: $("visibleCount")
};


/* =========================================
   FORMATTERS
========================================= */

function formatPrice(value) {
  return "$" + value.toLocaleString("en-US", {
    minimumFractionDigits: value < 1 ? 4 : 2,
    maximumFractionDigits: value < 1 ? 4 : 2
  });
}

function formatCompact(value) {
  return "$" + value.toFixed(1) + "B";
}

function formatChange(value) {
  return (value >= 0 ? "+" : "") +
    value.toFixed(2) + "%";
}

function changeClass(value) {
  return value >= 0 ? "up" : "down";
}

function changeArrow(value) {
  return value >= 0 ? "▲" : "▼";
}


/* =========================================
   SEEDED RANDOM ENGINE
========================================= */

function seededRandom(seed) {
  let state = seed >>> 0;

  return function () {
    state = (state * 1664525 + 1013904223) >>> 0;

    return state / 4294967296;
  };
}


/* =========================================
   CHART DATA GENERATOR
========================================= */

function generateChartData(symbol, timeframe) {
  const token = TOKENS[symbol];

  const timeframeIndex = TIMEFRAMES.indexOf(timeframe);

  const random = seededRandom(
    token.seed + timeframeIndex * 1000
  );

  const points = [];

  const volatility = {
    "1H": 0.002,
    "4H": 0.004,
    "1D": 0.008,
    "1W": 0.015,
    "1M": 0.025
  }[timeframe];

  const drift = token.change / 100 / 80;

  let price = token.price * (
    1 - token.change / 100 - 0.035
  );

  for (let i = 0; i < 80; i++) {

    const movement =
      (random() - 0.5) * volatility;

    price += price * (drift + movement);

    points.push(price);
  }

  points.push(token.price);

  return points;
}


/* =========================================
   CHART COORDINATES
========================================= */

function calculateCoordinates(points, width, height) {

  const min = Math.min(...points);
  const max = Math.max(...points);

  const range = max - min || 1;

  chartMin = min;
  chartMax = max;

  return points.map((price, index) => {

    const x = (index / (points.length - 1)) * width;

    const y = 12 + (
      1 - (price - min) / range
    ) * (height - 24);

    return { x, y };
  });
}


/* =========================================
   DRAW SVG CHART
========================================= */

function drawChart() {

  const container = elements.chartContainer;

  const width = Math.max(container.clientWidth, 200);
  const height = container.clientHeight || 300;

  const svg = elements.chart;

  const token = TOKENS[activeToken];

  chartPoints = generateChartData(
    activeToken,
    activeTimeframe
  );

  chartCoords = calculateCoordinates(
    chartPoints,
    width,
    height
  );

  const isUp = token.change >= 0;

  const color = isUp ? "#caff00" : "#ff557c";

  const gradientId = "chartGradient";

  const path = chartCoords.map((point, index) => {

    return `${index === 0 ? "M" : "L"} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`;

  }).join(" ");

  const last = chartCoords[chartCoords.length - 1];

  const grid = [0.25, 0.5, 0.75].map(position => {

    const y = height * position;

    return `
      <line
        x1="0"
        y1="${y}"
        x2="${width}"
        y2="${y}"
        stroke="rgba(255,255,255,.07)"
        stroke-width="1"
        stroke-dasharray="4 5"
      />
    `;

  }).join("");


  svg.setAttribute(
    "viewBox",
    `0 0 ${width} ${height}`
  );

  svg.innerHTML = `

    <defs>

      <linearGradient
        id="${gradientId}"
        x1="0"
        y1="0"
        x2="0"
        y2="1"
      >

        <stop
          offset="0%"
          stop-color="${color}"
          stop-opacity=".25"
        />

        <stop
          offset="100%"
          stop-color="${color}"
          stop-opacity="0"
        />

      </linearGradient>

      <filter id="chartGlow">

        <feGaussianBlur
          stdDeviation="2"
          result="blur"
        />

        <feMerge>
          <feMergeNode in="blur"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>

      </filter>

    </defs>

    ${grid}

    <path
      d="${path} L${last.x},${height} L0,${height} Z"
      fill="url(#${gradientId})"
    />

    <path
      d="${path}"
      fill="none"
      stroke="${color}"
      stroke-width="2.2"
      stroke-linejoin="round"
      stroke-linecap="round"
      filter="url(#chartGlow)"
    />

    <circle
      cx="${last.x}"
      cy="${last.y}"
      r="4"
      fill="${color}"
    />

    <circle
      cx="${last.x}"
      cy="${last.y}"
      r="9"
      fill="none"
      stroke="${color}"
      opacity=".35"
    >

      <animate
        attributeName="r"
        values="6;13;6"
        dur="2s"
        repeatCount="indefinite"
      />

      <animate
        attributeName="opacity"
        values=".4;0;.4"
        dur="2s"
        repeatCount="indefinite"
      />

    </circle>

  `;

  updateYAxis();
}


/* =========================================
   Y AXIS
========================================= */

function updateYAxis() {

  const range = chartMax - chartMin;

  const formatAxis = value => {

    if (value >= 1000) {
      return "$" + value.toLocaleString("en-US", {
        maximumFractionDigits: 0
      });
    }

    return "$" + value.toFixed(value < 1 ? 4 : 2);

  };

  $("yMax").textContent = formatAxis(chartMax);

  $("yMid").textContent = formatAxis(
    chartMin + range / 2
  );

  $("yMin").textContent = formatAxis(chartMin);
}


/* =========================================
   CHART INTERACTION
========================================= */

function hideTooltip() {

  elements.tooltip.style.opacity = "0";
  elements.crosshairLine.style.opacity = "0";
  elements.crosshairDot.style.opacity = "0";

}

function showTooltip(clientX) {

  if (!chartCoords.length) return;

  const rect = elements.chartContainer.getBoundingClientRect();

  const x = Math.max(
    0,
    Math.min(clientX - rect.left, rect.width)
  );

  const index = Math.min(
    chartCoords.length - 1,
    Math.round(
      (x / rect.width) * (chartCoords.length - 1)
    )
  );

  const point = chartCoords[index];
  const price = chartPoints[index];

  const periods = {
    "1H": 60,
    "4H": 240,
    "1D": 1440,
    "1W": 10080,
    "1M": 43200
  };

  const totalMinutes = periods[activeTimeframe];

  const minutesAgo = Math.round(
    (chartCoords.length - 1 - index) *
    totalMinutes / (chartCoords.length - 1)
  );

  let timeText;

  if (minutesAgo === 0) {
    timeText = "Current simulated price";
  } else if (minutesAgo < 60) {
    timeText = `${minutesAgo} minutes ago`;
  } else if (minutesAgo < 1440) {
    timeText = `${Math.round(minutesAgo / 60)} hours ago`;
  } else {
    timeText = `${Math.round(minutesAgo / 1440)} days ago`;
  }

  elements.crosshairLine.style.left = `${x}px`;
  elements.crosshairLine.style.opacity = "1";

  elements.crosshairDot.style.left = `${point.x}px`;
  elements.crosshairDot.style.top = `${point.y}px`;
  elements.crosshairDot.style.opacity = "1";

  $("tooltipPrice").textContent = formatPrice(price);

  $("tooltipTime").textContent = timeText;

  const tooltipWidth = 155;

  const tooltipX = Math.max(
    5,
    Math.min(x + 15, rect.width - tooltipWidth)
  );

  const tooltipY = Math.max(
    5,
    Math.min(point.y - 55, rect.height - 65)
  );

  elements.tooltip.style.left = `${tooltipX}px`;
  elements.tooltip.style.top = `${tooltipY}px`;
  elements.tooltip.style.opacity = "1";

}

elements.chartContainer.addEventListener(
  "pointermove",
  event => {
    showTooltip(event.clientX);
  }
);

elements.chartContainer.addEventListener(
  "pointerleave",
  hideTooltip
);


/* =========================================
   UPDATE SELECTED ASSET
========================================= */

function updateSelectedAsset() {

  const token = TOKENS[activeToken];

  const positive = token.change >= 0;

  elements.selectedIcon.textContent = token.icon;

  elements.selectedIcon.style.background = token.color;

  elements.selectedSymbol.textContent = activeToken;

  elements.selectedName.textContent = token.name;

  elements.selectedPrice.textContent = formatPrice(token.price);

  elements.selectedChange.className =
    "selected-change " + changeClass(token.change);

  elements.selectedChange.textContent =
    `${changeArrow(token.change)} ${formatChange(token.change)}`;

  const high = Math.max(...chartPoints);

  const low = Math.min(...chartPoints);

  elements.statHigh.textContent = formatPrice(high);

  elements.statLow.textContent = formatPrice(low);

  elements.statVolume.textContent =
    formatCompact(token.volume);

  elements.statCap.textContent =
    formatCompact(token.cap);

  const periodLabels = {
    "1H": "LAST 60 MINUTES",
    "4H": "LAST 4 HOURS",
    "1D": "LAST 24 HOURS",
    "1W": "LAST 7 DAYS",
    "1M": "LAST 30 DAYS"
  };

  $("chartPeriod").textContent =
    periodLabels[activeTimeframe];

}


/* =========================================
   OVERVIEW STATISTICS
========================================= */

function updateOverview() {

  const tokens = Object.values(TOKENS);

  const totalCap = tokens.reduce(
    (sum, token) => sum + token.cap,
    0
  );

  const totalVolume = tokens.reduce(
    (sum, token) => sum + token.volume,
    0
  );

  const bullish = tokens.filter(
    token => token.change >= 0
  ).length;

  const bearish = tokens.length - bullish;

  elements.totalCap.textContent =
    "$" + totalCap.toFixed(2) + "B";

  elements.totalVolume.textContent =
    "$" + totalVolume.toFixed(1) + "B";

  elements.bullishCount.textContent =
    `${bullish} / 12`;

  elements.bearishCount.textContent =
    `${bearish} / 12`;

}


/* =========================================
   WATCHLIST TABLE
========================================= */

function getFilteredTokens() {

  const searchTerm = elements.search.value
    .trim()
    .toLowerCase();

  let tokens = Object.entries(TOKENS).map(
    ([symbol, data]) => ({
      symbol,
      ...data
    })
  );

  // SEARCH

  tokens = tokens.filter(token => {

    return (
      token.symbol.toLowerCase().includes(searchTerm) ||
      token.name.toLowerCase().includes(searchTerm)
    );

  });

  // FILTER

  if (activeFilter === "up") {

    tokens = tokens.filter(
      token => token.change >= 0
    );

  }

  if (activeFilter === "down") {

    tokens = tokens.filter(
      token => token.change < 0
    );

  }

  if (activeFilter === "favorites") {

    tokens = tokens.filter(
      token => favorites.has(token.symbol)
    );

  }

  // SORT

  switch (elements.sort.value) {

    case "price":

      tokens.sort(
        (a, b) => b.price - a.price
      );

      break;

    case "change":

      tokens.sort(
        (a, b) => b.change - a.change
      );

      break;

    case "volume":

      tokens.sort(
        (a, b) => b.volume - a.volume
      );

      break;

    case "name":

      tokens.sort(
        (a, b) => a.name.localeCompare(b.name)
      );

      break;

    default:

      tokens.sort(
        (a, b) =>
          Object.keys(TOKENS).indexOf(a.symbol) -
          Object.keys(TOKENS).indexOf(b.symbol)
      );

  }

  return tokens;
}


function renderWatchlist() {

  const tokens = getFilteredTokens();

  elements.marketTable.innerHTML = "";

  elements.emptyState.style.display =
    tokens.length ? "none" : "block";

  elements.visibleCount.textContent = tokens.length;

  tokens.forEach(token => {

    const row = document.createElement("tr");

    if (token.symbol === activeToken) {
      row.classList.add("selected-row");
    }

    const favorite = favorites.has(token.symbol);

    row.innerHTML = `

      <td>

        <div class="asset-cell">

          <div
            class="asset-logo"
            style="background:${token.color}"
          >
            ${token.icon}
          </div>

          <div class="asset-title">

            <strong>${token.symbol}</strong>

            <small>${token.name}</small>

          </div>

        </div>

      </td>

      <td>${formatPrice(token.price)}</td>

      <td class="${changeClass(token.change)}">
        ${changeArrow(token.change)}
        ${formatChange(token.change)}
      </td>

      <td>${formatCompact(token.volume)}</td>

      <td>${formatCompact(token.cap)}</td>

      <td>

        <button
          class="favorite-btn ${favorite ? "active" : ""}"
          data-favorite="${token.symbol}"
          aria-label="${favorite ? "Remove from favorites" : "Add to favorites"}"
          aria-pressed="${favorite}"
          title="${favorite ? "Remove favorite" : "Add favorite"}"
        >
          ${favorite ? "★" : "☆"}
        </button>

      </td>

    `;

    elements.marketTable.appendChild(row);

  });

}


/* =========================================
   WATCHLIST INTERACTIONS
========================================= */

// Select asset by clicking a table row.

elements.marketTable.addEventListener(
  "click",
  event => {

    const favoriteButton = event.target.closest(
      "[data-favorite]"
    );

    if (favoriteButton) {

      event.stopPropagation();

      toggleFavorite(
        favoriteButton.dataset.favorite
      );

      return;
    }

    const row = event.target.closest("tr");

    if (!row) return;

    const rows = [...elements.marketTable.children];

    const index = rows.indexOf(row);

    const token = getFilteredTokens()[index];

    if (token) {
      selectToken(token.symbol);
    }

  }
);


// Search.

elements.search.addEventListener(
  "input",
  renderWatchlist
);


// Sorting.

elements.sort.addEventListener(
  "change",
  renderWatchlist
);


// Filters.

document.querySelectorAll(".filter-btn").forEach(button => {

  button.addEventListener("click", () => {

    activeFilter = button.dataset.filter;

    document.querySelectorAll(".filter-btn").forEach(btn => {
      btn.classList.remove("active");
    });

    button.classList.add("active");

    renderWatchlist();

  });

});


/* =========================================
   FAVORITES
========================================= */

function saveFavorites() {

  try {

    localStorage.setItem(
      "vortex12_favorites",
      JSON.stringify([...favorites])
    );

  } catch (error) {

    console.warn(
      "Unable to save favorites:",
      error
    );

  }

}


function toggleFavorite(symbol) {

  if (favorites.has(symbol)) {

    favorites.delete(symbol);

  } else {

    favorites.add(symbol);

  }

  saveFavorites();

  renderWatchlist();

}


 /* =========================================
    MARKET HEATMAP
 ========================================= */

function renderHeatmap() {

  elements.heatmap.innerHTML = "";

  Object.entries(TOKENS).forEach(([symbol, token]) => {

    const positive = token.change >= 0;

    const item = document.createElement("button");

    item.className =
      `heatmap-item ${positive ? "positive" : "negative"}`;

    item.setAttribute(
      "aria-label",
      `Select ${token.name}, ${formatChange(token.change)}`
    );

    item.innerHTML = `

      <span class="heatmap-symbol">${symbol}</span>

      <span class="heatmap-name">${token.name}</span>

      <span class="heatmap-change">
        ${changeArrow(token.change)}
        ${formatChange(token.change)}
      </span>

    `;

    item.addEventListener("click", () => {
      selectToken(symbol);
    });

    elements.heatmap.appendChild(item);

  });

}


/* =========================================
   SELECT TOKEN
========================================= */

function selectToken(symbol) {

  if (!Object.hasOwn(TOKENS, symbol)) return;

  activeToken = symbol;

  hideTooltip();

  updateAll();

}


/* =========================================
   TIMEFRAME INTERACTIONS
========================================= */

document.querySelectorAll(".tf-btn").forEach(button => {

  button.addEventListener("click", () => {

    activeTimeframe = button.dataset.tf;

    document.querySelectorAll(".tf-btn").forEach(btn => {
      btn.classList.remove("active");
    });

    button.classList.add("active");

    hideTooltip();

    updateAll();

  });

});


/* =========================================
   UPDATE APPLICATION
========================================= */

function updateAll() {

  drawChart();

  updateSelectedAsset();

  updateOverview();

  renderWatchlist();

  renderHeatmap();

}


/* =========================================
   SIMULATION ENGINE
========================================= */

function simulateMarket() {

  Object.values(TOKENS).forEach(token => {

    // Small random price movement.

    const movement =
      (Math.random() - 0.5) * 0.0012;

    token.price = Math.max(
      0.000001,
      token.price * (1 + movement)
    );

    // Small simulated percentage movement.

    token.change +=
      (Math.random() - 0.5) * 0.12;

    token.change = Math.max(
      -25,
      Math.min(25, token.change)
    );

    // Small volume fluctuation.

    token.volume *=
      1 + (Math.random() - 0.5) * 0.002;

  });

  // Refresh the visible dashboard.

  updateAll();

}


/* =========================================
   RESPONSIVE CHART
========================================= */

if ("ResizeObserver" in window) {

  chartResizeObserver = new ResizeObserver(() => {

    drawChart();

    hideTooltip();

  });

  chartResizeObserver.observe(
    elements.chartContainer
  );

} else {

  window.addEventListener("resize", () => {

    drawChart();

    hideTooltip();

  });

}


/* =========================================
   INITIALIZE
========================================= */

function initializeVortex() {

  updateAll();

  console.log(
    "%c VORTEX 12 ",
    "background:#caff00;color:#08090d;font-size:18px;font-weight:bold;padding:8px;"
  );

  console.log(
    "%c Crypto Intelligence Terminal | DEMO MODE ",
    "color:#9066ff;font-size:11px;"
  );

}


// Launch.

initializeVortex();


// Simulated price refresh every 3 seconds.

setInterval(simulateMarket, 3000);
