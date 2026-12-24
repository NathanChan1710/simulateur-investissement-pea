/**
 * PEA STUDIO — SIMULATEUR DCA & COMPARATEUR D'ÉPARGNE
 * =====================================================
 * Moteur client complet :
 * - Gestion multi-actifs (max 5)
 * - Recherche ISIN / Ticker en temps réel (Yahoo Finance)
 * - Projections d'intérêts composés basées sur l'historique réel
 * - Moteur fiscal PEA (Avant vs Après 5 ans)
 * - Comparateur 5 enveloppes : Livret A, AV, CTO, LEP, PER
 * - Courbe comparateur intégrée dans le graphique principal
 * - Section surperformance 100% dynamique
 * - Mode Jour / Mode Nuit
 */

// ============================================================================
// 1. CATALOGUE DES ACTIFS DISPONIBLES (ÉLIGIBLES PEA)
// ============================================================================
const ASSET_CATALOG = [
  {
    ticker: 'CW8.PA',
    name: 'Amundi MSCI World UCITS ETF',
    cagr: 8.8,
    fees: 0.38,
    category: 'etf-monde',
    desc: 'Indice mondial 23 pays développés (~1 500 grandes entreprises).'
  },
  {
    ticker: 'WPEA.PA',
    name: 'iShares MSCI World Swap PEA',
    cagr: 8.8,
    fees: 0.25,
    category: 'etf-monde',
    desc: 'ETF MSCI World à frais réduits (0.25%/an).'
  },
  {
    ticker: 'ESE.PA',
    name: 'BNP Paribas Easy S&P 500',
    cagr: 10.5,
    fees: 0.15,
    category: 'etf-monde',
    desc: 'Les 500 plus grandes entreprises américaines.'
  },
  {
    ticker: 'UST.PA',
    name: 'Amundi PEA Nasdaq 100',
    cagr: 14.2,
    fees: 0.23,
    category: 'etf-monde',
    desc: 'Top 100 des géants de la tech américaine.'
  },
  {
    ticker: 'PAEEM.PA',
    name: 'Amundi PEA MSCI Emerging Markets',
    cagr: 7.2,
    fees: 0.20,
    category: 'etf-geo',
    desc: 'Marchés émergents (Chine, Inde, Taïwan, Brésil, etc.).'
  },
  {
    ticker: 'MEU.PA',
    name: 'Amundi Stoxx Europe 600',
    cagr: 7.5,
    fees: 0.07,
    category: 'etf-geo',
    desc: '600 principales capitalisations européennes.'
  },
  {
    ticker: 'AI.PA',
    name: 'Air Liquide',
    cagr: 10.8,
    fees: 0,
    category: 'actions',
    desc: 'Leader mondial des gaz industriels (croissance et dividendes réguliers).'
  },
  {
    ticker: 'MC.PA',
    name: 'LVMH Moët Hennessy',
    cagr: 13.2,
    fees: 0,
    category: 'actions',
    desc: 'Numéro 1 mondial du luxe.'
  },
  {
    ticker: 'TTE.PA',
    name: 'TotalEnergies',
    cagr: 8.5,
    fees: 0,
    category: 'actions',
    desc: 'Major énergétique européenne avec dividende élevé.'
  },
  {
    ticker: 'SU.PA',
    name: 'Schneider Electric',
    cagr: 11.8,
    fees: 0,
    category: 'actions',
    desc: 'Spécialiste mondial de la gestion de l\'énergie et automatisation.'
  },
  {
    ticker: 'RMS.PA',
    name: 'Hermès International',
    cagr: 18.2,
    fees: 0,
    category: 'actions',
    desc: 'Maison de haute couture et maroquinerie de luxe d\'exception.'
  },
  {
    ticker: 'SAN.PA',
    name: 'Sanofi',
    cagr: 6.8,
    fees: 0,
    category: 'actions',
    desc: 'Géant pharmaceutique et santé européen.'
  }
];

// ============================================================================
// 2. ÉTAT GLOBAL DE L'APPLICATION
// ============================================================================
const AppState = {
  selectedAssets: [
    { ticker: 'CW8.PA', name: 'Amundi MSCI World (CW8)', monthlyAmount: 450, cagr: 8.8, fees: 0.38 },
    { ticker: 'PAEEM.PA', name: 'Amundi PEA Emerging Markets (PAEEM)', monthlyAmount: 150, cagr: 7.2, fees: 0.20 }
  ],
  durationYears: 10,
  userAge: 21,
  selectedComparisonPlan: 'livret_a',
  theme: localStorage.getItem('pea_theme') || 'dark',
  catalogFilter: 'all',
  chartInstance: null,
  lifeChartInstance: null,
  pendingISINAsset: null,
  // Règle des 4% — taux de retrait annuel (%)
  withdrawalRate: 4.0
};

// Formateurs monétaires
const currencyFormatter = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const compactCurrencyFormatter = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0
});

// ============================================================================
// 3. INITIALISATION
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
  applyTheme(AppState.theme);
  initEventListeners();
  updateAgePreview();
  renderSelectedAssets();
  renderCatalogModalItems();
  recalculateAll();
});

