/* ==========================================================================
   AsymptoticLab — Interactive Visualizations, Simulator, Traces & Quiz
   ========================================================================== */

(() => {
  'use strict';

  // ------------------------------------------------------------------------
  // 1. Theme & Chart Styling Helpers
  // ------------------------------------------------------------------------
  const rootEl = document.documentElement;
  const themeToggleBtn = document.getElementById('themeToggle');
  const chartRegistry = [];

  function getThemePalette() {
    const isLight = rootEl.getAttribute('data-theme') === 'light';
    return {
      isLight,
      text: isLight ? '#334155' : '#cbd5e1',
      muted: isLight ? '#64748b' : '#94a3b8',
      grid: isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(148, 163, 184, 0.12)',
      tooltipBg: isLight ? 'rgba(15, 23, 42, 0.94)' : 'rgba(8, 13, 30, 0.95)',
      tooltipBorder: isLight ? 'rgba(79, 70, 229, 0.45)' : 'rgba(99, 102, 241, 0.45)'
    };
  }

  function applyChartDefaults() {
    if (typeof Chart === 'undefined') return;
    const p = getThemePalette();
    Chart.defaults.color = p.text;
    Chart.defaults.font.family = "'Inter', system-ui, sans-serif";
    Chart.defaults.plugins.tooltip.backgroundColor = p.tooltipBg;
    Chart.defaults.plugins.tooltip.borderColor = p.tooltipBorder;
    Chart.defaults.plugins.tooltip.borderWidth = 1;
    Chart.defaults.plugins.tooltip.padding = 10;
    Chart.defaults.plugins.tooltip.cornerRadius = 10;
  }

  function refreshAllChartsTheme() {
    applyChartDefaults();
    const p = getThemePalette();
    chartRegistry.forEach((chart) => {
      if (!chart) return;
      if (chart.options.scales) {
        Object.values(chart.options.scales).forEach((scale) => {
          if (scale.ticks) scale.ticks.color = p.muted;
          if (scale.title) scale.title.color = p.text;
          if (scale.grid) scale.grid.color = p.grid;
        });
      }
      if (chart.options.plugins?.legend?.labels) {
        chart.options.plugins.legend.labels.color = p.text;
      }
      chart.update('none');
    });
  }

  function initTheme() {
    const saved = localStorage.getItem('asymptotic_theme');
    if (saved === 'light' || saved === 'dark') {
      rootEl.setAttribute('data-theme', saved);
    }
    applyChartDefaults();

    if (themeToggleBtn) {
      themeToggleBtn.addEventListener('click', () => {
        const next = rootEl.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
        rootEl.setAttribute('data-theme', next);
        localStorage.setItem('asymptotic_theme', next);
        refreshAllChartsTheme();
      });
    }
  }

  // ------------------------------------------------------------------------
  // 2. Navigation, Mobile Drawer, Scroll Progress & Reveal Observer
  // ------------------------------------------------------------------------
  function initNavigation() {
    const mobileBtn = document.getElementById('mobileMenuBtn');
    const navLinks = document.getElementById('navLinks');
    const links = Array.from(document.querySelectorAll('.nav-link'));
    const progressEl = document.getElementById('scrollProgress');

    if (mobileBtn && navLinks) {
      mobileBtn.addEventListener('click', () => {
        const isOpen = navLinks.classList.toggle('open');
        mobileBtn.setAttribute('aria-expanded', String(isOpen));
      });

      links.forEach((link) => {
        link.addEventListener('click', () => {
          navLinks.classList.remove('open');
          mobileBtn.setAttribute('aria-expanded', 'false');
        });
      });
    }

    const sections = links
      .map((l) => document.querySelector(l.getAttribute('href')))
      .filter(Boolean);

    function onScroll() {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (progressEl && docHeight > 0) {
        const pct = Math.min(100, Math.max(0, (scrollTop / docHeight) * 100));
        progressEl.style.width = `${pct}%`;
      }

      const offset = 130;
      let activeId = '';
      for (const sec of sections) {
        if (sec.offsetTop <= scrollTop + offset) {
          activeId = sec.id;
        }
      }
      links.forEach((link) => {
        const hrefId = link.getAttribute('href').slice(1);
        link.classList.toggle('active', hrefId === activeId);
      });
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // Scroll reveal (eagerly reveals elements within or above viewport)
    const revealEls = Array.from(document.querySelectorAll('.reveal'));
    const revealVisibleInView = () => {
      const limit = window.innerHeight + 220;
      revealEls.forEach((el) => {
        if (!el.classList.contains('is-visible')) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= limit) {
            el.classList.add('is-visible');
          }
        }
      });
    };

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.01, rootMargin: '220px 0px' }
      );
      revealEls.forEach((el) => observer.observe(el));
      window.addEventListener('scroll', revealVisibleInView, { passive: true });
      revealVisibleInView();
    } else {
      revealEls.forEach((el) => el.classList.add('is-visible'));
    }
  }

  // ------------------------------------------------------------------------
  // 3. Interactive Notation Bound Charts (Big O, Big Omega, Big Theta)
  // ------------------------------------------------------------------------
  function makeBaseLineOptions(xTitle, yTitle) {
    const p = getThemePalette();
    return {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          position: 'top',
          labels: { color: p.text, usePointStyle: true, boxWidth: 8 }
        }
      },
      scales: {
        x: {
          title: { display: true, text: xTitle, color: p.text },
          ticks: { color: p.muted },
          grid: { color: p.grid }
        },
        y: {
          title: { display: true, text: yTitle, color: p.text },
          ticks: { color: p.muted },
          grid: { color: p.grid },
          beginAtZero: true
        }
      }
    };
  }

  function initBoundCharts() {
    if (typeof Chart === 'undefined') return;

    // 3a. Big O Chart: f(n) = 3n^2 + 5n + 2 vs c * n^2
    const bigOCtx = document.getElementById('bigOChart');
    const bigOSlider = document.getElementById('bigOCSlider');
    const bigOCVal = document.getElementById('bigOCVal');
    const bigON0Badge = document.getElementById('bigON0Badge');
    const bigOCaption = document.getElementById('bigOCaption');

    if (bigOCtx && bigOSlider) {
      const nVals = Array.from({ length: 15 }, (_, i) => i + 1);
      const fVals = nVals.map((n) => 3 * n * n + 5 * n + 2);

      const computeBigON0 = (c) => {
        if (c <= 3) return null;
        // Find smallest integer n >= 1 such that (c - 3)n^2 - 5n - 2 >= 0 for all m >= n
        // Since parabola opens upward, find largest root and take ceil
        const a = c - 3;
        const disc = 25 + 8 * a;
        const root = (5 + Math.sqrt(disc)) / (2 * a);
        return Math.max(1, Math.ceil(root));
      };

      const initC = parseFloat(bigOSlider.value);
      const bigOChart = new Chart(bigOCtx, {
        type: 'line',
        data: {
          labels: nVals,
          datasets: [
            {
              label: 'f(n) = 3n² + 5n + 2',
              data: fVals,
              borderColor: '#f59e0b',
              backgroundColor: 'rgba(245, 158, 11, 0.12)',
              borderWidth: 2.5,
              tension: 0.25,
              pointRadius: 3
            },
            {
              label: `${initC}·n² (Upper Bound c·g(n))`,
              data: nVals.map((n) => initC * n * n),
              borderColor: '#38bdf8',
              backgroundColor: 'rgba(56, 189, 248, 0.14)',
              borderWidth: 2.5,
              borderDash: [6, 4],
              fill: '+1',
              tension: 0.25,
              pointRadius: 3
            }
          ]
        },
        options: makeBaseLineOptions('Input size (n)', 'Operations')
      });
      chartRegistry.push(bigOChart);

      const updateBigO = () => {
        const c = parseFloat(bigOSlider.value);
        bigOCVal.textContent = c.toFixed(1).replace(/\.0$/, '');
        bigOChart.data.datasets[1].label = `${c}·n² (Upper Bound c·g(n))`;
        bigOChart.data.datasets[1].data = nVals.map((n) => c * n * n);
        bigOChart.update();

        const n0 = computeBigON0(c);
        if (n0 === null) {
          bigON0Badge.textContent = 'No n₀ exists!';
          bigOCaption.innerHTML =
            'When <code>c = 3</code>, <code>3n² + 5n + 2</code> is always strictly greater than <code>3n²</code>, so <code>c &gt; 3</code> is required.';
        } else {
          bigON0Badge.textContent = `Crossing n₀ = ${n0}`;
          bigOCaption.innerHTML =
            `For every <code>n &ge; ${n0}</code>, <code>${c}n²</code> stays permanently above or equal to <code>3n² + 5n + 2</code>.`;
        }
      };

      bigOSlider.addEventListener('input', updateBigO);
      updateBigO();
    }

    // 3b. Big Omega Chart: f(n) = 3n^2 - 6n + 10 vs c * n^2
    const omegaCtx = document.getElementById('bigOmegaChart');
    const omegaSlider = document.getElementById('bigOmegaCSlider');
    const omegaCVal = document.getElementById('bigOmegaCVal');
    const omegaN0Badge = document.getElementById('bigOmegaN0Badge');
    const omegaCaption = document.getElementById('bigOmegaCaption');

    if (omegaCtx && omegaSlider) {
      const nVals = Array.from({ length: 15 }, (_, i) => i + 1);
      const fVals = nVals.map((n) => 3 * n * n - 6 * n + 10);

      const computeOmegaN0 = (c) => {
        if (c >= 3) return null;
        // (3 - c)n^2 - 6n + 10 >= 0
        const a = 3 - c;
        const disc = 36 - 40 * a;
        if (disc <= 0) return 1;
        const root = (6 + Math.sqrt(disc)) / (2 * a);
        return Math.max(1, Math.ceil(root));
      };

      const initC = parseFloat(omegaSlider.value);
      const bigOmegaChart = new Chart(omegaCtx, {
        type: 'line',
        data: {
          labels: nVals,
          datasets: [
            {
              label: 'f(n) = 3n² - 6n + 10',
              data: fVals,
              borderColor: '#f59e0b',
              backgroundColor: 'rgba(245, 158, 11, 0.12)',
              borderWidth: 2.5,
              tension: 0.25,
              pointRadius: 3
            },
            {
              label: `${initC}·n² (Lower Bound c·g(n))`,
              data: nVals.map((n) => initC * n * n),
              borderColor: '#10b981',
              backgroundColor: 'rgba(16, 185, 129, 0.16)',
              borderWidth: 2.5,
              borderDash: [6, 4],
              tension: 0.25,
              pointRadius: 3
            }
          ]
        },
        options: makeBaseLineOptions('Input size (n)', 'Operations')
      });
      chartRegistry.push(bigOmegaChart);

      const updateOmega = () => {
        const c = parseFloat(omegaSlider.value);
        omegaCVal.textContent = c.toFixed(2).replace(/\.?0+$/, '');
        bigOmegaChart.data.datasets[1].label = `${c}·n² (Lower Bound c·g(n))`;
        bigOmegaChart.data.datasets[1].data = nVals.map((n) => c * n * n);
        bigOmegaChart.update();

        const n0 = computeOmegaN0(c);
        if (n0 === null) {
          omegaN0Badge.textContent = 'Invalid for large n!';
          omegaCaption.innerHTML =
            'When <code>c = 3</code>, <code>3n² - 6n + 10</code> eventually falls below <code>3n²</code> for <code>n &ge; 2</code>. Choose <code>c &lt; 3</code>.';
        } else {
          omegaN0Badge.textContent = `Valid from n₀ = ${n0}`;
          omegaCaption.innerHTML =
            `For every <code>n &ge; ${n0}</code>, <code>f(n)</code> remains permanently on or above the floor curve <code>${c}n²</code>.`;
        }
      };

      omegaSlider.addEventListener('input', updateOmega);
      updateOmega();
    }

    // 3c. Big Theta Chart: f(n) = 0.5n^2 - 3n sandwiched between c1*n^2 and c2*n^2
    const thetaCtx = document.getElementById('bigThetaChart');
    const c1Slider = document.getElementById('thetaC1Slider');
    const c2Slider = document.getElementById('thetaC2Slider');
    const c1ValEl = document.getElementById('thetaC1Val');
    const c2ValEl = document.getElementById('thetaC2Val');
    const thetaCaption = document.getElementById('bigThetaCaption');

    if (thetaCtx && c1Slider && c2Slider) {
      const nVals = Array.from({ length: 20 }, (_, i) => i + 1);
      const fVals = nVals.map((n) => Math.max(0, 0.5 * n * n - 3 * n));

      const c1Init = parseFloat(c1Slider.value);
      const c2Init = parseFloat(c2Slider.value);

      const bigThetaChart = new Chart(thetaCtx, {
        type: 'line',
        data: {
          labels: nVals,
          datasets: [
            {
              label: `c₂·n² = ${c2Init}n² (Upper)`,
              data: nVals.map((n) => c2Init * n * n),
              borderColor: '#38bdf8',
              borderWidth: 2,
              borderDash: [5, 4],
              tension: 0.25,
              pointRadius: 2
            },
            {
              label: 'f(n) = max(0, 0.5n² - 3n)',
              data: fVals,
              borderColor: '#a855f7',
              borderWidth: 3,
              tension: 0.25,
              pointRadius: 3
            },
            {
              label: `c₁·n² = ${c1Init}n² (Lower)`,
              data: nVals.map((n) => c1Init * n * n),
              borderColor: '#10b981',
              backgroundColor: 'rgba(168, 85, 247, 0.16)',
              borderWidth: 2,
              borderDash: [5, 4],
              fill: 0,
              tension: 0.25,
              pointRadius: 2
            }
          ]
        },
        options: makeBaseLineOptions('Input size (n)', 'Operations')
      });
      chartRegistry.push(bigThetaChart);

      const updateTheta = () => {
        const c1 = parseFloat(c1Slider.value);
        const c2 = parseFloat(c2Slider.value);
        c1ValEl.textContent = c1.toFixed(2);
        c2ValEl.textContent = c2.toFixed(2);

        bigThetaChart.data.datasets[0].label = `c₂·n² = ${c2.toFixed(2)}n² (Upper)`;
        bigThetaChart.data.datasets[0].data = nVals.map((n) => c2 * n * n);
        bigThetaChart.data.datasets[2].label = `c₁·n² = ${c1.toFixed(2)}n² (Lower)`;
        bigThetaChart.data.datasets[2].data = nVals.map((n) => c1 * n * n);
        bigThetaChart.update();

        // 0.5n^2 - 3n >= c1 n^2 => (0.5 - c1)n >= 3 => n0 = ceil(3 / (0.5 - c1))
        const n0 = Math.ceil(3 / (0.5 - c1));
        thetaCaption.innerHTML =
          `The shaded band spans <code>[${c1.toFixed(2)}n², ${c2.toFixed(2)}n²]</code>. For every <code>n &ge; ${n0}</code>, <code>f(n)</code> stays strictly inside this corridor.`;
      };

      c1Slider.addEventListener('input', updateTheta);
      c2Slider.addEventListener('input', updateTheta);
      updateTheta();
    }
  }

  // ------------------------------------------------------------------------
  // 4. Combined & 6 Individual Complexity Graphs
  // ------------------------------------------------------------------------
  function initComplexityGraphs() {
    if (typeof Chart === 'undefined') return;

    const specs = [
      {
        id: 'chartConst',
        label: 'O(1) — Constant',
        color: '#10b981',
        fn: () => 1,
        maxN: 20
      },
      {
        id: 'chartLog',
        label: 'O(log₂ n) — Logarithmic',
        color: '#38bdf8',
        fn: (n) => Math.log2(n),
        maxN: 32
      },
      {
        id: 'chartLinear',
        label: 'O(n) — Linear',
        color: '#6366f1',
        fn: (n) => n,
        maxN: 20
      },
      {
        id: 'chartNLogN',
        label: 'O(n log₂ n) — Linearithmic',
        color: '#a855f7',
        fn: (n) => n * Math.log2(n),
        maxN: 20
      },
      {
        id: 'chartQuad',
        label: 'O(n²) — Quadratic',
        color: '#f59e0b',
        fn: (n) => n * n,
        maxN: 20
      },
      {
        id: 'chartExp',
        label: 'O(2ⁿ) — Exponential',
        color: '#f43f5e',
        fn: (n) => Math.pow(2, n),
        maxN: 12
      }
    ];

    // Individual mini charts
    specs.forEach((spec) => {
      const canvas = document.getElementById(spec.id);
      if (!canvas) return;
      const labels = Array.from({ length: spec.maxN }, (_, i) => i + 1);
      const data = labels.map((n) => Number(spec.fn(n).toFixed(2)));
      const p = getThemePalette();

      const chart = new Chart(canvas, {
        type: 'line',
        data: {
          labels,
          datasets: [
            {
              label: spec.label,
              data,
              borderColor: spec.color,
              backgroundColor: `${spec.color}26`,
              borderWidth: 2.5,
              fill: true,
              tension: 0.25,
              pointRadius: 2
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              display: true,
              labels: { color: p.text, boxWidth: 10, font: { size: 11 } }
            }
          },
          scales: {
            x: {
              title: { display: true, text: 'Input size (n)', color: p.text, font: { size: 11 } },
              ticks: { color: p.muted, maxTicksLimit: 6 },
              grid: { color: p.grid }
            },
            y: {
              title: { display: true, text: 'Operations', color: p.text, font: { size: 11 } },
              ticks: { color: p.muted, maxTicksLimit: 5 },
              grid: { color: p.grid },
              beginAtZero: true,
              suggestedMax: spec.id === 'chartConst' ? 5 : undefined
            }
          }
        }
      });
      chartRegistry.push(chart);
    });

    // Combined Comparison Chart
    const combinedCanvas = document.getElementById('combinedChart');
    const linearBtn = document.getElementById('scaleLinearBtn');
    const logBtn = document.getElementById('scaleLogBtn');
    const maxNSelect = document.getElementById('combinedMaxN');
    const toggleInputs = Array.from(document.querySelectorAll('#curveToggleBar input[type="checkbox"]'));

    if (!combinedCanvas) return;

    let currentScale = 'linear';
    let currentMaxN = parseInt(maxNSelect?.value || '12', 10);

    function buildCombinedData(maxN, scaleMode) {
      const labels = Array.from({ length: maxN }, (_, i) => i + 1);
      return {
        labels,
        datasets: specs.map((s, idx) => ({
          label: s.label,
          data: labels.map((n) => {
            const val = s.fn(n);
            if (scaleMode === 'logarithmic' && val <= 0) return null;
            return Number(val.toFixed(2));
          }),
          borderColor: s.color,
          backgroundColor: s.color,
          borderWidth: 2.5,
          tension: 0.25,
          pointRadius: maxN <= 16 ? 3 : 1.5,
          hidden: toggleInputs[idx] ? !toggleInputs[idx].checked : false
        }))
      };
    }

    const p = getThemePalette();
    const combinedChart = new Chart(combinedCanvas, {
      type: 'line',
      data: buildCombinedData(currentMaxN, currentScale),
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'top',
            labels: { color: p.text, usePointStyle: true }
          },
          tooltip: {
            callbacks: {
              label(ctx) {
                const v = ctx.parsed.y;
                if (v === null || v === undefined) return `${ctx.dataset.label}: 0`;
                return `${ctx.dataset.label}: ${v.toLocaleString()}`;
              }
            }
          }
        },
        scales: {
          x: {
            title: { display: true, text: 'Input size (n)', color: p.text },
            ticks: { color: p.muted },
            grid: { color: p.grid }
          },
          y: {
            type: 'linear',
            title: { display: true, text: 'Operations f(n)', color: p.text },
            ticks: { color: p.muted },
            grid: { color: p.grid },
            beginAtZero: true
          }
        }
      }
    });
    chartRegistry.push(combinedChart);

    function syncCombinedChart() {
      const fresh = buildCombinedData(currentMaxN, currentScale);
      combinedChart.data.labels = fresh.labels;
      combinedChart.data.datasets.forEach((ds, idx) => {
        ds.data = fresh.datasets[idx].data;
        ds.pointRadius = fresh.datasets[idx].pointRadius;
        ds.hidden = toggleInputs[idx] ? !toggleInputs[idx].checked : false;
      });
      combinedChart.options.scales.y.type = currentScale;
      combinedChart.options.scales.y.beginAtZero = currentScale === 'linear';
      combinedChart.options.scales.y.min = currentScale === 'logarithmic' ? 0.5 : undefined;
      combinedChart.update();
    }

    if (linearBtn && logBtn) {
      linearBtn.addEventListener('click', () => {
        currentScale = 'linear';
        linearBtn.classList.add('active');
        logBtn.classList.remove('active');
        syncCombinedChart();
      });
      logBtn.addEventListener('click', () => {
        currentScale = 'logarithmic';
        logBtn.classList.add('active');
        linearBtn.classList.remove('active');
        syncCombinedChart();
      });
    }

    if (maxNSelect) {
      maxNSelect.addEventListener('change', () => {
        currentMaxN = parseInt(maxNSelect.value, 10);
        syncCombinedChart();
      });
    }

    toggleInputs.forEach((cb, idx) => {
      cb.addEventListener('change', () => {
        combinedChart.setDatasetVisibility(idx, cb.checked);
        combinedChart.update();
      });
    });
  }

  // ------------------------------------------------------------------------
  // 5. Practical Examples (Code Tabs + Step-by-Step Analysis + Live Trace)
  // ------------------------------------------------------------------------
  const ALGORITHMS = {
    'linear-search': {
      title: 'Linear Search',
      filename: 'linear_search.js',
      summary: 'Sequentially scans an unsorted array from index 0 to n - 1 until the target element is found or the array ends.',
      code: `function linearSearch(arr, target) {
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] === target) {
      return i; // Found at index i
    }
  }
  return -1;    // Not present in array
}`,
      bounds: [
        { label: 'Best-Case Tight Bound', value: 'Θ(1)' },
        { label: 'Worst-Case Tight Bound', value: 'Θ(n)' },
        { label: 'Universal Bounds (All Inputs)', value: 'O(n) & Ω(1)' },
        { label: 'Auxiliary Space', value: 'Θ(1)' }
      ],
      steps: [
        'Loop initialization (let i = 0) takes constant time O(1).',
        'Best case: Target is at arr[0] → loop runs 1 iteration → Θ(1) comparisons.',
        'Average case (uniform random target present): expected (n + 1) / 2 iterations → Θ(n).',
        'Worst case: Target is at arr[n - 1] or absent → loop runs n iterations → Θ(n).',
        'Across all inputs, T(n) is bounded above by O(n) and below by Ω(1); no single Θ applies universally.'
      ],
      trace(n) {
        return {
          best: '1 comparison',
          avg: `${Math.round((n + 1) / 2)} comparisons`,
          worst: `${n} comparisons`
        };
      }
    },
    'binary-search': {
      title: 'Binary Search (Iterative)',
      filename: 'binary_search.js',
      summary: 'Repeatedly halves a sorted search interval [low, high] by comparing the middle element with the target.',
      code: `function binarySearch(sortedArr, target) {
  let low = 0, high = sortedArr.length - 1;
  while (low <= high) {
    const mid = low + Math.floor((high - low) / 2);
    if (sortedArr[mid] === target) return mid;
    if (sortedArr[mid] < target) low = mid + 1;
    else high = mid - 1;
  }
  return -1;
}`,
      bounds: [
        { label: 'Best-Case Tight Bound', value: 'Θ(1)' },
        { label: 'Worst-Case Tight Bound', value: 'Θ(log n)' },
        { label: 'Universal Bounds (All Inputs)', value: 'O(log n) & Ω(1)' },
        { label: 'Auxiliary Space (Iterative)', value: 'Θ(1)' }
      ],
      steps: [
        'Each iteration reduces the active interval size from n to at most ⌊n / 2⌋.',
        'Best case: Target equals the initial middle element → 1 comparison → Θ(1).',
        'Worst case: Interval shrinks n → n/2 → n/4 → ... → 1 after k steps where 2ᵏ ≈ n, so k = ⌊log₂ n⌋ + 1 → Θ(log n).',
        'Iterative version uses only 3 pointer variables (low, high, mid) → Θ(1) auxiliary space (recursive version uses Θ(log n) stack space).'
      ],
      trace(n) {
        const worst = Math.floor(Math.log2(n)) + 1;
        const avg = Math.max(1, Math.round(Math.log2(n)));
        return {
          best: '1 comparison',
          avg: `~${avg} comparisons`,
          worst: `${worst} comparisons`
        };
      }
    },
    'bubble-sort': {
      title: 'Bubble Sort (Optimized Early-Exit)',
      filename: 'bubble_sort.js',
      summary: 'Repeatedly compares adjacent elements and swaps out-of-order pairs. With a swapped flag, it terminates early if a pass makes zero swaps.',
      code: `function bubbleSort(arr) {
  const n = arr.length;
  for (let i = 0; i < n - 1; i++) {
    let swapped = false;
    for (let j = 0; j < n - 1 - i; j++) {
      if (arr[j] > arr[j + 1]) {
        [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
        swapped = true;
      }
    }
    if (!swapped) break; // Already sorted!
  }
  return arr;
}`,
      bounds: [
        { label: 'Best-Case (Early Exit)', value: 'Θ(n)' },
        { label: 'Worst-Case Tight Bound', value: 'Θ(n²)' },
        { label: 'Universal Bounds (All Inputs)', value: 'O(n²) & Ω(n)' },
        { label: 'Auxiliary Space (In-Place)', value: 'Θ(1)' }
      ],
      steps: [
        'Pass i performs (n - 1 - i) adjacent comparisons.',
        'Best case (already sorted array): first pass runs (n - 1) comparisons with swapped = false and breaks → Θ(n).',
        'Worst case (reverse sorted): total comparisons = Σᵢ₌₀ⁿ⁻² (n - 1 - i) = n(n - 1) / 2 → Θ(n²).',
        'Without the early-exit flag, Bubble Sort always performs n(n - 1)/2 comparisons, making even its best case Θ(n²).'
      ],
      trace(n) {
        const best = n - 1;
        const worst = (n * (n - 1)) / 2;
        const avg = Math.round(worst * 0.75);
        return {
          best: `${best} comparisons`,
          avg: `~${avg.toLocaleString()} ops`,
          worst: `${worst.toLocaleString()} comparisons`
        };
      }
    },
    'merge-sort': {
      title: 'Merge Sort (Divide & Conquer)',
      filename: 'merge_sort.js',
      summary: 'Recursively splits the array in half, sorts each half, and merges two sorted halves in linear time.',
      code: `function mergeSort(arr) {
  if (arr.length <= 1) return arr;
  const mid = Math.floor(arr.length / 2);
  const left = mergeSort(arr.slice(0, mid));
  const right = mergeSort(arr.slice(mid));
  return merge(left, right); // Linear Θ(n) merge
}

function merge(left, right) {
  const res = [];
  let i = 0, j = 0;
  while (i < left.length && j < right.length) {
    res.push(left[i] <= right[j] ? left[i++] : right[j++]);
  }
  return res.concat(left.slice(i), right.slice(j));
}`,
      bounds: [
        { label: 'Best-Case Tight Bound', value: 'Θ(n log n)' },
        { label: 'Worst-Case Tight Bound', value: 'Θ(n log n)' },
        { label: 'Universal Tight Bound', value: 'Θ(n log n)' },
        { label: 'Auxiliary Space', value: 'Θ(n)' }
      ],
      steps: [
        'Recurrence relation: T(n) = 2T(n / 2) + Θ(n) for every input ordering.',
        'Recursion tree has height log₂(n); every level performs Θ(n) total work during merge().',
        'By Master Theorem (Case 2: a = 2, b = 2, f(n) = Θ(n) = Θ(n^(log₂ 2))): T(n) = Θ(n log n).',
        'Because both best and worst cases are Θ(n log n), Merge Sort has a universal tight bound Θ(n log n) and matches the Ω(n log n) comparison sorting lower bound.'
      ],
      trace(n) {
        const ops = Math.round(n * Math.log2(n));
        return {
          best: `~${ops.toLocaleString()} ops`,
          avg: `~${ops.toLocaleString()} ops`,
          worst: `~${ops.toLocaleString()} ops`
        };
      }
    }
  };

  function initExamples() {
    const tabs = Array.from(document.querySelectorAll('.algo-tab'));
    const titleEl = document.getElementById('algoTitle');
    const filenameEl = document.getElementById('algoFilename');
    const summaryEl = document.getElementById('algoSummary');
    const codeEl = document.getElementById('algoCodeBlock');
    const boundsGrid = document.getElementById('algoBoundsGrid');
    const stepsList = document.getElementById('algoStepsList');
    const copyBtn = document.getElementById('copyCodeBtn');

    const traceSlider = document.getElementById('traceNSlider');
    const traceNDisplay = document.getElementById('traceNDisplay');
    const runTraceBtn = document.getElementById('runTraceBtn');
    const traceResults = document.getElementById('traceResults');

    let activeAlgoKey = 'linear-search';

    function renderTrace() {
      const n = parseInt(traceSlider.value, 10);
      traceNDisplay.textContent = n;
      const res = ALGORITHMS[activeAlgoKey].trace(n);
      traceResults.innerHTML = `
        <div class="trace-metric"><span>Best Case</span><strong>${res.best}</strong></div>
        <div class="trace-metric"><span>Average Case</span><strong>${res.avg}</strong></div>
        <div class="trace-metric"><span>Worst Case</span><strong>${res.worst}</strong></div>
      `;
    }

    function renderAlgo(key) {
      activeAlgoKey = key;
      const algo = ALGORITHMS[key];
      titleEl.textContent = algo.title;
      filenameEl.textContent = algo.filename;
      summaryEl.textContent = algo.summary;
      codeEl.textContent = algo.code;

      boundsGrid.innerHTML = algo.bounds
        .map(
          (b) => `
          <div class="bound-item">
            <span>${b.label}</span>
            <strong>${b.value}</strong>
          </div>`
        )
        .join('');

      stepsList.innerHTML = algo.steps.map((s) => `<li>${s}</li>`).join('');
      renderTrace();
    }

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        tabs.forEach((t) => {
          t.classList.remove('active');
          t.setAttribute('aria-selected', 'false');
        });
        tab.classList.add('active');
        tab.setAttribute('aria-selected', 'true');
        renderAlgo(tab.dataset.algo);
      });
    });

    if (traceSlider) {
      traceSlider.addEventListener('input', renderTrace);
    }
    if (runTraceBtn) {
      runTraceBtn.addEventListener('click', renderTrace);
    }
    if (copyBtn) {
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(ALGORITHMS[activeAlgoKey].code);
          copyBtn.textContent = 'Copied!';
          setTimeout(() => {
            copyBtn.textContent = 'Copy Code';
          }, 1600);
        } catch {
          copyBtn.textContent = 'Copy Failed';
          setTimeout(() => {
            copyBtn.textContent = 'Copy Code';
          }, 1600);
        }
      });
    }

    renderAlgo(activeAlgoKey);
  }

  // ------------------------------------------------------------------------
  // 6. Interactive Growth Simulator
  // ------------------------------------------------------------------------
  function formatBigIntOps(bigVal) {
    const s = bigVal.toString();
    if (s.length <= 9) return Number(s).toLocaleString();
    const lead = `${s[0]}.${s.slice(1, 3)}`;
    return `${lead} × 10^${s.length - 1}`;
  }

  function formatOps(val) {
    if (typeof val === 'bigint') return formatBigIntOps(val);
    if (!Number.isFinite(val)) return '∞';
    if (val >= 1e9) return val.toExponential(2).replace('e+', ' × 10^');
    if (Number.isInteger(val)) return val.toLocaleString();
    return val.toFixed(2);
  }

  function formatEstimatedTime(ops) {
    // 10^9 ops/sec => seconds = ops / 1e9
    let seconds;
    if (typeof ops === 'bigint') {
      if (ops > 100000000000000000000000000n) {
        const exp = ops.toString().length - 1 - 9 - 7; // approx years (~3.15e7 s/yr)
        return `~10^${Math.max(1, exp)} years`;
      }
      seconds = Number(ops) / 1e9;
    } else {
      seconds = ops / 1e9;
    }

    if (seconds < 1e-6) return `${(seconds * 1e9).toFixed(1)} ns`;
    if (seconds < 1e-3) return `${(seconds * 1e6).toFixed(2)} µs`;
    if (seconds < 1) return `${(seconds * 1e3).toFixed(2)} ms`;
    if (seconds < 60) return `${seconds.toFixed(2)} sec`;
    if (seconds < 3600) return `${(seconds / 60).toFixed(1)} min`;
    if (seconds < 86400) return `${(seconds / 3600).toFixed(1)} hrs`;
    const days = seconds / 86400;
    if (days < 365) return `${days.toFixed(1)} days`;
    const years = days / 365.25;
    if (years < 1e6) return `${years.toFixed(1)} years`;
    return `${years.toExponential(2)} years`;
  }

  function initSimulator() {
    const slider = document.getElementById('simNSlider');
    const numInput = document.getElementById('simNInput');
    const currentNLabel = document.getElementById('simCurrentNLabel');
    const tableBody = document.getElementById('simTableBody');
    const insightEl = document.getElementById('simInsight');
    const scaleLogBtn = document.getElementById('simScaleLog');
    const scaleLinearBtn = document.getElementById('simScaleLinear');
    const includeExpCheckbox = document.getElementById('simIncludeExp');
    const presetBtns = Array.from(document.querySelectorAll('.preset-btn'));
    const simCanvas = document.getElementById('simulatorChart');

    if (!slider || !numInput || !tableBody) return;

    let simScale = 'logarithmic';
    let simChart = null;

    const simSeriesMeta = [
      { label: 'O(1)', color: '#10b981', calc: () => 1 },
      { label: 'O(log₂ n)', color: '#38bdf8', calc: (n) => Math.log2(n) },
      { label: 'O(n)', color: '#6366f1', calc: (n) => n },
      { label: 'O(n log₂ n)', color: '#a855f7', calc: (n) => n * Math.log2(n) },
      { label: 'O(n²)', color: '#f59e0b', calc: (n) => n * n },
      { label: 'O(2ⁿ)', color: '#f43f5e', calc: (n) => (n <= 50 ? Math.pow(2, n) : BigInt(2) ** BigInt(n)) }
    ];

    function buildSamplePoints(n) {
      if (n <= 20) return Array.from({ length: n }, (_, i) => i + 1);
      const pts = new Set([1]);
      for (let i = 1; i <= 18; i++) {
        pts.add(Math.max(1, Math.round((i * n) / 18)));
      }
      pts.add(n);
      return Array.from(pts).sort((a, b) => a - b);
    }

    function createOrUpdateSimChart(n) {
      if (typeof Chart === 'undefined' || !simCanvas) return;
      const includeExp = includeExpCheckbox ? includeExpCheckbox.checked : true;
      const pts = buildSamplePoints(n);
      const activeMeta = includeExp ? simSeriesMeta : simSeriesMeta.slice(0, 5);

      const datasets = activeMeta.map((m) => ({
        label: m.label,
        data: pts.map((x) => {
          const val = m.calc(x);
          const num = typeof val === 'bigint' ? Number(val) : val;
          if (simScale === 'logarithmic' && num <= 0) return null;
          return num;
        }),
        borderColor: m.color,
        backgroundColor: m.color,
        borderWidth: 2.5,
        tension: 0.25,
        pointRadius: 2.5
      }));

      if (!simChart) {
        const p = getThemePalette();
        simChart = new Chart(simCanvas, {
          type: 'line',
          data: { labels: pts, datasets },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
              legend: { position: 'top', labels: { color: p.text, usePointStyle: true } },
              tooltip: {
                callbacks: {
                  label(ctx) {
                    const y = ctx.parsed.y;
                    if (y === null || y === undefined) return `${ctx.dataset.label}: 0`;
                    return `${ctx.dataset.label}: ${y >= 1e9 ? y.toExponential(2) : y.toLocaleString()}`;
                  }
                }
              }
            },
            scales: {
              x: {
                title: { display: true, text: 'Input size (n)', color: p.text },
                ticks: { color: p.muted },
                grid: { color: p.grid }
              },
              y: {
                type: simScale,
                min: simScale === 'logarithmic' ? 0.5 : 0,
                title: { display: true, text: 'Operations', color: p.text },
                ticks: { color: p.muted },
                grid: { color: p.grid }
              }
            }
          }
        });
        chartRegistry.push(simChart);
      } else {
        simChart.data.labels = pts;
        simChart.data.datasets = datasets;
        simChart.options.scales.y.type = simScale;
        simChart.options.scales.y.min = simScale === 'logarithmic' ? 0.5 : 0;
        simChart.update();
      }
    }

    function updateSimulator(rawVal) {
      const n = Math.min(100, Math.max(1, parseInt(rawVal, 10) || 1));
      slider.value = n;
      numInput.value = n;
      currentNLabel.textContent = n;

      tableBody.innerHTML = simSeriesMeta
        .map((m) => {
          const ops = m.calc(n);
          return `
            <tr>
              <td><strong style="color:${m.color}">${m.label}</strong></td>
              <td>${formatOps(ops)}</td>
              <td>${formatEstimatedTime(ops)}</td>
            </tr>
          `;
        })
        .join('');

      const nLogN = Math.round(n * Math.log2(n));
      const nSq = n * n;
      const ratio = n > 1 ? (nSq / Math.max(1, nLogN)).toFixed(1) : '1.0';
      insightEl.innerHTML =
        `At <code>n = ${n}</code>, <code>O(n²)</code> already performs <strong>${ratio}&times;</strong> more operations than <code>O(n log₂ n)</code>, while <code>O(2ⁿ)</code> requires <strong>${formatOps(simSeriesMeta[5].calc(n))}</strong> operations!`;

      createOrUpdateSimChart(n);
    }

    slider.addEventListener('input', () => updateSimulator(slider.value));
    numInput.addEventListener('change', () => updateSimulator(numInput.value));
    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => updateSimulator(btn.dataset.n));
    });

    if (scaleLogBtn && scaleLinearBtn) {
      scaleLogBtn.addEventListener('click', () => {
        simScale = 'logarithmic';
        scaleLogBtn.classList.add('active');
        scaleLinearBtn.classList.remove('active');
        createOrUpdateSimChart(parseInt(slider.value, 10));
      });
      scaleLinearBtn.addEventListener('click', () => {
        simScale = 'linear';
        scaleLinearBtn.classList.add('active');
        scaleLogBtn.classList.remove('active');
        createOrUpdateSimChart(parseInt(slider.value, 10));
      });
    }

    if (includeExpCheckbox) {
      includeExpCheckbox.addEventListener('change', () => {
        createOrUpdateSimChart(parseInt(slider.value, 10));
      });
    }

    updateSimulator(slider.value);
  }

  // ------------------------------------------------------------------------
  // 7. Interactive 12-Question MCQ Quiz
  // ------------------------------------------------------------------------
  const QUIZ_QUESTIONS = [
    {
      question: 'Which statement accurately defines f(n) = O(g(n))?',
      options: [
        'There exist c > 0 and n₀ ≥ 0 such that 0 ≤ f(n) ≤ c·g(n) for all n ≥ n₀.',
        'There exist c > 0 and n₀ ≥ 0 such that f(n) ≥ c·g(n) for all n ≥ n₀.',
        'Big O always means the worst-case running time of an algorithm.',
        'f(n) equals g(n) for all values of n.'
      ],
      correct: 0,
      explanation: 'Big O defines an asymptotic upper bound: c·g(n) bounds f(n) from above for all sufficiently large n ≥ n₀. It is not synonymous with worst-case complexity.'
    },
    {
      question: 'Which statement about algorithm case analysis and asymptotic notations is TRUE?',
      options: [
        'Big O is only for worst case, Big Ω is only for best case, and Big Θ is only for average case.',
        'You can express a worst-case running time using Ω or Θ, and a best-case running time using O.',
        'An algorithm cannot have a Big Ω bound if it has a Big O bound.',
        'Best-case complexity always equals Big Θ.'
      ],
      correct: 1,
      explanation: 'Case analysis (best/average/worst) specifies WHICH input distribution is measured, whereas O, Ω, and Θ specify HOW TIGHTLY that cost function is bounded.'
    },
    {
      question: 'If f(n) = 5n² + 20n + 100, which of the following statements is FALSE?',
      options: [
        'f(n) = O(n²)',
        'f(n) = Ω(n²)',
        'f(n) = Θ(n²)',
        'f(n) = Θ(n³)'
      ],
      correct: 3,
      explanation: '5n² + 20n + 100 = O(n³) is true (upper bound), but it is NOT Ω(n³), so it cannot be Θ(n³). Its tight bound is Θ(n²).'
    },
    {
      question: 'When does f(n) = Θ(g(n)) hold?',
      options: [
        'Only when f(n) = O(g(n))',
        'Only when f(n) = Ω(g(n))',
        'When both f(n) = O(g(n)) AND f(n) = Ω(g(n)) hold',
        'When lim(n→∞) f(n)/g(n) = 0'
      ],
      correct: 2,
      explanation: 'Big Theta is the intersection of Big O and Big Omega: f(n) is sandwiched between c₁·g(n) and c₂·g(n) for n ≥ n₀. If the limit is 0, f(n) = o(g(n)), not Θ(g(n)).'
    },
    {
      question: 'Why is the comparison-based sorting lower bound written as Ω(n log n)?',
      options: [
        'Because Merge Sort takes Ω(n log n) space.',
        'Because any comparison-based sorting algorithm must perform at least c·n log n comparisons in the worst case.',
        'Because Bubble Sort always finishes in Ω(n log n) time.',
        'Because Big Ω represents the average case of all sorting algorithms.'
      ],
      correct: 1,
      explanation: 'Using a binary decision tree with n! leaves, the worst-case height is at least log₂(n!) = Ω(n log n), proving no comparison sort can beat n log n asymptotically in the worst case.'
    },
    {
      question: 'What are the universal bounds (across ALL inputs) for Linear Search on an array of size n?',
      options: [
        'Θ(n)',
        'Θ(1)',
        'O(n) and Ω(1)',
        'O(log n) and Ω(1)'
      ],
      correct: 2,
      explanation: 'Across all possible inputs, Linear Search takes at most O(n) time (worst case) and at least Ω(1) time (target at index 0). Since O(n) and Ω(1) do not match, there is no single Θ across all inputs.'
    },
    {
      question: 'Order the following complexity classes from SLOWEST growing (most efficient) to FASTEST growing:',
      options: [
        'O(1) < O(n) < O(log n) < O(n log n) < O(n²) < O(2ⁿ)',
        'O(1) < O(log n) < O(n) < O(n log n) < O(n²) < O(2ⁿ)',
        'O(log n) < O(1) < O(n) < O(n²) < O(n log n) < O(2ⁿ)',
        'O(1) < O(log n) < O(n log n) < O(n) < O(2ⁿ) < O(n²)'
      ],
      correct: 1,
      explanation: 'Constant < Logarithmic < Linear < Linearithmic < Quadratic < Exponential is the canonical asymptotic growth hierarchy.'
    },
    {
      question: 'For Merge Sort on an array of n elements, what is its tight time bound and auxiliary space complexity?',
      options: [
        'Time: Θ(n log n), Auxiliary Space: Θ(n)',
        'Time: Θ(n²), Auxiliary Space: Θ(1)',
        'Time: Θ(n log n), Auxiliary Space: Θ(1)',
        'Time: Θ(n), Auxiliary Space: Θ(log n)'
      ],
      correct: 0,
      explanation: 'Merge Sort satisfies T(n) = 2T(n/2) + Θ(n) for every input, giving Θ(n log n) time, and standard array merging requires Θ(n) temporary auxiliary space.'
    },
    {
      question: 'In Binary Search, if you double the sorted array size from 1,000,000 to 2,000,000 elements, how many additional worst-case comparisons are needed?',
      options: [
        '1,000,000 more comparisons',
        'Double the comparisons (~40)',
        'Just 1 more comparison',
        '√2 times more comparisons'
      ],
      correct: 2,
      explanation: 'Because Binary Search runs in O(log₂ n), doubling n increases log₂(2n) = log₂(n) + 1 by exactly 1 step!'
    },
    {
      question: 'For Bubble Sort with an early-exit swapped flag, what is the best-case tight bound when given an already sorted array?',
      options: [
        'Θ(1)',
        'Θ(log n)',
        'Θ(n)',
        'Θ(n²)'
      ],
      correct: 2,
      explanation: 'On an already sorted array, the inner loop performs n - 1 comparisons in the first pass, observes swapped === false, and terminates immediately in Θ(n) time.'
    },
    {
      question: 'Suppose lim(n→∞) f(n) / g(n) = 7. Which statement is guaranteed to be TRUE?',
      options: [
        'f(n) = Θ(g(n))',
        'f(n) = O(g(n)) only, not Ω(g(n))',
        'f(n) = Ω(g(n)) only, not O(g(n))',
        'f(n) grows strictly faster than g(n)'
      ],
      correct: 0,
      explanation: 'Since the limit is a finite strictly positive constant (0 < 7 < ∞), both f(n) = O(g(n)) and f(n) = Ω(g(n)) hold, which implies f(n) = Θ(g(n)).'
    },
    {
      question: 'A database table with 100 million rows switches a WHERE query from a full table scan to a B+ Tree index. Asymptotically, how does lookup I/O improve?',
      options: [
        'From Θ(n²) to Θ(n)',
        'From Θ(n) to Θ(log n)',
        'From Θ(2ⁿ) to Θ(n²)',
        'From Θ(n log n) to Θ(n)'
      ],
      correct: 1,
      explanation: 'A full table scan checks rows sequentially in Θ(n), whereas a balanced B+ Tree index locates records in Θ(log n) height.'
    }
  ];

  function initQuiz() {
    const qText = document.getElementById('quizQuestionText');
    const optionsList = document.getElementById('quizOptionsList');
    const feedbackBox = document.getElementById('quizFeedbackBox');
    const feedbackTitle = document.getElementById('quizFeedbackTitle');
    const feedbackExplain = document.getElementById('quizFeedbackExplain');
    const nextBtn = document.getElementById('quizNextBtn');
    const restartInlineBtn = document.getElementById('quizRestartInlineBtn');
    const restartFinalBtn = document.getElementById('quizRestartFinalBtn');

    const progressLabel = document.getElementById('quizProgressLabel');
    const progressFill = document.getElementById('quizProgressFill');
    const scoreLive = document.getElementById('quizScoreLive');
    const totalLive = document.getElementById('quizTotalLive');

    const questionArea = document.getElementById('quizQuestionArea');
    const summaryArea = document.getElementById('quizSummaryArea');
    const summaryBadge = document.getElementById('quizSummaryBadge');
    const summaryHeading = document.getElementById('quizSummaryHeading');
    const summaryMsg = document.getElementById('quizSummaryMessage');
    const correctCountEl = document.getElementById('summaryCorrectCount');
    const wrongCountEl = document.getElementById('summaryWrongCount');
    const percentEl = document.getElementById('summaryPercent');

    if (!qText || !optionsList) return;

    const letters = ['A', 'B', 'C', 'D'];
    let currentIndex = 0;
    let score = 0;
    let answered = false;

    totalLive.textContent = QUIZ_QUESTIONS.length;

    function renderQuestion() {
      answered = false;
      const item = QUIZ_QUESTIONS[currentIndex];
      progressLabel.textContent = `Question ${currentIndex + 1} of ${QUIZ_QUESTIONS.length}`;
      progressFill.style.width = `${((currentIndex + 1) / QUIZ_QUESTIONS.length) * 100}%`;
      scoreLive.textContent = score;
      qText.textContent = `${currentIndex + 1}. ${item.question}`;

      feedbackBox.classList.add('hidden');
      feedbackBox.classList.remove('is-correct', 'is-wrong');
      nextBtn.disabled = true;
      nextBtn.textContent =
        currentIndex === QUIZ_QUESTIONS.length - 1 ? 'Finish & View Score →' : 'Next Question →';

      optionsList.innerHTML = item.options
        .map(
          (opt, idx) => `
          <button type="button" class="quiz-option-btn" data-index="${idx}">
            <span class="opt-letter">${letters[idx]}</span>
            <span>${opt}</span>
          </button>
        `
        )
        .join('');

      const btns = Array.from(optionsList.querySelectorAll('.quiz-option-btn'));
      btns.forEach((btn) => {
        btn.addEventListener('click', () => handleAnswer(parseInt(btn.dataset.index, 10), btns));
      });
    }

    function handleAnswer(selectedIdx, btns) {
      if (answered) return;
      answered = true;
      const item = QUIZ_QUESTIONS[currentIndex];
      const isCorrect = selectedIdx === item.correct;

      if (isCorrect) score++;
      scoreLive.textContent = score;

      btns.forEach((btn, idx) => {
        btn.disabled = true;
        if (idx === item.correct) btn.classList.add('correct');
        else if (idx === selectedIdx) btn.classList.add('wrong');
      });

      feedbackBox.classList.remove('hidden');
      feedbackBox.classList.add(isCorrect ? 'is-correct' : 'is-wrong');
      feedbackTitle.textContent = isCorrect ? 'Correct!' : `Incorrect — Answer is ${letters[item.correct]}`;
      feedbackExplain.textContent = item.explanation;
      nextBtn.disabled = false;
    }

    function showSummary() {
      questionArea.classList.add('hidden');
      summaryArea.classList.remove('hidden');

      const total = QUIZ_QUESTIONS.length;
      const wrong = total - score;
      const pct = Math.round((score / total) * 100);

      correctCountEl.textContent = score;
      wrongCountEl.textContent = wrong;
      percentEl.textContent = `${pct}%`;

      if (pct >= 85) {
        summaryBadge.textContent = 'Asymptotic Mastery!';
        summaryHeading.textContent = 'Outstanding Performance';
        summaryMsg.textContent = 'You have a rock-solid grasp of Big O, Big Ω, Big Θ, and algorithm case analysis.';
      } else if (pct >= 60) {
        summaryBadge.textContent = 'Solid Foundation';
        summaryHeading.textContent = 'Good Progress!';
        summaryMsg.textContent = 'Review the Comparison Table and Bound Visualizers to sharpen the formal definitions.';
      } else {
        summaryBadge.textContent = 'Keep Practicing';
        summaryHeading.textContent = 'Review & Try Again';
        summaryMsg.textContent = 'Revisit the Introduction and Notation sections, especially the case vs. bound distinction, then retake the quiz.';
      }
    }

    function restartQuiz() {
      currentIndex = 0;
      score = 0;
      summaryArea.classList.add('hidden');
      questionArea.classList.remove('hidden');
      renderQuestion();
    }

    nextBtn.addEventListener('click', () => {
      if (currentIndex < QUIZ_QUESTIONS.length - 1) {
        currentIndex++;
        renderQuestion();
      } else {
        showSummary();
      }
    });

    restartInlineBtn.addEventListener('click', restartQuiz);
    restartFinalBtn.addEventListener('click', restartQuiz);

    renderQuestion();
  }

  // ------------------------------------------------------------------------
  // 8. Boot Application
  // ------------------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    initNavigation();
    initBoundCharts();
    initComplexityGraphs();
    initExamples();
    initSimulator();
    initQuiz();

    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        chartRegistry.forEach((chart) => {
          if (chart && typeof chart.resize === 'function') {
            chart.resize();
          }
        });
      }, 120);
    });
  });
})();
