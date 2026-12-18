/* assets/js/keyword-discovery.js — Page 14 + keyword-discovery.html. */
(function () {
    'use strict';

    let kdAllKeywords = [];
    let kdTimeSeriesData = [];
    let kdPatternsData = [];
    let kdSummaryData = {};
    let kdChart = null;

    const IDS = {
        loading: 'kd-loading', error: 'kd-error',
        noData: 'kd-no-data', content: 'kd-content'
    };

    function kdShowLoading() { UI.setPageState(IDS, 'loading'); }
    function kdShowError(message) {
        const el = document.getElementById('kd-error-text');
        if (el) el.textContent = message;
        UI.setPageState(IDS, 'error');
    }
    function kdShowNoData() { UI.setPageState(IDS, 'noData'); }
    function kdShowContent() { UI.setPageState(IDS, 'content'); }

    async function fetchKeywordDiscoveryData() {
        const { data, error } = await supabaseClient
            .from('analysis_results')
            .select('*')
            .like('analysis_type', 'keyword_discovery_%')
            .order('computed_at', { ascending: false });
        if (error) throw error;

        const grouped = {};
        for (const row of data) {
            const key = row.analysis_type.replace('keyword_discovery_', '');
            if (!grouped[key]) grouped[key] = JSON.parse(row.results);
        }
        return grouped;
    }

    function kdRenderSummaryCards(data) {
        const summary = data.summary || {};
        UI.renderStatCards('kd-summary-cards', [
            { label: 'Total Keywords', value: summary.total_keywords_discovered || 0 },
            { label: 'ATPP Keywords', value: summary.atpp_keyword_count || 0, className: 'admin' },
            { label: 'Google Trends Keywords', value: summary.google_trends_keyword_count || 0, className: 'info' },
            { label: 'Top Brand', value: summary.top_brand || 'N/A', className: 'seller' },
            { label: 'High Priority (65+)', value: summary.high_priority_keywords || 0, className: 'success' },
            { label: 'Avg Social Score', value: summary.average_social_media_score || 0, className: 'warning' },
            { label: 'Patterned Keywords', value: summary.patterned_keywords || 0 },
            { label: 'Brands Analyzed', value: summary.brands_analyzed || 0 }
        ]);
    }

    function kdRenderTable(data) {
        const tbody = document.getElementById('kd-tbody');
        const countEl = document.getElementById('kd-count');
        tbody.innerHTML = '';

        const allKeywordsData = data.all_keywords || {};
        const keywords = allKeywordsData.keywords || [];
        kdAllKeywords = keywords;

        const brandFilter = document.getElementById('kd-filter-brand').value.trim().toLowerCase();
        const categoryFilter = document.getElementById('kd-filter-category').value;
        const signalFilter = document.getElementById('kd-filter-signal').value;
        const sourceFilter = document.getElementById('kd-filter-source').value;

        let filtered = keywords;
        if (brandFilter) {
            filtered = filtered.filter(function (k) {
                return (k.brand || '').toLowerCase().includes(brandFilter);
            });
        }
        if (categoryFilter !== 'all') {
            filtered = filtered.filter(function (k) { return k.category === categoryFilter; });
        }
        if (signalFilter !== 'all') {
            filtered = filtered.filter(function (k) { return k.search_volume_signal === signalFilter; });
        }
        if (sourceFilter !== 'all') {
            filtered = filtered.filter(function (k) { return k.source === sourceFilter; });
        }

        if (countEl) countEl.textContent = '(' + filtered.length + ')';

        if (filtered.length === 0) {
            tbody.innerHTML = '<tr><td colspan="10" style="text-align: center; padding: 30px; color: #666;">No keywords match your filters.</td></tr>';
            return;
        }

        filtered.forEach(function (item, idx) {
            const row = document.createElement('tr');
            row.style.cursor = 'pointer';
            row.onclick = function () { showKeywordDetail(item); };
            row.innerHTML =
                '<td><strong>' + (idx + 1) + '</strong></td>' +
                '<td><span class="badge badge-admin">' + UI.escapeHtml(item.brand) + '</span></td>' +
                '<td>' + UI.escapeHtml(item.keyword) + '</td>' +
                '<td>' + UI.sourceBadge(item.source) + '</td>' +
                '<td>' + UI.escapeHtml(item.category || 'N/A') + '</td>' +
                '<td>' + UI.signalBadge(item.search_volume_signal) + '</td>' +
                '<td>' + UI.escapeHtml(item.tfidf_score || 'N/A') + '</td>' +
                '<td>' + UI.scoreBadge(item.social_media_score) + '</td>' +
                '<td class="font-sm">' + UI.escapeHtml(item.recommendation ? item.recommendation.substring(0, 50) + '...' : 'N/A') + '</td>' +
                '<td class="font-sm">' + UI.escapeHtml(item.date_captured || 'N/A') + '</td>';
            tbody.appendChild(row);
        });
    }

    function showKeywordDetail(keyword) {
        UI.openModal('kd-detail-modal');
        const content = document.getElementById('kd-detail-content');

        let html = '<div style="margin-bottom: 20px;">';
        html += '<p><strong>Brand:</strong> ' + UI.escapeHtml(keyword.brand) + '</p>';
        html += '<p><strong>Keyword:</strong> ' + UI.escapeHtml(keyword.keyword) + '</p>';
        html += '<p><strong>Source:</strong> ' + UI.sourceBadge(keyword.source) + '</p>';
        html += '<p><strong>Category:</strong> ' + UI.escapeHtml(keyword.category || 'N/A') + '</p>';
        html += '<p><strong>Search Volume Signal:</strong> ' + UI.signalBadge(keyword.search_volume_signal) + '</p>';
        html += '<p><strong>Date Captured:</strong> ' + UI.escapeHtml(keyword.date_captured || 'N/A') + '</p>';
        html += '</div>';

        html += '<h4>Social Media Algorithm Scores</h4>';
        html += '<div class="stats-grid" style="margin-bottom: 20px;">';
        html += '<div class="stat-card ' + (keyword.social_media_score >= 65 ? 'success' : '') + '"><div class="stat-value">' + UI.escapeHtml(keyword.social_media_score) + '</div><div class="stat-label">Composite Score</div></div>';
        html += '<div class="stat-card"><div class="stat-value">' + UI.escapeHtml(keyword.tfidf_normalized || 0) + '</div><div class="stat-label">TF-IDF (normalized)</div></div>';
        html += '<div class="stat-card"><div class="stat-value">' + UI.escapeHtml(keyword.signal_score || 0) + '</div><div class="stat-label">Signal Score</div></div>';
        html += '<div class="stat-card"><div class="stat-value">' + UI.escapeHtml(keyword.recency_score || 0) + '</div><div class="stat-label">Recency Score</div></div>';
        html += '<div class="stat-card"><div class="stat-value">' + UI.escapeHtml(keyword.frequency_score || 0) + '</div><div class="stat-label">Frequency Score</div></div>';
        html += '</div>';

        html += '<h4>Recommendation</h4>';
        html += '<p style="margin-bottom: 15px;">' + UI.escapeHtml(keyword.recommendation || 'N/A') + '</p>';
        html += '<h4>Posting Timing Strategy</h4>';
        html += '<p style="margin-bottom: 15px;">' + UI.escapeHtml(keyword.posting_timing || 'N/A') + '</p>';

        if (keyword.frequency_count) {
            html += '<p><strong>Frequency Count:</strong> ' + UI.escapeHtml(keyword.frequency_count) + ' appearance(s) in time series</p>';
        }
        if (keyword.trend_value) {
            html += '<p><strong>Google Trends Value:</strong> ' + UI.escapeHtml(keyword.trend_value) + '</p>';
        }

        content.innerHTML = html;
    }

    function closeKdDetailModal(event) {
        UI.closeModal('kd-detail-modal', event);
    }

    function kdRenderTimeSeriesChart(data) {
        const ctx = document.getElementById('kd-time-series-chart').getContext('2d');
        const timeSeries = data.time_series || [];

        if (timeSeries.length === 0) {
            if (kdChart) { kdChart.destroy(); kdChart = null; }
            return;
        }

        const labels = timeSeries.map(function (t) { return t.date; });
        const keywordCounts = timeSeries.map(function (t) { return t.total_keywords; });
        const brandCounts = timeSeries.map(function (t) { return t.unique_brands; });

        if (kdChart) kdChart.destroy();

        kdChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'Keywords Discovered',
                        data: keywordCounts,
                        borderColor: '#a18cd1',
                        backgroundColor: 'rgba(161, 140, 209, 0.1)',
                        borderWidth: 2,
                        tension: 0.3,
                        fill: true
                    },
                    {
                        label: 'Unique Brands',
                        data: brandCounts,
                        borderColor: '#4ecdc4',
                        backgroundColor: 'rgba(78, 205, 196, 0.1)',
                        borderWidth: 2,
                        tension: 0.3,
                        fill: true
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: 'index', intersect: false },
                plugins: {
                    legend: { position: 'top' },
                    tooltip: {
                        callbacks: {
                            label: function (context) {
                                return context.dataset.label + ': ' + context.raw;
                            }
                        }
                    }
                },
                scales: {
                    x: { title: { display: true, text: 'Date' } },
                    y: { beginAtZero: true, title: { display: true, text: 'Count' } }
                }
            }
        });
    }

    function kdRenderPatterns(data) {
        const container = document.getElementById('kd-patterns-list');
        const patterns = data.keyword_patterns || [];

        if (patterns.length === 0) {
            container.innerHTML = '<p class="font-sm" style="color: #666;">No keyword patterns detected. Enter more inventory prompts over time to identify consistent keywords.</p>';
            return;
        }

        const patternTypeMap = {
            consistently_rising: { cls: 'badge-success', label: 'Consistently Rising' },
            consistently_declining: { cls: 'badge-danger', label: 'Consistently Declining' },
            volatile: { cls: 'badge-warning', label: 'Volatile' },
            stable: { cls: 'badge-info', label: 'Stable' }
        };

        container.innerHTML = patterns.map(function (p) {
            const patternBadge = patternTypeMap[p.pattern_type] || { cls: 'badge-neutral', label: p.pattern_type };
            return '<div class="list-item">' +
                '<div class="list-item-content">' +
                '<div class="list-item-title">' +
                '<span class="badge badge-admin">' + UI.escapeHtml(p.brand) + '</span> ' +
                UI.escapeHtml(p.keyword) + ' ' +
                '<span class="badge ' + patternBadge.cls + '">' + UI.escapeHtml(patternBadge.label) + '</span>' +
                '</div>' +
                '<div class="list-item-subtitle">' +
                'Appearances: ' + UI.escapeHtml(p.appearance_count) + ' | ' +
                'First: ' + UI.escapeHtml(p.first_seen || 'N/A') + ' | ' +
                'Last: ' + UI.escapeHtml(p.last_seen || 'N/A') +
                (p.categories && p.categories.length > 0 ? ' | Categories: ' + UI.escapeHtml(p.categories.join(', ')) : '') +
                '</div>' +
                '</div>' +
                '</div>';
        }).join('');
    }

    function kdRenderSignalDistribution(data) {
        const container = document.getElementById('kd-signal-distribution');
        const summary = data.summary || {};
        const distribution = summary.signal_distribution || {};

        if (Object.keys(distribution).length === 0) {
            container.innerHTML = '<p class="font-sm" style="color: #666;">No signal distribution data available.</p>';
            return;
        }

        const total = Object.keys(distribution).reduce(function (sum, key) {
            return sum + Number(distribution[key] || 0);
        }, 0);

        container.innerHTML = '<div class="bar-chart">' + Object.keys(distribution).map(function (signal) {
            const count = Number(distribution[signal] || 0);
            const percentage = total > 0 ? ((count / total) * 100).toFixed(1) : '0';
            const signalClass = signal === 'rising' ? 'fill-primary' :
                signal === 'high' ? 'fill-secondary' :
                signal === 'declining' ? 'fill-admin' : 'fill-accent';
            return '<div class="bar-chart-row">' +
                '<div class="bar-chart-label">' + UI.escapeHtml(signal) + '</div>' +
                '<div class="bar-chart-track">' +
                '<div class="bar-chart-fill ' + signalClass + '" style="width: ' + percentage + '%;">' +
                count + ' (' + percentage + '%)</div>' +
                '</div>' +
                '</div>';
        }).join('') + '</div>';
    }

    function kdApplyFilters() {
        kdRenderTable({
            all_keywords: { keywords: kdAllKeywords },
            summary: kdSummaryData,
            time_series: kdTimeSeriesData,
            keyword_patterns: kdPatternsData
        });
    }

    function kdResetFilters() {
        document.getElementById('kd-filter-brand').value = '';
        document.getElementById('kd-filter-category').value = 'all';
        document.getElementById('kd-filter-signal').value = 'all';
        document.getElementById('kd-filter-source').value = 'all';
        kdApplyFilters();
    }

    async function loadKeywordDiscovery() {
        kdShowLoading();
        try {
            const data = await fetchKeywordDiscoveryData();
            if (Object.keys(data).length === 0 || !data.summary) {
                kdShowNoData();
                return;
            }

            kdSummaryData = data.summary || {};
            kdTimeSeriesData = data.time_series || [];
            kdPatternsData = data.keyword_patterns || [];

            kdShowContent();
            kdRenderSummaryCards(data);
            kdRenderTable(data);
            kdRenderTimeSeriesChart(data);
            kdRenderPatterns(data);
            kdRenderSignalDistribution(data);
        } catch (error) {
            console.error('Error loading keyword discovery:', error);
            kdShowError(error.message || 'Failed to load data from Supabase.');
        }
    }

    window.loadKeywordDiscovery = loadKeywordDiscovery;
    window.kdApplyFilters = kdApplyFilters;
    window.kdResetFilters = kdResetFilters;
    window.showKeywordDetail = showKeywordDetail;
    window.closeKdDetailModal = closeKdDetailModal;
})();