// ============================================================================
// 4. ÉCOUTEURS D'ÉVÉNEMENTS
// ============================================================================
function initEventListeners() {
  // Sélecteur de plan comparateur
  const planSelect = document.getElementById('comparator-plan-select');
  if (planSelect) {
    planSelect.addEventListener('change', (e) => {
      AppState.selectedComparisonPlan = e.target.value;
      recalculateAll();
    });
  }

  // Switch Thème Jour / Nuit
  const themeToggleBtn = document.getElementById('theme-toggle-btn');
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', toggleTheme);
  }

  // Slider de durée
  const durationSlider = document.getElementById('duration-slider');
  if (durationSlider) {
    durationSlider.addEventListener('input', (e) => {
      AppState.durationYears = parseInt(e.target.value, 10);
      updateDurationUI();
      recalculateAll();
    });
  }

  // Raccourcis de durée
  const quickChips = document.querySelectorAll('.chip-btn');
  quickChips.forEach(chip => {
    chip.addEventListener('click', (e) => {
      quickChips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      const years = parseInt(chip.getAttribute('data-years'), 10);
      AppState.durationYears = years;
      if (durationSlider) durationSlider.value = years;
      updateDurationUI();
      recalculateAll();
    });
  });

  // Modal Catalogue
  const openCatalogBtn = document.getElementById('open-catalog-btn');
  const closeModalBtn = document.getElementById('close-modal-btn');
  const catalogModal = document.getElementById('catalog-modal');

  if (openCatalogBtn && catalogModal) {
    openCatalogBtn.addEventListener('click', () => {
      catalogModal.classList.remove('hidden');
    });
  }

  if (closeModalBtn && catalogModal) {
    closeModalBtn.addEventListener('click', () => {
      catalogModal.classList.add('hidden');
    });
  }

  if (catalogModal) {
    catalogModal.addEventListener('click', (e) => {
      if (e.target === catalogModal) {
        catalogModal.classList.add('hidden');
      }
    });
  }

  // Modal Guide PEA
  const openGuideBtn = document.getElementById('open-guide-btn');
  const closeGuideBtn = document.getElementById('close-guide-btn');
  const guideModal = document.getElementById('guide-modal');

  if (openGuideBtn && guideModal) {
    openGuideBtn.addEventListener('click', () => {
      guideModal.classList.remove('hidden');
    });
  }

  if (closeGuideBtn && guideModal) {
    closeGuideBtn.addEventListener('click', () => {
      guideModal.classList.add('hidden');
    });
  }

  if (guideModal) {
    guideModal.addEventListener('click', (e) => {
      if (e.target === guideModal) {
        guideModal.classList.add('hidden');
      }
    });
  }

  // Filtres Catalogue
  const filterChips = document.querySelectorAll('.filter-chip');
  filterChips.forEach(chip => {
    chip.addEventListener('click', (e) => {
      filterChips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      AppState.catalogFilter = chip.getAttribute('data-cat');
      renderCatalogModalItems();
    });
  });

  // Ajout actif personnalisé (formulaire manuel)
  const addCustomBtn = document.getElementById('add-custom-asset-btn');
  if (addCustomBtn) {
    addCustomBtn.addEventListener('click', handleAddCustomAsset);
  }

  // Recherche ISIN / Ticker
  const isinSearchBtn = document.getElementById('isin-search-btn');
  const isinInput = document.getElementById('isin-search-input');
  if (isinSearchBtn) {
    isinSearchBtn.addEventListener('click', handleISINSearch);
  }
  if (isinInput) {
    isinInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleISINSearch();
    });
  }

  // Ajout depuis la fiche résultat ISIN
  document.addEventListener('click', (e) => {
    if (e.target && e.target.id === 'isin-add-to-pea-btn') {
      handleAddISINAsset();
    }
  });

  // ---- Règle des 4% : slider taux de retrait ----
  const regle4Slider = document.getElementById('regle4-rate-slider');
  if (regle4Slider) {
    regle4Slider.addEventListener('input', (e) => {
      AppState.withdrawalRate = parseFloat(e.target.value);
      recalculateAll();
    });
  }

  // Chips taux de retrait
  document.addEventListener('click', (e) => {
    if (e.target && e.target.classList.contains('regle4-chip')) {
      const rate = parseFloat(e.target.getAttribute('data-rate'));
      if (!isNaN(rate)) {
        AppState.withdrawalRate = rate;
        if (regle4Slider) regle4Slider.value = rate;
        document.querySelectorAll('.regle4-chip').forEach(c => c.classList.remove('active'));
        e.target.classList.add('active');
        updateRegle4UI();
      }
    }
  });

  // Champ Âge utilisateur
  const ageInput = document.getElementById('user-age-input');
  if (ageInput) {
    ageInput.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      if (!isNaN(val) && val >= 1 && val < 100) {
        AppState.userAge = val;
        updateAgePreview();
        recalculateAll();
      }
    });
  }

  // Synchronisation dynamique de l'onglet actif au scroll
  const sections = document.querySelectorAll('.section-container');
  const navLinks = document.querySelectorAll('.nav-link');

  window.addEventListener('scroll', () => {
    let currentId = '';
    const scrollPos = window.scrollY + 140;

    sections.forEach(section => {
      const top = section.offsetTop;
      const height = section.offsetHeight;
      if (scrollPos >= top && scrollPos < top + height) {
        currentId = section.getAttribute('id');
      }
    });

    if (currentId) {
      navLinks.forEach(link => {
        link.classList.remove('active');
        if (link.getAttribute('href') === `#${currentId}`) {
          link.classList.add('active');
        }
      });
    }
  }, { passive: true });
}

function updateAgePreview() {
  const previewEl = document.getElementById('age-projection-preview');
  if (previewEl) {
    const age = AppState.userAge || 21;
    const remainingYears = Math.max(1, 100 - age);
    previewEl.textContent = `PROJECTION JUSQU'À 100 ANS (+${remainingYears} ANS)`;
  }
}

// ============================================================================
// 5. THÈME SOMBRE / CLAIR
// ============================================================================
function toggleTheme() {
  AppState.theme = AppState.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('pea_theme', AppState.theme);
  applyTheme(AppState.theme);
  if (AppState.chartInstance) {
    recalculateAll();
  }
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const themeLabel = document.getElementById('theme-label');
  if (themeLabel) {
    themeLabel.textContent = theme === 'dark' ? 'MODE JOUR' : 'MODE NUIT';
  }
}

// ============================================================================
// 6. GESTION DES ACTIFS SÉLECTIONNÉS (MAX 5)
// ============================================================================
function renderSelectedAssets() {
  const container = document.getElementById('selected-assets-list');
  const countBadge = document.getElementById('asset-count-badge');
  const openCatalogBtn = document.getElementById('open-catalog-btn');

  if (!container) return;
  container.innerHTML = '';

  const totalAssets = AppState.selectedAssets.length;
  if (countBadge) countBadge.textContent = `${totalAssets} / 5 ACTIFS SÉLECTIONNÉS`;

  if (openCatalogBtn) {
    if (totalAssets >= 5) {
      openCatalogBtn.disabled = true;
      openCatalogBtn.style.opacity = '0.5';
      openCatalogBtn.title = 'Maximum de 5 actifs atteint';
    } else {
      openCatalogBtn.disabled = false;
      openCatalogBtn.style.opacity = '1';
      openCatalogBtn.title = 'Ajouter un actif (max 5)';
    }
  }

  const totalMonthly = AppState.selectedAssets.reduce((sum, a) => sum + (parseFloat(a.monthlyAmount) || 0), 0);

  AppState.selectedAssets.forEach((asset, index) => {
    const card = document.createElement('div');
    card.className = 'asset-config-card widget';

    const sharePct = totalMonthly > 0 ? ((asset.monthlyAmount / totalMonthly) * 100).toFixed(1) : '0.0';
    const feesStr = asset.fees != null && asset.fees > 0 ? `${asset.fees}%/an` : (asset.fees === 0 ? '0%/an' : 'N/D');

    card.innerHTML = `
      <div class="asset-config-header">
        <div>
          <span class="asset-ticker-badge font-display">${asset.ticker}</span>
          <span class="asset-name-sub font-sans">${asset.name}</span>
        </div>
        ${totalAssets > 1 ? `<button class="asset-remove-btn font-mono" data-index="${index}" title="Supprimer cet actif">✕</button>` : ''}
      </div>

      <div class="asset-input-group">
        <label class="input-label font-mono">VERSEMENT MENSUEL :</label>
        <div class="amount-input-wrapper">
          <input type="number" class="amount-input asset-amount-field font-display" data-index="${index}" value="${asset.monthlyAmount}" min="0" step="10" />
          <span class="amount-unit font-mono">€/mois</span>
        </div>
      </div>

      <div class="asset-card-footer font-mono">
        <span class="cagr-badge font-display">+${asset.cagr}%/an</span>
        <span class="fees-badge font-mono">Frais : ${feesStr}</span>
        <span class="alloc-share-pill">${sharePct}% du total</span>
      </div>
    `;

    container.appendChild(card);
  });

  // Événements modification des montants
  const amountInputs = container.querySelectorAll('.asset-amount-field');
  amountInputs.forEach(input => {
    input.addEventListener('input', (e) => {
      const idx = parseInt(e.target.getAttribute('data-index'), 10);
      const val = Math.max(0, parseFloat(e.target.value) || 0);
      AppState.selectedAssets[idx].monthlyAmount = val;
      recalculateAll();
      updateAllocationPills();
    });
  });

  // Événements suppression
  const removeButtons = container.querySelectorAll('.asset-remove-btn');
  removeButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      const idx = parseInt(e.target.getAttribute('data-index'), 10);
      AppState.selectedAssets.splice(idx, 1);
      renderSelectedAssets();
      recalculateAll();
    });
  });
}

function updateAllocationPills() {
  const totalMonthly = AppState.selectedAssets.reduce((sum, a) => sum + (parseFloat(a.monthlyAmount) || 0), 0);
  const pills = document.querySelectorAll('.alloc-share-pill');
  pills.forEach((pill, idx) => {
    if (AppState.selectedAssets[idx]) {
      const sharePct = totalMonthly > 0 ? ((AppState.selectedAssets[idx].monthlyAmount / totalMonthly) * 100).toFixed(1) : '0.0';
      pill.textContent = `${sharePct}% du total`;
    }
  });
}

