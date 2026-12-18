/* assets/js/brand-comparison.js — Page 12: brand comparison. */
(function () {
    'use strict';

    let bcTfidfData = {};
    let bcNerData = {};
    let bcStrategyData = {};
    let bcTrendData = {};
    let bcAvailableBrands = [];
    let bcTrendChart = null;

    const IDS = {
        loading: 'bc-loading', error: 'bc-error',
        noData: 'bc-no-data', content: 'bc-content'
    };

    function bcShowLoading() { UI.setPageState(IDS, 'loading'); }
    function bcShowError(message) {
        const el = document.getElementById('bc-error-text');
        if (el) el.textContent = message;
        UI.setPageState(IDS, 'error');
    }
    function bcShowNoData() { UI.setPageState(IDS, 'noData'); }
    function bcShowContent() { UI.setPageState(IDS, 'content'); }

    async function fetchBrandComparisonData() {
        const { data, error } = await supabaseClient
            .from('analysis_results')
            .select('*')
            .in('analysis_type', [
                'brand_comparison_tfidf', 'brand_comparison_ner',
                'brand_comparison_strategy', 'brand_comparison_trends'
            ])
            .order('computed_at', { ascending: false });
        if (error) throw error;

        const grouped = {};
        for (const row of data) {
            if (!grouped[row.analysis_type]) grouped[row.analysis_type] = JSON.parse(row.results);
        }
        return grouped;
    }

    function bcPopulateBrandDropdowns() {
        const selectA = document.getElementById('bc-brand-a');
        const selectB = document.getElementById('bc-brand-b');
        selectA.innerHTML = '<option value="">-- Select Brand --</option>';
        selectB.innerHTML = '<option value="">-- Select Brand --</option>';

        bcAvailableBrands.forEach(function (brand) {
            const optA = document.createElement('option');
            optA.value = brand;
            optA.textContent = brand;
            selectA.appendChild(optA);

            const optB = document.createElement('option');
            optB.value = brand;
            optB.textContent = brand;
            selectB.appendChild(optB);
        });
    }

    function calculateJaccardSimilarity(setA, setB) {
        const normalizedA = new Set(setA.map(function (k) { return k.toLowerCase().trim(); }));
        const normalizedB = new Set(setB.map(function (k) { return k.toLowerCase().trim(); }));
        const intersection = [...normalizedA].filter(function (x) { return normalizedB.has(x); });
        const union = new Set([...normalizedA, ...normalizedB]);
        if (union.size === 0) return 0;
        return intersection.length / union.size;
    }

    function getKeywordOverlap(keywordsA, keywordsB) {
        const normalizedA = keywordsA.map(function (k) { return { original: k, normalized: k.toLowerCase().trim() }; });
        const normalizedB = keywordsB.map(function (k) { return { original: k, normalized: k.toLowerCase().trim() }; });
        const setA = new Set(normalizedA.map(function (k) { return k.normalized; }));
        const setB = new Set(normalizedB.map(function (k) { return k.normalized; }));

        return {
            shared: [...setA].filter(function (x) { return setB.has(x); }),
            uniqueA: [...setA].filter(function (x) { return !setB.has(x); }),
            uniqueB: [...setB].filter(function (x) { return !setA.has(x); })
        };
    }

    function bcRenderJaccard(brandA, brandB, keywordsA, keywordsB) {
        const section = document.getElementById('bc-jaccard-venn-section');
        if (section) section.classList.remove('hidden');

        const overlap = getKeywordOverlap(keywordsA, keywordsB);
        const jaccard = calculateJaccardSimilarity(keywordsA, keywordsB);
        const jaccardPct = (jaccard * 100).toFixed(1);

        const valueEl = document.getElementById('bc-jaccard-value');
        if (valueEl) valueEl.textContent = jaccardPct + '%';

        let interpretation = '';
        let cardClass = '';
        if (jaccard >= 0.7) {
            interpretation = 'Very high overlap — brands target similar search terms';
            cardClass = 'danger';
        } else if (jaccard >= 0.4) {
            interpretation = 'Moderate overlap — some shared keyword territory';
            cardClass = 'warning';
        } else if (jaccard >= 0.2) {
            interpretation = 'Low overlap — mostly distinct keyword strategies';
            cardClass = 'info';
        } else {
            interpretation = 'Minimal overlap — brands occupy different search spaces';
            cardClass = 'success';
        }

        const jaccardCard = document.getElementById('bc-jaccard-card');
        if (jaccardCard) jaccardCard.className = 'stat-card ' + cardClass;

        const interpEl = document.getElementById('bc-jaccard-interpretation');
        if (interpEl) interpEl.textContent = interpretation;

        const setText = function (id, value) {
            const el = document.getElementById(id);
            if (el) el.textContent = value;
        };
        setText('bc-shared-count', overlap.shared.length);
        setText('bc-unique-a-count', overlap.uniqueA.length);
        setText('bc-unique-b-count', overlap.uniqueB.length);
        setText('bc-unique-a-label', 'Unique to ' + brandA);
        setText('bc-unique-b-label', 'Unique to ' + brandB);
        setText('bc-venn-label-a', brandA);
        setText('bc-venn-label-b', brandB);
        setText('bc-venn-count-a', overlap.uniqueA.length);
        setText('bc-venn-count-b', overlap.uniqueB.length);
        setText('bc-venn-intersection-count', overlap.shared.length);
    }

    function bcFormatTfidfList(keywords, brand) {
        if (!keywords || keywords.length === 0) {
            return '<p class="font-sm pop-no-data-text">No TF-IDF data for ' + UI.escapeHtml(brand) + '.</p>';
        }

        const sorted = [...keywords].sort(function (a, b) { return b.tfidf_score - a.tfidf_score; });
        const maxScore = sorted[0].tfidf_score || 1;

        return sorted.slice(0, 15).map(function (item, idx) {
            const score = parseFloat(item.tfidf_score).toFixed(4);
            const barWidth = Math.min(100, (item.tfidf_score / maxScore) * 100);
            return '<div class="bc-keyword-item">' +
                '<div class="bc-keyword-rank">' + (idx + 1) + '</div>' +
                '<div class="bc-keyword-content">' +
                '<div class="bc-keyword-text">' + UI.escapeHtml(item.keyword) + '</div>' +
                '<div class="bc-keyword-bar"><div class="bc-keyword-bar-fill" style="width: ' + barWidth + '%;"></div></div>' +
                '</div>' +
                '<div class="bc-keyword-score">' + score + '</div>' +
                '</div>';
        }).join('');
    }

    function bcRenderTfidf(brandA, brandB) {
        const section = document.getElementById('bc-tfidf-section');
        if (section) section.classList.remove('hidden');

        const headerA = document.getElementById('bc-tfidf-header-a');
        const headerB = document.getElementById('bc-tfidf-header-b');
        if (headerA) headerA.textContent = brandA;
        if (headerB) headerB.textContent = brandB;

        const listA = document.getElementById('bc-tfidf-list-a');
        const listB = document.getElementById('bc-tfidf-list-b');
        if (listA) listA.innerHTML = bcFormatTfidfList(bcTfidfData[brandA] || [], brandA);
        if (listB) listB.innerHTML = bcFormatTfidfList(bcTfidfData[brandB] || [], brandB);
    }

    function bcRenderSharedKeywords(keywordsA, keywordsB) {
        const container = document.getElementById('bc-shared-keywords');
        if (!container) return;

        const overlap = getKeywordOverlap(keywordsA, keywordsB);
        if (overlap.shared.length === 0) {
            container.innerHTML = '<p class="font-sm text-muted">No shared keywords between the selected brands.</p>';
            return;
        }

        container.innerHTML = overlap.shared.map(function (kw) {
            return '<div class="list-item"><div class="list-item-content"><div class="list-item-title">' +
                '<span class="badge badge-info">SHARED</span> ' + UI.escapeHtml(kw) +
                '</div></div></div>';
        }).join('');
    }

    function bcFormatNerList(competitors, brand) {
        if (!competitors || competitors.length === 0) {
            return '<p class="font-sm pop-no-data-text">No competitor data extracted for ' + UI.escapeHtml(brand) + '.</p>';
        }

        const aggregated = {};
        competitors.forEach(function (item) {
            const name = item.competitor || item.entity;
            if (!name) return;
            if (!aggregated[name]) aggregated[name] = { name: name, count: 0, keywords: [] };
            aggregated[name].count++;
            if (item.keyword && aggregated[name].keywords.indexOf(item.keyword) === -1) {
                aggregated[name].keywords.push(item.keyword);
            }
        });

        const sorted = Object.values(aggregated).sort(function (a, b) { return b.count - a.count; });

        return sorted.map(function (comp) {
            return '<div class="bc-competitor-item">' +
                '<div class="bc-competitor-name"><span class="badge badge-seller">' + UI.escapeHtml(comp.name) + '</span></div>' +
                '<div class="bc-competitor-count">' + comp.count + ' mention' + (comp.count !== 1 ? 's' : '') + '</div>' +
                (comp.keywords.length > 0
                    ? '<div class="bc-competitor-keywords font-sm">Found in: ' +
                      UI.escapeHtml(comp.keywords.slice(0, 3).join(', ')) +
                      (comp.keywords.length > 3 ? '...' : '') + '</div>'
                    : '') +
                '</div>';
        }).join('');
    }

    function bcRenderNer(brandA, brandB) {
        const section = document.getElementById('bc-ner-section');
        if (section) section.classList.remove('hidden');

        const headerA = document.getElementById('bc-ner-header-a');
        const headerB = document.getElementById('bc-ner-header-b');
        if (headerA) headerA.textContent = brandA + ' Competitors';
        if (headerB) headerB.textContent = brandB + ' Competitors';

        const listA = document.getElementById('bc-ner-list-a');
        const listB = document.getElementById('bc-ner-list-b');
        if (listA) listA.innerHTML = bcFormatNerList(bcNerData[brandA] || [], brandA);
        if (listB) listB.innerHTML = bcFormatNerList(bcNerData[brandB] || [], brandB);
    }

    function bcFormatStrategyStats(stats, brand) {
        if (!stats || Object.keys(stats).length === 0) {
            return '<p class="font-sm pop-no-data-text">No strategy data for ' + UI.escapeHtml(brand) + '.</p>';
        }

        const total = stats.total_strategies || 0;
        const actedOn = stats.acted_on_count || 0;
        const actionRate = total > 0 ? ((actedOn / total) * 100).toFixed(1) : '0.0';
        const revenue = stats.total_revenue || 0;
        const avgGap = stats.avg_time_gap_days || 'N/A';

        const row = function (label, value) {
            return '<div class="bc-strategy-stat-row"><span class="bc-strategy-label">' + label +
                '</span><span class="bc-strategy-value">' + value + '</span></div>';
        };

        return row('Total Strategies', total) +
            row('Acted On', '<span class="text-success">' + actedOn + '</span>') +
            row('Action Rate', actionRate + '%') +
            row('Inventory Acquisitions', stats.inventory_acquisitions || 0) +
            row('Actual Sales', stats.actual_sales || 0) +
            row('Total Revenue', '$' + Number(revenue).toFixed(2)) +
            row('Avg Time Gap (days)', UI.escapeHtml(avgGap));
    }

    function bcRenderStrategy(brandA, brandB) {
        const section = document.getElementById('bc-strategy-section');
        if (section) section.classList.remove('hidden');

        const headerA = document.getElementById('bc-strategy-header-a');
        const headerB = document.getElementById('bc-strategy-header-b');
        if (headerA) headerA.textContent = brandA;
        if (headerB) headerB.textContent = brandB;

        const statsA = document.getElementById('bc-strategy-stats-a');
        const statsB = document.getElementById('bc-strategy-stats-b');
        if (statsA) statsA.innerHTML = bcFormatStrategyStats(bcStrategyData[brandA] || {}, brandA);
        if (statsB) statsB.innerHTML = bcFormatStrategyStats(bcStrategyData[brandB] || {}, brandB);
    }

    function bcRenderTrendChart(brandA, brandB) {
        const trendA = bcTrendData[brandA];
        const trendB = bcTrendData[brandB];
        const section = document.getElementById('bc-trend-section');

        if (!trendA && !trendB) {
            if (section) section.classList.add('hidden');
            return;
        }
        if (section) section.classList.remove('hidden');

        const ctx = document.getElementById('bc-trend-chart').getContext('2d');
        const datasets = [];
        const colors = ['#e74c3c', '#3498db'];

        if (trendA && trendA.length > 0) {
            datasets.push({
                label: brandA,
                data: trendA.map(function (point) { return { x: point.date, y: point.value }; }),
                borderColor: colors[0],
                backgroundColor: colors[0] + '20',
                borderWidth: 2,
                pointRadius: 1,
                pointHoverRadius: 5,
                tension: 0.3
            });
        }
        if (trendB && trendB.length > 0) {
            datasets.push({
                label: brandB,
                data: trendB.map(function (point) { return { x: point.date, y: point.value }; }),
                borderColor: colors[1],
                backgroundColor: colors[1] + '20',
                borderWidth: 2,
                pointRadius: 1,
                pointHoverRadius: 5,
                tension: 0.3
            });
        }

        if (bcTrendChart) bcTrendChart.destroy();

        bcTrendChart = new Chart(ctx, {
            type: 'line',
            data: { datasets: datasets },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: 'index', intersect: false },
                plugins: {
                    legend: { position: 'top' },
                    tooltip: {
                        callbacks: {
                            title: function (context) { return context[0].raw.x; },
                            label: function (context) { return context.dataset.label + ': ' + context.raw.y; }
                        }
                    }
                },
                scales: {
                    x: {
                        type: 'time',
                        time: { unit: 'month', displayFormats: { month: 'MMM yyyy' } },
                        title: { display: true, text: 'Date' }
                    },
                    y: {
                        beginAtZero: true,
                        max: 100,
                        title: { display: true, text: 'Search Interest (0-100)' }
                    }
                }
            }
        });
    }

    function renderBrandComparison() {
        const brandA = document.getElementById('bc-brand-a').value;
        const brandB = document.getElementById('bc-brand-b').value;

        const hideable = [
            'bc-jaccard-venn-section', 'bc-tfidf-section', 'bc-ner-section',
            'bc-strategy-section', 'bc-trend-section'
        ];

        if (!brandA || !brandB) {
            hideable.forEach(function (id) {
                const node = document.getElementById(id);
                if (node) node.classList.add('hidden');
            });
            const shared = document.getElementById('bc-shared-keywords');
            if (shared) shared.innerHTML = '<p class="font-sm text-muted">Select two brands to view shared keywords.</p>';
            return;
        }

        if (brandA === brandB) {
            alert('Please select two different brands to compare.');
            return;
        }

        const tfidfA = bcTfidfData[brandA] || [];
        const tfidfB = bcTfidfData[brandB] || [];
        const keywordsA = tfidfA.map(function (k) { return k.keyword; });
        const keywordsB = tfidfB.map(function (k) { return k.keyword; });

        bcRenderJaccard(brandA, brandB, keywordsA, keywordsB);
        bcRenderTfidf(brandA, brandB);
        bcRenderSharedKeywords(keywordsA, keywordsB);
        bcRenderNer(brandA, brandB);
        bcRenderStrategy(brandA, brandB);
        bcRenderTrendChart(brandA, brandB);
    }

    function resetBrandComparisonSelection() {
        document.getElementById('bc-brand-a').value = '';
        document.getElementById('bc-brand-b').value = '';
        renderBrandComparison();
    }

    async function loadBrandComparison() {
        bcShowLoading();
        try {
            const data = await fetchBrandComparisonData();

            bcTfidfData = data.brand_comparison_tfidf || {};
            bcNerData = data.brand_comparison_ner || {};
            bcStrategyData = data.brand_comparison_strategy || {};
            bcTrendData = data.brand_comparison_trends || {};

            const brandSet = new Set();
            [bcTfidfData, bcNerData, bcStrategyData, bcTrendData].forEach(function (obj) {
                Object.keys(obj).forEach(function (brand) { brandSet.add(brand); });
            });
            bcAvailableBrands = [...brandSet].sort();

            if (bcAvailableBrands.length < 2) {
                bcShowNoData();
                return;
            }

            bcPopulateBrandDropdowns();
            bcShowContent();

            document.getElementById('bc-brand-a').value = bcAvailableBrands[0];
            document.getElementById('bc-brand-b').value = bcAvailableBrands[1];
            renderBrandComparison();
        } catch (error) {
            console.error('Error loading brand comparison:', error);
            bcShowError(error.message || 'Failed to load data from Supabase.');
        }
    }

    window.loadBrandComparison = loadBrandComparison;
    window.renderBrandComparison = renderBrandComparison;
    window.resetBrandComparisonSelection = resetBrandComparisonSelection;
})();
