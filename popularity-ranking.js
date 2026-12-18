/* assets/js/popularity-ranking.js — Page 9 (admin) + popularity-ranking.html. */
(function () {
    'use strict';

    let popChart = null;
    let popChartData = {};
    let popMA7Data = {};
    let popMA30Data = {};
    let popCurrentMA = 'none';

    const P = {
        loading: ['pop-loading', 'loadingState'],
        error: ['pop-error', 'errorState'],
        errorText: ['pop-error-text', 'errorText'],
        noData: ['pop-no-data', 'noDataState'],
        content: ['pop-content', 'mainContent'],
        dateRange: ['pop-date-range', 'dataRangeBadge'],
        summary: ['pop-summary-cards', 'summaryCards'],
        chart: ['pop-trend-chart', 'trendChart'],
        statsBody: ['pop-stats-tbody', 'statsTableBody'],
        corrMatrix: ['pop-correlation-matrix', 'correlationMatrix'],
        corrInterp: ['pop-correlation-interpretations', 'correlationInterpretations'],
        peaks: ['pop-peaks-list', 'peaksList']
    };

    function byKey(key) {
        const ids = P[key] || [];
        for (let i = 0; i < ids.length; i++) {
            const node = document.getElementById(ids[i]);
            if (node) return node;
        }
        return null;
    }

    function setState(state) {
        ['loading', 'error', 'noData', 'content'].forEach(function (key) {
            const node = byKey(key);
            if (!node) return;
            const visible = key === state;
            node.classList.toggle('hidden', !visible);
            node.style.display = visible ? '' : 'none';
        });
    }

    function popShowLoading() { setState('loading'); }
    function popShowError(message) {
        const el = byKey('errorText');
        if (el) el.textContent = message;
        setState('error');
    }
    function popShowNoData() { setState('noData'); }
    function popShowContent() { setState('content'); }

    async function fetchPopularityData() {
        const { data, error } = await supabaseClient
            .from('analysis_results')
            .select('*')
            .like('analysis_type', 'popularity_%')
            .order('computed_at', { ascending: false });
        if (error) throw error;

        const grouped = {};
        for (const row of data) {
            const key = row.analysis_type;
            if (!grouped[key]) grouped[key] = {};
            if (row.brand) {
                if (!grouped[key][row.brand]) grouped[key][row.brand] = JSON.parse(row.results);
            } else if (!grouped[key].data) {
                grouped[key].data = JSON.parse(row.results);
            }
        }
        return grouped;
    }

    function popRenderDateRange(data) {
        const badge = byKey('dateRange');
        if (!badge) return;
        if (data.popularity_chart_data && data.popularity_chart_data.data) {
            let minDate = null, maxDate = null;
            for (const brand of Object.keys(data.popularity_chart_data)) {
                if (brand === 'data') continue;
                const brandData = data.popularity_chart_data[brand];
                if (brandData && brandData.length > 0) {
                    const first = brandData[0].date;
                    const last = brandData[brandData.length - 1].date;
                    if (!minDate || first < minDate) minDate = first;
                    if (!maxDate || last > maxDate) maxDate = last;
                }
            }
            if (minDate && maxDate) badge.textContent = minDate + ' to ' + maxDate;
        }
    }

    function popRenderSummaryCards(data) {
        const container = byKey('summary');
        if (!container) return;
        container.innerHTML = '';

        const cagrData = data.popularity_cagr || {};
        const trendData = data.popularity_linear_regression || {};
        const peakData = data.popularity_peak_detection || {};
        const brands = Object.keys(cagrData).filter(function (k) { return k !== 'data'; });

        brands.forEach(function (brand) {
            const cagr = cagrData[brand] || {};
            const trend = trendData[brand] || {};
            const peaks = peakData[brand] || {};
            const card = document.createElement('div');
            card.className = 'stat-card';

            const cagrValue = cagr.cagr;
            let cardClass = '';
            let cagrDisplay = 'N/A';

            if (cagrValue !== null && cagrValue !== undefined) {
                cardClass = cagrValue > 0 ? 'success' : (cagrValue < 0 ? 'danger' : '');
                cagrDisplay = (cagrValue > 0 ? '+' : '') + cagrValue + '%';
            } else if (cagr.linear_growth_pct !== undefined) {
                cagrDisplay = (cagr.linear_growth_pct > 0 ? '+' : '') + cagr.linear_growth_pct + '% (linear)';
                cardClass = cagr.linear_growth_pct > 0 ? 'success' : 'danger';
            }

            if (cardClass) card.classList.add(cardClass);

            const trendText = trend.trend || 'N/A';
            const trendR2 = trend.r_squared || 'N/A';
            const peakCount = peaks.peak_count || 0;

            card.innerHTML =
                '<div class="stat-value">' + UI.escapeHtml(cagrDisplay) + '</div>' +
                '<div class="stat-label">' + UI.escapeHtml(brand) + '</div>' +
                '<div class="font-sm mt-10 pop-card-subtext">Trend: ' + UI.escapeHtml(trendText) + ' (R² = ' + UI.escapeHtml(trendR2) + ')</div>' +
                (peakCount > 0 ? '<div class="font-sm mt-10 pop-card-warning">⚠ ' + peakCount + ' peak(s) detected</div>' : '');

            container.appendChild(card);
        });
    }

    function setActiveMAButton(button) {
        document.querySelectorAll('.pop-ma-toggles .btn-sm, .chart-toggles .toggle-btn').forEach(function (b) {
            b.classList.remove('active');
        });
        if (button) button.classList.add('active');
    }

    function popRenderChart(data) {
        const canvas = byKey('chart');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');

        popChartData = data.popularity_chart_data || {};
        popMA7Data = data.popularity_moving_avg_7day || {};
        popMA30Data = data.popularity_moving_avg_30day || {};

        const brands = Object.keys(popChartData).filter(function (k) { return k !== 'data'; });
        const colors = UI.CHART_COLORS;
        const datasets = [];

        brands.forEach(function (brand, i) {
            const chartData = popChartData[brand];
            if (!chartData || chartData.length === 0) return;
            datasets.push({
                label: brand,
                data: chartData.map(function (point) { return { x: point.date, y: point.value }; }),
                borderColor: colors[i % colors.length],
                backgroundColor: colors[i % colors.length] + '20',
                borderWidth: 2,
                pointRadius: 1,
                pointHoverRadius: 5,
                tension: 0.3
            });
        });

        if (popChart) popChart.destroy();

        popChart = new Chart(ctx, {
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

        const rawBtn = document.getElementById('pop-ma-none') ||
            document.querySelector('.chart-toggles .toggle-btn');
        setActiveMAButton(rawBtn);
    }

    function popToggleMA(maType, button) {
        setActiveMAButton(button);
        popCurrentMA = maType;
        if (!popChart) return;

        const brands = Object.keys(popChartData).filter(function (k) { return k !== 'data'; });
        const colors = UI.CHART_COLORS;
        const datasets = [];

        brands.forEach(function (brand, i) {
            if (maType === 'none') {
                const chartData = popChartData[brand];
                if (!chartData || chartData.length === 0) return;
                datasets.push({
                    label: brand,
                    data: chartData.map(function (point) { return { x: point.date, y: point.value }; }),
                    borderColor: colors[i % colors.length],
                    backgroundColor: colors[i % colors.length] + '20',
                    borderWidth: 2,
                    pointRadius: 1,
                    pointHoverRadius: 5,
                    tension: 0.3
                });
            } else {
                const maData = maType === '7day' ? popMA7Data[brand] : popMA30Data[brand];
                if (!maData || !maData.moving_avg || maData.moving_avg.length === 0) return;
                datasets.push({
                    label: brand + ' (' + maType + ')',
                    data: maData.moving_avg.map(function (point) {
                        return { x: point.date, y: point.moving_avg };
                    }),
                    borderColor: colors[i % colors.length],
                    backgroundColor: colors[i % colors.length] + '20',
                    borderWidth: 2,
                    pointRadius: 0,
                    pointHoverRadius: 5,
                    tension: 0.4
                });
            }
        });

        popChart.data.datasets = datasets;
        popChart.update();
    }

    function popRenderStatsTable(data) {
        const tbody = byKey('statsBody');
        if (!tbody) return;
        tbody.innerHTML = '';

        const statsData = data.popularity_descriptive_stats || {};
        Object.keys(statsData).filter(function (k) { return k !== 'data'; }).forEach(function (brand) {
            const stats = statsData[brand];
            if (!stats) return;
            const row = document.createElement('tr');
            row.innerHTML =
                '<td><strong>' + UI.escapeHtml(brand) + '</strong></td>' +
                '<td>' + UI.escapeHtml(stats.count) + '</td>' +
                '<td>' + UI.escapeHtml(stats.mean) + '</td>' +
                '<td>' + UI.escapeHtml(stats.median) + '</td>' +
                '<td>' + UI.escapeHtml(stats.std_dev) + '</td>' +
                '<td>' + UI.escapeHtml(stats.min) + '</td>' +
                '<td>' + UI.escapeHtml(stats.max) + '</td>' +
                '<td>' + UI.escapeHtml(stats.range) + '</td>' +
                '<td>' + UI.escapeHtml(stats.iqr) + '</td>' +
                '<td>' + (stats.coefficient_of_variation !== null && stats.coefficient_of_variation !== undefined ? UI.escapeHtml(stats.coefficient_of_variation) : 'N/A') + '</td>' +
                '<td>' + UI.escapeHtml(stats.date_start) + ' to ' + UI.escapeHtml(stats.date_end) + '</td>';
            tbody.appendChild(row);
        });
    }

    function popRenderCorrelation(data) {
        const matrixContainer = byKey('corrMatrix');
        const interpContainer = byKey('corrInterp');
        if (!matrixContainer || !interpContainer) return;

        const corrData = data.popularity_correlation;
        if (!corrData || !corrData.data) {
            matrixContainer.innerHTML = '<p class="font-sm pop-no-data-text">Insufficient data for correlation analysis (need at least 2 brands with overlapping dates).</p>';
            interpContainer.innerHTML = '';
            return;
        }

        const corr = corrData.data;
        const brands = corr.brands || [];
        const matrix = corr.matrix || {};

        if (brands.length < 2) {
            matrixContainer.innerHTML = '<p class="font-sm pop-no-data-text">Need at least 2 brands for correlation analysis.</p>';
            return;
        }

        let gridHTML = '<div class="corr-matrix" style="grid-template-columns: 100px repeat(' + brands.length + ', 1fr);">';
        gridHTML += '<div class="corr-cell corr-header"></div>';
        brands.forEach(function (brand) {
            gridHTML += '<div class="corr-cell corr-header">' + UI.escapeHtml(brand) + '</div>';
        });

        brands.forEach(function (rowBrand) {
            gridHTML += '<div class="corr-cell corr-header">' + UI.escapeHtml(rowBrand) + '</div>';
            brands.forEach(function (colBrand) {
                let value = null;
                if (matrix[colBrand] && matrix[colBrand][rowBrand] !== undefined) {
                    value = matrix[colBrand][rowBrand];
                } else if (matrix[rowBrand] && matrix[rowBrand][colBrand] !== undefined) {
                    value = matrix[rowBrand][colBrand];
                }

                if (value === null || isNaN(value)) {
                    gridHTML += '<div class="corr-cell corr-weak">N/A</div>';
                } else {
                    let cellClass = 'corr-weak';
                    if (value > 0.7) cellClass = 'corr-strong-pos';
                    else if (value > 0.3) cellClass = 'corr-mod-pos';
                    else if (value > -0.3) cellClass = 'corr-weak';
                    else if (value > -0.7) cellClass = 'corr-mod-neg';
                    else cellClass = 'corr-strong-neg';
                    gridHTML += '<div class="corr-cell ' + cellClass + '">' + value.toFixed(3) + '</div>';
                }
            });
        });
        gridHTML += '</div>';
        matrixContainer.innerHTML = gridHTML;

        const interpretations = corr.interpretation || {};
        const interpHTML = Object.keys(interpretations).map(function (pairKey) {
            const parts = pairKey.split('_vs_');
            const pairData = interpretations[pairKey];
            return '<div class="list-item"><div class="list-item-content">' +
                '<div class="list-item-title">' + UI.escapeHtml(parts[0]) + ' vs ' + UI.escapeHtml(parts[1]) + '</div>' +
                '<div class="list-item-subtitle">r = ' + UI.escapeHtml(pairData.correlation) + ' — ' + UI.escapeHtml(pairData.interpretation) + '</div>' +
                '</div></div>';
        }).join('');

        interpContainer.innerHTML = interpHTML ||
            '<p class="font-sm pop-no-data-text">No correlation interpretations available.</p>';
    }

    function popRenderPeaks(data) {
        const container = byKey('peaks');
        if (!container) return;

        const peakData = data.popularity_peak_detection || {};
        const brands = Object.keys(peakData).filter(function (k) { return k !== 'data'; });

        let hasPeaks = false;
        let html = '';

        brands.forEach(function (brand) {
            const peaks = peakData[brand] || {};
            if (!peaks.peaks || peaks.peaks.length === 0) return;
            hasPeaks = true;

            html += '<div class="pop-card-spacing">' +
                '<h3 style="font-size: 1.1rem; margin-bottom: 0.5rem; text-transform: uppercase; letter-spacing: 1px;">' + UI.escapeHtml(brand) + '</h3>' +
                '<p class="font-sm pop-card-subtext" style="margin-bottom: 0.5rem;">Threshold: ' +
                UI.escapeHtml(peaks.threshold_value) + ' (mean: ' + UI.escapeHtml(peaks.mean) +
                ', std: ' + UI.escapeHtml(peaks.std_dev) + ')</p>';

            peaks.peaks.forEach(function (peak) {
                html += '<div class="list-item peak-item">' +
                    '<div class="list-item-content">' +
                    '<div class="list-item-title">' + UI.escapeHtml(peak.date) +
                    ' <span class="font-sm pop-card-subtext" style="font-weight: normal;">(z-score: ' + UI.escapeHtml(peak.z_score) + ')</span></div>' +
                    '<div class="list-item-subtitle">Search interest value: ' + UI.escapeHtml(peak.value) + '</div>' +
                    '</div>' +
                    '<div class="list-item-actions"><span class="badge badge-warning">' + UI.escapeHtml(peak.value) + '</span></div>' +
                    '</div>';
            });

            html += '</div>';
        });

        container.innerHTML = hasPeaks ? html :
            '<p class="font-sm pop-no-data-text">No significant peaks detected in the current data.</p>';
    }

    async function loadPopularityData() {
        popShowLoading();
        try {
            const data = await fetchPopularityData();
            const hasData = Object.keys(data).length > 0 &&
                (data.popularity_chart_data || data.popularity_descriptive_stats);

            if (!hasData) {
                popShowNoData();
                return;
            }

            popShowContent();
            popRenderDateRange(data);
            popRenderSummaryCards(data);
            popRenderChart(data);
            popRenderStatsTable(data);
            popRenderCorrelation(data);
            popRenderPeaks(data);
        } catch (error) {
            console.error('Error loading popularity data:', error);
            popShowError(error.message || 'Failed to load data from Supabase.');
        }
    }

    async function loadAllData() {
        if (document.getElementById('loadingState')) {
            const accessGranted = await checkRoleAccess(['viewer', 'seller', 'administrator']);
            if (!accessGranted) return;
        }
        await loadPopularityData();
    }

    window.loadPopularityData = loadPopularityData;
    window.popToggleMA = popToggleMA;
    window.loadAllData = loadAllData;
    window.toggleMovingAverage = popToggleMA;
})();