// ============================================================================
// 7. CATALOGUE & AJOUT D'ACTIF
// ============================================================================
function renderCatalogModalItems() {
  const listEl = document.getElementById('catalog-items-list');
  if (!listEl) return;
  listEl.innerHTML = '';

  const filtered = ASSET_CATALOG.filter(item => {
    if (AppState.catalogFilter === 'all') return true;
    return item.category === AppState.catalogFilter;
  });

  filtered.forEach(item => {
    const isAlreadySelected = AppState.selectedAssets.some(a => a.ticker === item.ticker);

    const row = document.createElement('div');
    row.className = 'catalog-item-row';

    const feesStr = item.fees > 0 ? `${item.fees}%/an` : (item.fees === 0 && item.category !== 'actions' ? '0%/an' : '—');

    row.innerHTML = `
      <div class="catalog-item-left">
        <strong class="cat-item-ticker font-display">${item.ticker}</strong>
        <span class="cat-item-name font-sans">${item.name}</span>
      </div>
      <div class="catalog-item-right font-mono">
        ${item.fees != null && item.category !== 'actions' ? `<span class="cat-item-fees font-mono">Frais : ${feesStr}</span>` : ''}
        <span class="cat-item-cagr font-display">+${item.cagr}%/an</span>
        <button class="btn-add-asset ${isAlreadySelected ? 'disabled' : ''}" data-ticker="${item.ticker}" ${isAlreadySelected || AppState.selectedAssets.length >= 5 ? 'disabled' : ''}>
          ${isAlreadySelected ? 'DÉJÀ SÉLECTIONNÉ' : '+ SÉLECTIONNER'}
        </button>
      </div>
    `;

    listEl.appendChild(row);
  });

  const addBtns = listEl.querySelectorAll('.btn-add-asset:not([disabled])');
  addBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      const ticker = e.target.getAttribute('data-ticker');
      const item = ASSET_CATALOG.find(a => a.ticker === ticker);
      if (item && AppState.selectedAssets.length < 5) {
        AppState.selectedAssets.push({
          ticker: item.ticker,
          name: item.name,
          monthlyAmount: 100,
          cagr: item.cagr,
          fees: item.fees
        });
        document.getElementById('catalog-modal').classList.add('hidden');
        renderSelectedAssets();
        recalculateAll();
      }
    });
  });
}

function handleAddCustomAsset() {
  const tickerInput = document.getElementById('custom-ticker');
  const nameInput = document.getElementById('custom-name');
  const cagrInput = document.getElementById('custom-cagr');

  const ticker = (tickerInput?.value || '').trim().toUpperCase();
  const name = (nameInput?.value || '').trim() || ticker;
  const cagr = parseFloat(cagrInput?.value) || 8.0;

  if (!ticker) {
    alert('Veuillez renseigner le symbole ou le nom de l\'actif.');
    return;
  }

  if (AppState.selectedAssets.length >= 5) {
    alert('Vous avez déjà atteint la limite de 5 actifs.');
    return;
  }

  AppState.selectedAssets.push({
    ticker: ticker,
    name: name,
    monthlyAmount: 100,
    cagr: cagr,
    fees: null
  });

  tickerInput.value = '';
  nameInput.value = '';
  cagrInput.value = '';

  document.getElementById('catalog-modal').classList.add('hidden');
  renderSelectedAssets();
  recalculateAll();
}

// ============================================================================
// 8. RECHERCHE ISIN / TICKER (API YAHOO FINANCE)
// ============================================================================

/**
 * Effectue un fetch avec fallback proxy en cas de CORS.
 */
async function fetchWithCORSFallback(url) {
  try {
    const resp = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    return resp;
  } catch (e) {
    // Fallback via proxy CORS public
    const proxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`;
    const resp2 = await fetch(proxyUrl);
    if (!resp2.ok) throw new Error('Proxy HTTP ' + resp2.status);
    return resp2;
  }
}

/**
 * Recherche un actif par ISIN ou ticker via Yahoo Finance.
 * Retourne un objet { ticker, name, cagr, fees, perf1y, perf3y, perf5y }
 */
async function lookupAssetByQuery(query) {
  const q = query.trim();

  // Étape 1 : Trouver le symbole Yahoo
  const searchUrl = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=5&newsCount=0&enableFuzzyQuery=false`;
  let searchData;
  try {
    const resp = await fetchWithCORSFallback(searchUrl);
    searchData = await resp.json();
  } catch (e) {
    throw new Error('Impossible de contacter le service de données. Vérifiez votre connexion.');
  }

  const quotes = searchData?.quotes || [];
  // Priorité : ETF/EQUITY, puis tout autre résultat
  const best = quotes.find(q => ['ETF', 'EQUITY', 'MUTUALFUND'].includes(q.quoteType)) || quotes[0];

  if (!best || !best.symbol) {
    throw new Error(`Aucun résultat pour "${q}". Vérifiez l'ISIN ou le ticker.`);
  }

  const symbol = best.symbol;
  const name = best.longname || best.shortname || symbol;

  // Étape 2 : Données historiques 5 ans (mensuel) pour calculer le CAGR et les perfs
  const chartUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1mo&range=5y`;
  let chartData;
  try {
    const resp = await fetchWithCORSFallback(chartUrl);
    chartData = await resp.json();
  } catch (e) {
    throw new Error(`Données historiques introuvables pour ${symbol}.`);
  }

  const result = chartData?.chart?.result?.[0];
  const adjClose = result?.indicators?.adjclose?.[0]?.adjclose || result?.indicators?.quote?.[0]?.close || [];
  const timestamps = result?.timestamp || [];

  // Performance sur différentes périodes
  const perf1y = calcPerfPct(adjClose, 12);
  const perf3y = calcPerfPct(adjClose, 36);
  const perf5y = calcPerfPct(adjClose, 60);

  // CAGR sur 5 ans (ou la période disponible)
  let cagr = 0;
  const validPrices = adjClose.filter(p => p != null && p > 0);
  if (validPrices.length >= 12) {
    const startPrice = validPrices[0];
    const endPrice = validPrices[validPrices.length - 1];
    const yearsAvailable = validPrices.length / 12;
    cagr = (Math.pow(endPrice / startPrice, 1 / yearsAvailable) - 1) * 100;
  }

  // Étape 3 : Frais de gestion (via quoteSummary)
  let fees = null;
  try {
    const summaryUrl = `https://query1.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(symbol)}?modules=fundProfile,defaultKeyStatistics`;
    const resp = await fetchWithCORSFallback(summaryUrl);
    const summaryData = await resp.json();
    const fundProfile = summaryData?.quoteSummary?.result?.[0]?.fundProfile;
    const keyStats = summaryData?.quoteSummary?.result?.[0]?.defaultKeyStatistics;
    fees = fundProfile?.feesExpensesInvestment?.annualReportExpenseRatio?.raw
      || keyStats?.annualReportExpenseRatio?.raw
      || null;
    if (fees != null) fees = parseFloat((fees * 100).toFixed(3));
  } catch (e) {
    // Frais non disponibles, pas bloquant
    fees = null;
  }

  return {
    ticker: symbol,
    name: name,
    cagr: parseFloat(cagr.toFixed(2)),
    fees: fees,
    perf1y: perf1y,
    perf3y: perf3y,
    perf5y: perf5y
  };
}

/**
 * Calcule la performance en % sur les N derniers mois.
 */
function calcPerfPct(prices, months) {
  const valid = prices.filter(p => p != null && p > 0);
  if (valid.length < 2) return null;
  const startIdx = Math.max(0, valid.length - months - 1);
  const start = valid[startIdx];
  const end = valid[valid.length - 1];
  if (!start || start === 0) return null;
  return parseFloat(((end / start - 1) * 100).toFixed(1));
}

/**
 * Formate une valeur de performance en string affichable.
 */
function formatPerf(val) {
  if (val == null) return 'N/D';
  const sign = val >= 0 ? '+' : '';
  return `${sign}${val}%`;
}

/**
 * Gère le clic sur le bouton "Rechercher" dans le modal.
 */
async function handleISINSearch() {
  const input = document.getElementById('isin-search-input');
  const resultEl = document.getElementById('isin-search-result');
  const loadingEl = document.getElementById('isin-search-loading');
  const errorEl = document.getElementById('isin-search-error');

  if (!input || !input.value.trim()) return;

  // Reset
  resultEl?.classList.add('hidden');
  errorEl?.classList.add('hidden');
  loadingEl?.classList.remove('hidden');
  AppState.pendingISINAsset = null;

  try {
    const data = await lookupAssetByQuery(input.value.trim());
    AppState.pendingISINAsset = data;
    renderISINResult(data, resultEl);
  } catch (e) {
    if (errorEl) {
      errorEl.textContent = `⚠ ${e.message}`;
      errorEl.classList.remove('hidden');
    }
  } finally {
    loadingEl?.classList.add('hidden');
  }
}

/**
 * Affiche la fiche résultat dans le modal.
 */
function renderISINResult(data, container) {
  if (!container) return;

  const feesStr = data.fees != null ? `${data.fees}%/an` : 'N/D';
  const cagrColor = data.cagr >= 0 ? 'profit' : 'loss';
  const p1Color = data.perf1y == null ? '' : (data.perf1y >= 0 ? 'profit' : 'loss');
  const p3Color = data.perf3y == null ? '' : (data.perf3y >= 0 ? 'profit' : 'loss');
  const p5Color = data.perf5y == null ? '' : (data.perf5y >= 0 ? 'profit' : 'loss');

  container.innerHTML = `
    <div class="isin-result-card">
      <div class="isin-result-header">
        <div>
          <span class="isin-result-ticker font-display">${data.ticker}</span>
          <span class="isin-result-name font-sans">${data.name}</span>
        </div>
        <button id="isin-add-to-pea-btn" class="btn-primary font-mono"
          ${AppState.selectedAssets.length >= 5 ? 'disabled' : ''}>
          + AJOUTER AU PEA
        </button>
      </div>
      <div class="isin-result-stats font-mono">
        <div class="isin-stat">
          <span class="isin-stat-label">CAGR HISTORIQUE</span>
          <strong class="isin-stat-val font-display ${cagrColor}">+${data.cagr}%/an</strong>
        </div>
        <div class="isin-stat">
          <span class="isin-stat-label">FRAIS DE GESTION MAX</span>
          <strong class="isin-stat-val font-display">${feesStr}</strong>
        </div>
        <div class="isin-stat">
          <span class="isin-stat-label">PERF. 1 AN</span>
          <strong class="isin-stat-val font-display ${p1Color}">${formatPerf(data.perf1y)}</strong>
        </div>
        <div class="isin-stat">
          <span class="isin-stat-label">PERF. 3 ANS</span>
          <strong class="isin-stat-val font-display ${p3Color}">${formatPerf(data.perf3y)}</strong>
        </div>
        <div class="isin-stat">
          <span class="isin-stat-label">PERF. 5 ANS</span>
          <strong class="isin-stat-val font-display ${p5Color}">${formatPerf(data.perf5y)}</strong>
        </div>
      </div>
      <p class="isin-result-note font-mono">* Performances calculées sur les cours de clôture ajustés. Passées ≠ futures.</p>
    </div>
  `;

  container.classList.remove('hidden');
}

/**
 * Ajoute l'actif trouvé par ISIN au portefeuille.
 */
function handleAddISINAsset() {
  const data = AppState.pendingISINAsset;
  if (!data) return;

  if (AppState.selectedAssets.length >= 5) {
    alert('Vous avez déjà atteint la limite de 5 actifs.');
    return;
  }

  AppState.selectedAssets.push({
    ticker: data.ticker,
    name: data.name,
    monthlyAmount: 100,
    cagr: data.cagr,
    fees: data.fees
  });

  // Nettoyage du modal
  const resultEl = document.getElementById('isin-search-result');
  const inputEl = document.getElementById('isin-search-input');
  resultEl?.classList.add('hidden');
  if (inputEl) inputEl.value = '';
  AppState.pendingISINAsset = null;

  document.getElementById('catalog-modal').classList.add('hidden');
  renderSelectedAssets();
  recalculateAll();
}

// ============================================================================
// 9. INTERFACE & DURÉE
// ============================================================================
function updateDurationUI() {
  const yearsValEl = document.getElementById('duration-years-val');
  const maturityTag = document.getElementById('pea-maturity-tag');
  const compRefBadge = document.getElementById('comp-monthly-ref-badge');

  if (yearsValEl) yearsValEl.textContent = `${AppState.durationYears} AN${AppState.durationYears > 1 ? 'S' : ''}`;

  if (maturityTag) {
    if (AppState.durationYears >= 5) {
      maturityTag.textContent = '[PEA MATURE - 0% IMPÔT SUR LE REVENU]';
      maturityTag.style.color = 'var(--color-profit-light)';
    } else {
      maturityTag.textContent = '[AVANT 5 ANS - FLAT TAX 30% & CLÔTURE OBLIGATOIRE]';
      maturityTag.style.color = 'var(--color-warning)';
    }
  }

  if (compRefBadge) {
    const totalMonthly = AppState.selectedAssets.reduce((s, a) => s + (parseFloat(a.monthlyAmount) || 0), 0);
    compRefBadge.textContent = `BASE : ${compactCurrencyFormatter.format(totalMonthly)}/MOIS PENDANT ${AppState.durationYears} AN${AppState.durationYears > 1 ? 'S' : ''}`;
  }

  const chips = document.querySelectorAll('.chip-btn');
  chips.forEach(c => {
    const y = parseInt(c.getAttribute('data-years'), 10);
    if (y === AppState.durationYears) {
      c.classList.add('active');
    } else {
      c.classList.remove('active');
    }
  });
}

// ============================================================================
// 10. UTILITAIRES COMPARATEUR
// ============================================================================
const COMPARISON_PLANS = {
  livret_a:      { name: 'Livret A / LDDS',              rate: 0.030, label: '~3.00 %/an' },
  assurance_vie: { name: 'Assurance-Vie UC',              rate: 0.048, label: '~4.80 %/an' },
  cto:           { name: 'Compte-Titres (CTO)',           rate: null,  label: 'Même indice — 30% Flat Tax' },
  lep:           { name: "Livret d'Épargne Populaire (LEP)", rate: 0.040, label: '~4.00 %/an' },
  per:           { name: "Plan d'Épargne Retraite (PER)",   rate: 0.065, label: '~6.50 %/an' }
};

/**
 * Calcule les données annuelles du plan comparateur pour la courbe.
 */
function computeComparisonYearlyData(planKey, totalMonthly, years, weightedCAGR) {
  const plan = COMPARISON_PLANS[planKey] || COMPARISON_PLANS['livret_a'];
  const data = [{ year: 0, value: 0 }];

  for (let y = 1; y <= years; y++) {
    const months = y * 12;
    const invested = totalMonthly * months;
    let value = 0;

    if (planKey === 'cto') {
      // Même rendement brut que le PEA, mais 30% Flat Tax sur les gains
      const r = Math.pow(1 + weightedCAGR / 100, 1 / 12) - 1;
      const gross = r > 0
        ? totalMonthly * ((Math.pow(1 + r, months) - 1) / r)
        : invested;
      const gain = Math.max(0, gross - invested);
      value = invested + gain * 0.70;
    } else {
      const rate = plan.rate;
      const r = Math.pow(1 + rate, 1 / 12) - 1;
      const gross = r > 0
        ? totalMonthly * ((Math.pow(1 + r, months) - 1) / r)
        : invested;
      const gain = Math.max(0, gross - invested);

      if (planKey === 'assurance_vie') {
        let taxes = 0;
        if (y >= 8) {
          const taxableGain = Math.max(0, gain - 4600);
          taxes = taxableGain * 0.247 + Math.min(gain, 4600) * 0.172;
        } else {
          taxes = gain * 0.30;
        }
        value = gross - taxes;
      } else {
        // Livret A, LEP, PER : nets d'impôts
        value = gross;
      }
    }

    data.push({ year: y, value: Math.round(value) });
  }

  return data;
}

// ============================================================================
// 11. MOTEUR DE CALCULS : INTÉRÊTS COMPOSÉS & COMPARATIF ÉPARGNE
// ============================================================================
function recalculateAll() {
  const years = AppState.durationYears;
  const totalMonths = years * 12;

  const totalMonthly = AppState.selectedAssets.reduce((sum, a) => sum + (parseFloat(a.monthlyAmount) || 0), 0);
  const totalAnnual = totalMonthly * 12;

  // Calcul du CAGR moyen pondéré du portefeuille
  let weightedCAGR = 0.0;
  if (totalMonthly > 0) {
    weightedCAGR = AppState.selectedAssets.reduce((sum, a) => {
      return sum + ((a.monthlyAmount / totalMonthly) * a.cagr);
    }, 0);
  }

  const totalInvested = totalMonthly * totalMonths;
  let totalGrossValue = 0.0;

  // Projection année par année pour le graphique PEA
  const yearlyData = [];
  yearlyData.push({ year: 0, invested: 0, gross: 0, net: 0 });

  for (let y = 1; y <= years; y++) {
    let yearGross = 0.0;
    const monthsUpToYear = y * 12;
    const yearInvested = totalMonthly * monthsUpToYear;

    AppState.selectedAssets.forEach(asset => {
      const rMonthly = Math.pow(1 + (asset.cagr / 100), 1 / 12) - 1;
      let assetFutureValue = 0.0;
      if (rMonthly > 0) {
        assetFutureValue = asset.monthlyAmount * ((Math.pow(1 + rMonthly, monthsUpToYear) - 1) / rMonthly);
      } else {
        assetFutureValue = asset.monthlyAmount * monthsUpToYear;
      }
      yearGross += assetFutureValue;
    });

    const yearGain = Math.max(0, yearGross - yearInvested);
    let yearTaxes = 0.0;
    if (y < 5) {
      yearTaxes = yearGain * 0.30;
    } else {
      yearTaxes = yearGain * 0.172;
    }
    const yearNet = yearInvested + (yearGain - yearTaxes);

    yearlyData.push({
      year: y,
      invested: Math.round(yearInvested),
      gross: Math.round(yearGross),
      net: Math.round(yearNet)
    });

    if (y === years) {
      totalGrossValue = yearGross;
    }
  }

  // Calculs fiscaux du PEA au terme
  const grossGain = Math.max(0, totalGrossValue - totalInvested);
  const isMature = years >= 5;
  const taxRate = isMature ? 0.172 : 0.30;
  const taxesAmount = grossGain * taxRate;
  const netPayout = totalInvested + (grossGain - taxesAmount);

  const ctoTaxes = grossGain * 0.30;
  const taxSavingsVsCTO = Math.max(0, ctoTaxes - (grossGain * 0.172));

  // Calculs pour chaque plan comparateur
  const totalMonthsAll = years * 12;
  const rLivretMonthly = Math.pow(1 + 0.030, 1 / 12) - 1;
  const valLivretA = totalMonthly * ((Math.pow(1 + rLivretMonthly, totalMonthsAll) - 1) / rLivretMonthly);
  const gainLivretA = Math.max(0, valLivretA - totalInvested);

  const rAVMonthly = Math.pow(1 + 0.048, 1 / 12) - 1;
  const valAVGross = totalMonthly * ((Math.pow(1 + rAVMonthly, totalMonthsAll) - 1) / rAVMonthly);
  const gainAVGross = Math.max(0, valAVGross - totalInvested);
  let avTaxes = 0.0;
  if (years >= 8) {
    const taxableGain = Math.max(0, gainAVGross - 4600);
    avTaxes = (taxableGain * 0.247) + (Math.min(gainAVGross, 4600) * 0.172);
  } else {
    avTaxes = gainAVGross * 0.30;
  }
  const valAVNet = valAVGross - avTaxes;
  const gainAVNet = Math.max(0, valAVNet - totalInvested);

  const valCTONet = totalInvested + (grossGain * 0.70);
  const gainCTONet = grossGain * 0.70;

  const rLEP = Math.pow(1 + 0.04, 1 / 12) - 1;
  const valLEP = totalMonthly * ((Math.pow(1 + rLEP, totalMonthsAll) - 1) / rLEP);
  const gainLEP = Math.max(0, valLEP - totalInvested);

  const rPER = Math.pow(1 + 0.065, 1 / 12) - 1;
  const valPER = totalMonthly * ((Math.pow(1 + rPER, totalMonthsAll) - 1) / rPER);
  const gainPER = Math.max(0, valPER - totalInvested);

  const valPEANet = netPayout;
  const gainPEANet = grossGain - taxesAmount;

  // Données annuelles pour la courbe du comparateur
  const compYearlyData = computeComparisonYearlyData(
    AppState.selectedComparisonPlan,
    totalMonthly,
    years,
    weightedCAGR
  );

  // Mise à jour de l'interface
  updateHeaderWidgets(totalMonthly, totalAnnual, weightedCAGR);
  updateResultCards({
    totalInvested,
    grossGain,
    totalGrossValue,
    taxesAmount,
    netPayout,
    isMature,
    taxSavingsVsCTO
  });

  updateSavingsComparator({
    valLivretA, gainLivretA,
    valAVNet, gainAVNet,
    valCTONet, gainCTONet,
    valLEP, gainLEP,
    valPER, gainPER,
    valPEANet, gainPEANet,
    weightedCAGR,
    years,
    totalMonthly,
    totalInvested
  });

  updateDurationUI();
  renderPredictionChart(yearlyData, compYearlyData);
  storeRegle4Data(netPayout, grossGain, totalInvested, weightedCAGR);
}

function updateHeaderWidgets(totalMonthly, totalAnnual, weightedCAGR) {
  const totalMonthlyEl = document.getElementById('total-monthly-amount');
  const totalAnnualEl = document.getElementById('total-annual-amount');
  const cagrDisplayEl = document.getElementById('weighted-cagr-display');

  if (totalMonthlyEl) totalMonthlyEl.innerHTML = `${currencyFormatter.format(totalMonthly)}<span class="month-unit font-sans">/mois</span>`;
  if (totalAnnualEl) totalAnnualEl.textContent = `soit ${currencyFormatter.format(totalAnnual)} par an`;
  if (cagrDisplayEl) cagrDisplayEl.innerHTML = `+${weightedCAGR.toFixed(2)} %<span class="year-unit font-sans">/an</span>`;
}

function updateResultCards(res) {
  const totalInvestedEl = document.getElementById('res-total-invested');
  if (totalInvestedEl) totalInvestedEl.textContent = currencyFormatter.format(res.totalInvested);

  const grossGainEl = document.getElementById('res-gross-gain');
  const grossTotalEl = document.getElementById('res-gross-total');
  const gainMultiplierEl = document.getElementById('res-gain-multiplier');

  if (grossGainEl) grossGainEl.textContent = `+${currencyFormatter.format(res.grossGain)}`;
  if (grossTotalEl) grossTotalEl.textContent = currencyFormatter.format(res.totalGrossValue);

  const gainPct = res.totalInvested > 0 ? (res.grossGain / res.totalInvested) * 100 : 0;
  if (gainMultiplierEl) gainMultiplierEl.textContent = `+${gainPct.toFixed(1)}% de performance totale`;

  const taxStatusIndicator = document.getElementById('tax-status-indicator');
  const taxStatusText = document.getElementById('tax-status-text');
  const taxSubLabel = document.getElementById('tax-sub-label');
  const taxesAmountEl = document.getElementById('res-taxes-amount');
  const taxExplanationEl = document.getElementById('res-tax-explanation');
  const taxEcoText = document.getElementById('tax-eco-text');
  const taxTagMode = document.getElementById('tax-tag-mode');

  if (res.isMature) {
    if (taxStatusIndicator) taxStatusIndicator.className = 'tax-status-pill font-mono status-mature';
    if (taxStatusText) taxStatusText.textContent = `RETRAIT APRÈS 5 ANS : 0% D'IMPÔT SUR LE REVENU`;
    if (taxTagMode) taxTagMode.textContent = '[17.2% PS SEUL]';
    if (taxSubLabel) taxSubLabel.textContent = `PRÉLÈVEMENTS SOCIAUX (17.2%)`;
    if (taxesAmountEl) taxesAmountEl.textContent = `-${currencyFormatter.format(res.taxesAmount)}`;
    if (taxExplanationEl) taxExplanationEl.textContent = `0% d'impôt sur le revenu (Exonération légale PEA)`;
    if (taxEcoText) taxEcoText.innerHTML = `Économie vs Compte-Titres : <strong>+${currencyFormatter.format(res.taxSavingsVsCTO)}</strong>`;
  } else {
    if (taxStatusIndicator) taxStatusIndicator.className = 'tax-status-pill font-mono status-immature';
    if (taxStatusText) taxStatusText.textContent = `RETRAIT AVANT 5 ANS : FLAT TAX 30% & CLÔTURE OBLIGATOIRE DU PLAN`;
    if (taxTagMode) taxTagMode.textContent = '[30.0% PFU]';
    if (taxSubLabel) taxSubLabel.textContent = `FLAT TAX PFU (30.0%)`;
    if (taxesAmountEl) taxesAmountEl.textContent = `-${currencyFormatter.format(res.taxesAmount)}`;
    if (taxExplanationEl) taxExplanationEl.textContent = `12.8% Impôt IR + 17.2% Prélèvements sociaux`;
    if (taxEcoText) taxEcoText.innerHTML = `Perte des avantages fiscaux du PEA`;
  }

  const netPayoutEl = document.getElementById('res-net-payout');
  const netGainOnlyEl = document.getElementById('res-net-gain-only');
  const netGain = res.grossGain - res.taxesAmount;

  if (netPayoutEl) netPayoutEl.textContent = currencyFormatter.format(res.netPayout);
  if (netGainOnlyEl) {
    netGainOnlyEl.innerHTML = `dont <strong>+${currencyFormatter.format(netGain)}</strong> de gains nets en poche`;
  }
}

function updateSavingsComparator(comp) {
  // PEA
  const valPEAEl = document.getElementById('duel-val-pea');
  const gainPEAEl = document.getElementById('duel-gain-pea');
  const cagrPEAEl = document.getElementById('duel-cagr-pea');
  const duelInvestedPEA = document.getElementById('duel-invested-pea');
  if (valPEAEl) valPEAEl.textContent = currencyFormatter.format(comp.valPEANet);
  if (gainPEAEl) gainPEAEl.textContent = `dont +${currencyFormatter.format(comp.gainPEANet)} de gains nets`;
  if (cagrPEAEl) cagrPEAEl.innerHTML = `+${comp.weightedCAGR.toFixed(2)} %<span class="unit-sub font-sans">/an</span>`;
  if (duelInvestedPEA) duelInvestedPEA.textContent = `${currencyFormatter.format(comp.totalMonthly)}/mois (${currencyFormatter.format(comp.totalInvested)})`;

  // Plan comparateur
  const planKey = AppState.selectedComparisonPlan || 'livret_a';
  const plan = COMPARISON_PLANS[planKey] || COMPARISON_PLANS['livret_a'];

  let compVal = 0, compGain = 0;
  switch (planKey) {
    case 'livret_a':      compVal = comp.valLivretA; compGain = comp.gainLivretA; break;
    case 'assurance_vie': compVal = comp.valAVNet;   compGain = comp.gainAVNet;   break;
    case 'cto':           compVal = comp.valCTONet;  compGain = comp.gainCTONet;  break;
    case 'lep':           compVal = comp.valLEP;     compGain = comp.gainLEP;     break;
    case 'per':           compVal = comp.valPER;     compGain = comp.gainPER;     break;
    default:              compVal = 0; compGain = 0;
  }

  const competitorNameEl   = document.getElementById('competitor-name');
  const competitorCagrEl   = document.getElementById('competitor-cagr');
  const competitorValEl    = document.getElementById('competitor-val');
  const competitorGainEl   = document.getElementById('competitor-gain');
  const competitorInvestedEl = document.getElementById('competitor-invested');

  if (competitorNameEl)   competitorNameEl.textContent = plan.name.toUpperCase();
  if (competitorCagrEl)   competitorCagrEl.textContent = plan.label;
  if (competitorValEl)    competitorValEl.textContent = currencyFormatter.format(compVal);
  if (competitorGainEl)   competitorGainEl.textContent = `dont +${currencyFormatter.format(compGain)} de gains nets`;
  if (competitorInvestedEl) competitorInvestedEl.textContent = `${currencyFormatter.format(comp.totalMonthly)}/mois (${currencyFormatter.format(comp.totalInvested)})`;

  // Section [SURPERFORMANCE DU PEA] — 100% dynamique
  const diff = comp.valPEANet - compVal;
  const multiplier = compGain > 0 ? (comp.gainPEANet / compGain) : null;

  const verdictAmountEl = document.getElementById('verdict-diff-amount');
  const verdictTextEl   = document.getElementById('verdict-diff-text');
  const verdictMultEl   = document.getElementById('verdict-multiplier');

  if (verdictAmountEl) {
    const sign = diff >= 0 ? '+' : '';
    verdictAmountEl.textContent = `${sign}${currencyFormatter.format(diff)} DE GAINS EN PLUS`;
    verdictAmountEl.className = `verdict-amount font-display ${diff >= 0 ? 'highlight-green' : 'loss'}`;
  }

  if (verdictTextEl) {
    // Génère le texte dynamique avec les actifs réels
    const assetsDesc = AppState.selectedAssets
      .map(a => `<strong>${currencyFormatter.format(a.monthlyAmount)}/mois sur ${a.name} (+${a.cagr}%/an)</strong>`)
      .join(' + ');

    const yearsLabel = `${comp.years} an${comp.years > 1 ? 's' : ''}`;
    const diffAbs = currencyFormatter.format(Math.abs(diff));

    if (diff >= 0) {
      verdictTextEl.innerHTML = `En investissant ${assetsDesc} pendant <strong>${yearsLabel}</strong> sur votre PEA plutôt que sur le ${plan.name}, vous générez <strong>${diffAbs} supplémentaires</strong> nets d'impôts sur votre compte bancaire.`;
    } else {
      verdictTextEl.innerHTML = `Sur cet horizon de <strong>${yearsLabel}</strong>, le ${plan.name} génère <strong>${diffAbs} de plus</strong> que votre PEA (avantage fiscal pas encore atteint ou rendement du plan élevé).`;
    }
  }

  if (verdictMultEl) {
    if (multiplier != null && multiplier > 0) {
      verdictMultEl.textContent = `x ${multiplier.toFixed(1)}`;
    } else {
      verdictMultEl.textContent = `—`;
    }
  }

  // Mise à jour de la légende du graphique pour le plan comparateur
  const compLegendLabel = document.getElementById('legend-comp-label');
  if (compLegendLabel) compLegendLabel.textContent = plan.name;
}

// ============================================================================
// 12. GRAPHIQUE PRÉDICTIF MULTI-COURBES (CHART.JS)
// ============================================================================
function renderPredictionChart(yearlyData, compYearlyData) {
  const canvas = document.getElementById('predictionChart');
  if (!canvas) return;

  const labels     = yearlyData.map(d => `An ${d.year}`);
  const investedArr = yearlyData.map(d => d.invested);
  const grossArr    = yearlyData.map(d => d.gross);
  const netArr      = yearlyData.map(d => d.net);
  const compArr     = compYearlyData ? compYearlyData.map(d => d.value) : [];

  const isDark = AppState.theme === 'dark';

  const colorInvested = isDark ? '#666666' : '#999999';
  const colorGross    = isDark ? '#ffffff' : '#0a0a0a';
  const colorNet      = isDark ? '#4ade80' : '#16a34a';
  const colorComp     = isDark ? '#fb923c' : '#ea580c'; // orange
  const gridColor     = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
  const textColor     = isDark ? '#888888' : '#555555';

  if (AppState.chartInstance) {
    AppState.chartInstance.destroy();
  }

  const planName = (COMPARISON_PLANS[AppState.selectedComparisonPlan] || COMPARISON_PLANS['livret_a']).name;

  const ctx = canvas.getContext('2d');

  AppState.chartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [
        {
          label: 'Valeur Brute PEA',
          data: grossArr,
          borderColor: colorGross,
          backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
          borderWidth: 2.5,
          tension: 0.25,
          pointRadius: 4,
          pointHoverRadius: 7,
          pointBackgroundColor: colorGross,
          fill: true
        },
        {
          label: 'Net en Poche PEA (après taxes)',
          data: netArr,
          borderColor: colorNet,
          backgroundColor: isDark ? 'rgba(74,222,128,0.06)' : 'rgba(22,163,74,0.05)',
          borderWidth: 2,
          tension: 0.25,
          pointRadius: 3,
          pointHoverRadius: 6,
          pointBackgroundColor: colorNet,
          fill: true
        },
        {
          label: planName,
          data: compArr,
          borderColor: colorComp,
          backgroundColor: isDark ? 'rgba(251,146,60,0.04)' : 'rgba(234,88,12,0.03)',
          borderWidth: 2,
          borderDash: [7, 4],
          tension: 0.25,
          pointRadius: 3,
          pointHoverRadius: 6,
          pointBackgroundColor: colorComp,
          fill: false
        },
        {
          label: 'Capital Versé (Épargne)',
          data: investedArr,
          borderColor: colorInvested,
          borderDash: [4, 4],
          borderWidth: 1.5,
          tension: 0,
          pointRadius: 0,
          fill: false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: 'index',
        intersect: false
      },
      plugins: {
        legend: {
          display: false
        },
        tooltip: {
          backgroundColor: isDark ? '#0a0a0a' : '#ffffff',
          titleColor: isDark ? '#ffffff' : '#000000',
          bodyColor: isDark ? '#cccccc' : '#333333',
          borderColor: isDark ? '#333333' : '#d0d0d0',
          borderWidth: 1,
          padding: 12,
          boxPadding: 6,
          titleFont: { family: "'Space Grotesk', sans-serif", size: 12, weight: 'bold' },
          bodyFont: { family: "'Inter', sans-serif", size: 11 },
          callbacks: {
            label: function(context) {
              const label = context.dataset.label || '';
              const val = context.parsed.y || 0;
              return ` ${label} : ${currencyFormatter.format(val)}`;
            }
          }
        }
      },
      scales: {
        x: {
          grid: { color: gridColor, drawTicks: false },
          ticks: { color: textColor, font: { family: "'Space Mono', monospace", size: 10 } },
          border: { color: isDark ? '#262626' : '#dfdfd6' }
        },
        y: {
          grid: { color: gridColor, drawTicks: false },
          ticks: {
            color: textColor,
            font: { family: "'Space Mono', monospace", size: 10 },
            callback: function(val) {
              return val >= 1000 ? (val / 1000).toLocaleString('fr-FR') + ' k€' : val + ' €';
            }
          },
          border: { color: isDark ? '#262626' : '#dfdfd6' }
        }
      }
    }
  });
}

// ============================================================================
// 13. RÈGLE DES 4% — REVENU MENSUEL DEPUIS LE PEA
// ============================================================================

/**
 * Stocke le dernier résultat PEA net pour la règle des 4%.
 * Mis à jour à chaque recalculateAll().
 */
let _lastNetPayout = 0;
let _lastGrossGain = 0;
let _lastTotalInvested = 0;
let _lastWeightedCAGR = 0;

/**
 * À appeler depuis recalculateAll() après le calcul du netPayout.
 */
function storeRegle4Data(netPayout, grossGain, totalInvested, weightedCAGR) {
  _lastNetPayout = netPayout;
  _lastGrossGain = grossGain;
  _lastTotalInvested = totalInvested;
  _lastWeightedCAGR = weightedCAGR;
  updateRegle4UI();
}

/**
 * Calcule et met à jour toute la section Règle des 4%.
 */
function updateRegle4UI() {
  const capital = _lastNetPayout;
  const rate = AppState.withdrawalRate / 100;
  const years = AppState.durationYears;
  const weightedCAGR = _lastWeightedCAGR;

  // Retrait annuel brut (sur capital net)
  const annualWithdrawal = capital * rate;
  // Retrait mensuel brut
  const monthlyGross = annualWithdrawal / 12;

  // Part de gains dans le portefeuille (pour calculer la fraction soumise aux PS)
  // La proportion de gains dans chaque retrait = grossGain / totalGrossValue
  const grossValue = _lastTotalInvested + _lastGrossGain;
  const gainRatio = grossValue > 0 ? _lastGrossGain / grossValue : 0;

  // Prélèvements sociaux (17.2%) applicables uniquement sur la fraction gains de chaque retrait
  const taxablePortionMonthly = monthlyGross * gainRatio;
  const psAmount = taxablePortionMonthly * 0.172;
  const monthlyNet = monthlyGross - psAmount;

  // Durée théorique sans croissance du capital
  let durationStr = '';
  if (rate <= 0) {
    durationStr = '∞ INFINIE';
  } else if (rate >= 1) {
    durationStr = '1 AN (IMMÉDIAT)';
  } else {
    const rawYears = 1 / rate;
    durationStr = rawYears >= 10 ? `${Math.round(rawYears)} ANS` : `${rawYears.toFixed(1)} ANS`;
  }

  // Capital estimé après 30 ans de retraits avec CAGR du portefeuille
  // On simule : chaque année le capital croît de CAGR%, puis on retire annualWithdrawal
  let remainingCapital = capital;
  const cagr = weightedCAGR / 100;
  for (let y = 0; y < 30; y++) {
    remainingCapital = remainingCapital * (1 + cagr) - annualWithdrawal;
    if (remainingCapital <= 0) {
      remainingCapital = 0;
      break;
    }
  }

  // Mise à jour du DOM
  const capitalEl     = document.getElementById('regle4-capital');
  const monthGrossEl  = document.getElementById('regle4-monthly-gross');
  const monthNetEl    = document.getElementById('regle4-monthly-net');
  const annualEl      = document.getElementById('regle4-annual');
  const durationEl    = document.getElementById('regle4-duration');
  const remainingEl   = document.getElementById('regle4-remaining');
  const rateValEl     = document.getElementById('regle4-rate-val');
  const badgeEl       = document.getElementById('regle4-horizon-badge');
  const yearsRefEl    = document.getElementById('regle4-years-ref');

  if (capitalEl)    capitalEl.textContent    = currencyFormatter.format(capital);
  if (monthGrossEl) monthGrossEl.textContent = `${compactCurrencyFormatter.format(monthlyGross)}/mois`;
  if (monthNetEl)   monthNetEl.textContent   = `${compactCurrencyFormatter.format(monthlyNet)}/mois`;
  if (annualEl)     annualEl.textContent     = `${compactCurrencyFormatter.format(annualWithdrawal)}/an`;
  if (durationEl)   durationEl.textContent   = durationStr;
  if (rateValEl)    rateValEl.textContent    = `${AppState.withdrawalRate.toFixed(1)} %`;
  if (badgeEl)      badgeEl.textContent      = `APRÈS ${years} AN${years > 1 ? 'S' : ''} D'INVESTISSEMENT`;
  if (yearsRefEl)   yearsRefEl.textContent   = `${years} an${years > 1 ? 's' : ''}`;

  if (remainingEl) {
    if (remainingCapital <= 0) {
      remainingEl.textContent = 'CAPITAL ÉPUISÉ';
      remainingEl.className = 'regle4-compare-val font-display loss';
    } else {
      remainingEl.textContent = currencyFormatter.format(remainingCapital);
      remainingEl.className = 'regle4-compare-val font-display highlight-green';
    }
  }

  // Sync slider et chips
  const slider = document.getElementById('regle4-rate-slider');
  if (slider) slider.value = AppState.withdrawalRate;

  document.querySelectorAll('.regle4-chip').forEach(c => {
    const chipRate = parseFloat(c.getAttribute('data-rate'));
    if (chipRate === AppState.withdrawalRate) {
      c.classList.add('active');
    } else {
      c.classList.remove('active');
    }
  });

  // Mise à jour du graphique de trajectoire sur 50 ans
  renderLifeProjectionChart();
}

// ============================================================================
// 14. GRAPHIQUE TRAJECTOIRE DE VIE SUR 50 ANS (ACCUMULATION + RENTE)
// ============================================================================
function renderLifeProjectionChart() {
  const canvas = document.getElementById('lifeProjectionChart');
  if (!canvas) return;

  const startAge = AppState.userAge || 21;
  const savingYears = AppState.durationYears;
  // Horizon total : toujours jusqu'à 100 ans
  const targetEndAge = 100;
  const totalHorizonYears = Math.max(savingYears, targetEndAge - startAge);
  const endAge = startAge + totalHorizonYears;

  // Mise à jour des titres et badges d'âge
  const startAgeEl = document.getElementById('life-start-age');
  const endAgeEl = document.getElementById('life-end-age');
  const rateValEl = document.getElementById('legend-rate-val');

  if (startAgeEl) startAgeEl.textContent = startAge;
  if (endAgeEl) endAgeEl.textContent = endAge;
  if (rateValEl) rateValEl.textContent = `${AppState.withdrawalRate.toFixed(1)}%`;

  const labels = [];
  const accumulationData = [];
  const rentData = [];

  const totalMonthly = AppState.selectedAssets.reduce((sum, a) => sum + (parseFloat(a.monthlyAmount) || 0), 0);
  const weightedCAGR = _lastWeightedCAGR / 100;
  const withdrawalRate = AppState.withdrawalRate / 100;

  // 1. Calcul phase 1 : Accumulation (0 à savingYears)
  let currentGrossValue = 0;
  for (let y = 0; y <= savingYears; y++) {
    const age = startAge + y;
    labels.push(`${age} ans (An ${y})`);

    let yearGross = 0;
    const months = y * 12;
    AppState.selectedAssets.forEach(asset => {
      const rMonthly = Math.pow(1 + (asset.cagr / 100), 1 / 12) - 1;
      if (rMonthly > 0) {
        yearGross += asset.monthlyAmount * ((Math.pow(1 + rMonthly, months) - 1) / rMonthly);
      } else {
        yearGross += asset.monthlyAmount * months;
      }
    });

    currentGrossValue = yearGross;
    accumulationData.push(Math.round(yearGross));
    // Pendant l'épargne, la courbe de rente est null
    if (y < savingYears) {
      rentData.push(null);
    } else {
      // Au pivot (fin de l'épargne), la courbe de rente démarre du capital net accumulé
      rentData.push(Math.round(_lastNetPayout));
    }
  }

  // 2. Calcul phase 2 : Rente & Retrait (savingYears + 1 jusqu'à 100 ans)
  let currentRentCapital = _lastNetPayout;
  const annualWithdrawal = currentRentCapital * withdrawalRate;

  for (let y = savingYears + 1; y <= totalHorizonYears; y++) {
    const age = startAge + y;
    labels.push(`${age} ans (An ${y})`);

    // Après l'épargne, la courbe d'accumulation s'arrête (null)
    accumulationData.push(null);

    // Capital de l'année = (Capital × (1 + CAGR)) - Retrait annuel
    if (currentRentCapital > 0) {
      currentRentCapital = (currentRentCapital * (1 + weightedCAGR)) - annualWithdrawal;
      if (currentRentCapital < 0) currentRentCapital = 0;
    }

    rentData.push(Math.round(currentRentCapital));
  }

  const isDark = AppState.theme === 'dark';
  const colorAccumulation = isDark ? '#ffffff' : '#0a0a0a';
  const colorRent = isDark ? '#4ade80' : '#16a34a';
  const gridColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
  const textColor = isDark ? '#888888' : '#555555';

  if (AppState.lifeChartInstance) {
    AppState.lifeChartInstance.destroy();
  }

  const ctx = canvas.getContext('2d');

  AppState.lifeChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [
        {
          label: 'Phase 1 : Accumulation DCA',
          data: accumulationData,
          borderColor: colorAccumulation,
          backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
          borderWidth: 2.5,
          tension: 0.2,
          pointRadius: 2,
          pointHoverRadius: 6,
          pointBackgroundColor: colorAccumulation,
          fill: true
        },
        {
          label: `Phase 2 : Rente (${AppState.withdrawalRate.toFixed(1)}%/an)`,
          data: rentData,
          borderColor: colorRent,
          backgroundColor: isDark ? 'rgba(74,222,128,0.08)' : 'rgba(22,163,74,0.06)',
          borderWidth: 2.5,
          tension: 0.2,
          pointRadius: 2,
          pointHoverRadius: 6,
          pointBackgroundColor: colorRent,
          fill: true
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: 'index',
        intersect: false
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: isDark ? '#0a0a0a' : '#ffffff',
          titleColor: isDark ? '#ffffff' : '#000000',
          bodyColor: isDark ? '#cccccc' : '#333333',
          borderColor: isDark ? '#333333' : '#d0d0d0',
          borderWidth: 1,
          padding: 12,
          boxPadding: 6,
          titleFont: { family: "'Space Grotesk', sans-serif", size: 12, weight: 'bold' },
          bodyFont: { family: "'Inter', sans-serif", size: 11 },
          callbacks: {
            label: function(context) {
              const label = context.dataset.label || '';
              const val = context.parsed.y;
              if (val === null || val === undefined) return '';
              return ` ${label} : ${currencyFormatter.format(val)}`;
            }
          }
        }
      },
      scales: {
        x: {
          grid: { color: gridColor, drawTicks: false },
          ticks: {
            color: textColor,
            font: { family: "'Space Mono', monospace", size: 10 },
            maxTicksLimit: 12
          },
          border: { color: isDark ? '#262626' : '#dfdfd6' }
        },
        y: {
          grid: { color: gridColor, drawTicks: false },
          ticks: {
            color: textColor,
            font: { family: "'Space Mono', monospace", size: 10 },
            callback: function(val) {
              return val >= 1000 ? (val / 1000).toLocaleString('fr-FR') + ' k€' : val + ' €';
            }
          },
          border: { color: isDark ? '#262626' : '#dfdfd6' }
        }
      }
    }
  });
}

