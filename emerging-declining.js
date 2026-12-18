/* assets/js/emerging-declining.js — Page 13 + emerging-vs-declining.html. */
(function () {
    'use strict';

    let edChart = null;
    let edNetGrowthChart = null;
    let edAllData = {};
    let edAvailableBrands = [];
    let edAvailableMonths = [];

    const IDS = {
        loading: 'ed-loading', error: 'ed-error',
        noData: 'ed-no-data', content: 'ed-content'
    };

    function edShowLoading() { UI.setPageState(IDS, 'loading'); }
    function edShowError(message) {
        const el = document.getElementById('ed-error-text');
        if (el) el.textContent = message;
        UI.setPageState(IDS, 'error');
    }
    function edShowNoData() { UI.setPageState(IDS, 'noData'); }
    function edShowContent() { UI.setPageState(IDS, 'content'); }

    async function fetchEmergingDecliningData() {
        const { data, error } = await supabaseClient
            .from('analysis_results')
            .select('*')
            .like('analysis_type', 'emerging_declining_%')
            .order('computed_at', { ascending: false });
        if (error) throw error;

        const grouped = {};
        for (const row of data) {
            const key = row.analysis_type.replace('emerging_declining_', '');
            if (!grouped[key]) grouped[key] = JSON.parse(row.results);
        }
        return grouped;
    }

    function edPopulateFilters() {
        const brandSelect = document.getElementById('ed-filter-brand');
        const monthSelect = document.getElementById('ed-filter-month');
        brandSelect.innerHTML = '<option value="all">All Brands</option>';
        monthSelect.innerHTML = '<option value="all">All Months</option>';

        edAvailableBrands.forEach(function (brand) {
            const opt = document.createElement('option');
            opt.value = brand;
            opt.textContent = brand;
            brandSelect.appendChild(opt);
        });
        edAvailableMonths.forEach(function (month) {
            const opt = document.createElement('option');
            opt.value = month;
            opt.textContent = month;
            monthSelect.appendChild(opt);
        });
    }

    function edGetFilteredData() {
        const brandFilter = document.getElementById('ed-filter-brand').value;
        const monthFilter = document.getElementById('ed-filter-month').value;
        const summary = edAllData.summary || {};
        const trends = edAllData.trends || [];
        const keywords = edAllData.keywords || [];

        let filteredTrends = trends;
        let filteredKeywords = keywords;
        let filteredBrandSummary = summary.brand_summary || [];

        if (brandFilter !== 'all') {
            filteredTrends = filteredTrends.filter(function (t) { return t.brand === brandFilter; });
            filteredKeywords = filteredKeywords.filter(function (k) { return k.brand === brandFilter; });
            filteredBrandSummary = filteredBrandSummary.filter(function (b) { return b.brand === brandFilter; });
        }
        if (monthFilter !== 'all') {
            filteredTrends = filteredTrends.filter(function (t) { return t.month === monthFilter; });
            filteredKeywords = filteredKeywords.filter(function (k) { return k.month === monthFilter; });
        }

        return {
            trends: filteredTrends,
            keywords: filteredKeywords,
            brandSummary: filteredBrandSummary,
            overall: summary.overall || {}
        };
    }

    function edRenderSummaryCards(data) {
        const overall = data.overall || {};
        const totalEmerging = overall.total_emerging || 0;
        const totalDeclining = overall.total_declining || 0;
        const netGrowth = totalEmerging - totalDeclining;
        const brandsTracked = (data.brandSummary || []).length;
        const monthsTracked = edAvailableMonths.length;
        const growthRate = totalDeclining > 0
            ? ((totalEmerging - totalDeclining) / totalDeclining * 100).toFixed(1) + '%'
            : 'N/A';

        UI.renderStatCards('ed-summary-cards', [
            { label: 'Total Emerging', value: totalEmerging, className: 'success' },
            { label: 'Total Declining', value: totalDeclining, className: 'danger' },
            { label: 'Net Growth', value: netGrowth >= 0 ? '+' + netGrowth : netGrowth, className: netGrowth >= 0 ? 'success' : 'danger' },
            { label: 'Growth Rate', value: growthRate, className: netGrowth >= 0 ? 'success' : 'danger' },
            { label: 'Brands Tracked', value: brandsTracked },
            { label: 'Months Tracked', value: monthsTracked }
        ]);
    }

    function edRenderTrendChart(data) {
        const ctx = document.getElementById('ed-trend-chart').getContext('2d');
        const trends = data.trends || [];

        if (trends.length === 0) {
            if (edChart) { edChart.destroy(); edChart = null; }
            return;
        }

        const monthlyData = {};
        trends.forEach(function (t) {
            if (!monthlyData[t.month]) monthlyData[t.month] = { emerging: 0, declining: 0 };
            monthlyData[t.month].emerging += t.emerging_count || 0;
            monthlyData[t.month].declining += t.declining_count || 0;
        });

        const sortedMonths = Object.keys(monthlyData).sort();
        const emergingData = sortedMonths.map(function (m) { return monthlyData[m].emerging; });
        const decliningData = sortedMonths.map(function (m) { return monthlyData[m].declining; });

        if (edChart) edChart.destroy();

        edChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: sortedMonths,
                datasets: [
                    {
                        label: 'Emerging Keywords',
                        data: emergingData,
                        borderColor: '#06C755',
                        backgroundColor: 'rgba(6, 199, 85, 0.1)',
                        borderWidth: 2,
                        tension: 0.3,
                        fill: true
                    },
                    {
                        label: 'Declining Keywords',
                        data: decliningData,
                        borderColor: '#ff6b6b',
                        backgroundColor: 'rgba(255, 107, 107, 0.1)',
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
                    x: { title: { display: true, text: 'Month' } },
                    y: { beginAtZero: true, title: { display: true, text: 'Keyword Count' } }
                }
            }
        });
    }

    function edRenderNetGrowthChart(data) {
        const ctx = document.getElementById('ed-net-growth-chart').getContext('2d');
        const brandSummary = data.brandSummary || [];

        if (brandSummary.length === 0) {
            if (edNetGrowthChart) { edNetGrowthChart.destroy(); edNetGrowthChart = null; }
            return;
        }

        const labels = brandSummary.map(function (b) { return b.brand; });
        const netGrowthData = brandSummary.map(function (b) {
            return (b.total_emerging || 0) - (b.total_declining || 0);
        });
        const barColors = netGrowthData.map(function (v) { return v >= 0 ? '#06C755' : '#ff6b6b'; });

        if (edNetGrowthChart) edNetGrowthChart.destroy();

        edNetGrowthChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Net Growth',
                    data: netGrowthData,
                    backgroundColor: barColors,
                    borderColor: '#2d2d2d',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: function (context) {
                                const val = context.raw;
                                return 'Net Growth: ' + (val >= 0 ? '+' : '') + val;
                            }
                        }
                    }
                },
                scales: {
                    x: { title: { display: true, text: 'Brand' } },
                    y: { title: { display: true, text: 'Net Keyword Growth' } }
                }
            }
        });
    }

    function edRenderKeywordLists(data) {
        const keywords = data.keywords || [];
        const emergingList = document.getElementById('ed-emerging-list');
        const decliningList = document.getElementById('ed-declining-list');
        const emergingCountEl = document.getElementById('ed-emerging-count');
        const decliningCountEl = document.getElementById('ed-declining-count');

        const emergingKeywords = keywords.filter(function (k) { return k.type === 'emerging' && k.keyword; });
        const decliningKeywords = keywords.filter(function (k) { return k.type === 'declining' && k.keyword; });

        emergingKeywords.sort(function (a, b) {
            return (b.date_tracked || '').localeCompare(a.date_tracked || '');
        });
        decliningKeywords.sort(function (a, b) {
            return (b.date_tracked || '').localeCompare(a.date_tracked || '');
        });

        emergingCountEl.textContent = emergingKeywords.length;
        decliningCountEl.textContent = decliningKeywords.length;

        emergingList.innerHTML = emergingKeywords.length === 0
            ? '<p class="font-sm ed-no-data-text">No emerging keywords found for current filters.</p>'
            : emergingKeywords.map(function (k) {
                return '<div class="list-item ed-keyword-item ed-emerging-item">' +
                    '<div class="list-item-content">' +
                    '<div class="list-item-title"><span class="badge badge-admin">' + UI.escapeHtml(k.brand) + '</span> ' + UI.escapeHtml(k.keyword) + '</div>' +
                    '<div class="list-item-subtitle">Tracked: ' + UI.escapeHtml(k.date_tracked || k.month || 'N/A') + '</div>' +
                    '</div>' +
                    '<div class="list-item-actions"><span class="badge badge-success">↑ Emerging</span></div>' +
                    '</div>';
            }).join('');

        decliningList.innerHTML = decliningKeywords.length === 0
            ? '<p class="font-sm ed-no-data-text">No declining keywords found for current filters.</p>'
            : decliningKeywords.map(function (k) {
                return '<div class="list-item ed-keyword-item ed-declining-item">' +
                    '<div class="list-item-content">' +
                    '<div class="list-item-title"><span class="badge badge-admin">' + UI.escapeHtml(k.brand) + '</span> ' + UI.escapeHtml(k.keyword) + '</div>' +
                    '<div class="list-item-subtitle">Tracked: ' + UI.escapeHtml(k.date_tracked || k.month || 'N/A') + '</div>' +
                    '</div>' +
                    '<div class="list-item-actions"><span class="badge badge-danger">↓ Declining</span></div>' +
                    '</div>';
            }).join('');
    }

    function edRenderMonthlyTable(data) {
        const tbody = document.getElementById('ed-monthly-tbody');
        const trends = data.trends || [];

        if (trends.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="ed-empty-row">No monthly data available.</td></tr>';
            return;
        }

        trends.sort(function (a, b) {
            if (b.month !== a.month) return (b.month || '').localeCompare(a.month || '');
            return (a.brand || '').localeCompare(b.brand || '');
        });

        tbody.innerHTML = trends.map(function (t) {
            const emerging = t.emerging_count || 0;
            const declining = t.declining_count || 0;
            const net = emerging - declining;
            const trendIcon = net > 0 ? '↑' : net < 0 ? '↓' : '→';
            const trendClass = net > 0 ? 'text-success' : net < 0 ? 'text-danger' : 'text-muted';

            return '<tr>' +
                '<td><span class="badge badge-admin">' + UI.escapeHtml(t.brand) + '</span></td>' +
                '<td>' + UI.escapeHtml(t.month || 'N/A') + '</td>' +
                '<td class="text-success font-bold">' + emerging + '</td>' +
                '<td class="text-danger font-bold">' + declining + '</td>' +
                '<td class="' + trendClass + ' font-bold">' + (net >= 0 ? '+' : '') + net + '</td>' +
                '<td class="' + trendClass + ' font-bold">' + trendIcon + '</td>' +
                '</tr>';
        }).join('');
    }

    function edRenderBrandSummaryTable(data) {
        const tbody = document.getElementById('ed-brand-summary-tbody');
        const brandSummary = data.brandSummary || [];

        if (brandSummary.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="ed-empty-row">No brand summary data available.</td></tr>';
            return;
        }

        brandSummary.sort(function (a, b) {
            const netA = (a.total_emerging || 0) - (a.total_declining || 0);
            const netB = (b.total_emerging || 0) - (b.total_declining || 0);
            return netB - netA;
        });

        tbody.innerHTML = brandSummary.map(function (b) {
            const emerging = b.total_emerging || 0;
            const declining = b.total_declining || 0;
            const net = emerging - declining;
            const growthRate = declining > 0
                ? ((emerging - declining) / declining * 100).toFixed(1) + '%'
                : 'N/A';
            const statusBadge = net > 0
                ? '<span class="badge badge-success">Growing</span>'
                : net < 0
                    ? '<span class="badge badge-danger">Declining</span>'
                    : '<span class="badge badge-neutral">Stable</span>';

            return '<tr>' +
                '<td><span class="badge badge-admin">' + UI.escapeHtml(b.brand) + '</span></td>' +
                '<td class="text-success font-bold">' + emerging + '</td>' +
                '<td class="text-danger font-bold">' + declining + '</td>' +
                '<td class="' + (net >= 0 ? 'text-success' : 'text-danger') + ' font-bold">' + (net >= 0 ? '+' : '') + net + '</td>' +
                '<td>' + growthRate + '</td>' +
                '<td>' + (b.months_tracked || 0) + '</td>' +
                '<td>' + statusBadge + '</td>' +
                '</tr>';
        }).join('');
    }

    function edCollectFilters() {
        const brandSet = new Set();
        const monthSet = new Set();
        const trends = edAllData.trends || [];
        const keywords = edAllData.keywords || [];
        const summary = edAllData.summary || {};
        const brandSummary = summary.brand_summary || [];

        trends.forEach(function (t) {
            if (t.brand) brandSet.add(t.brand);
            if (t.month) monthSet.add(t.month);
        });
        keywords.forEach(function (k) {
            if (k.brand) brandSet.add(k.brand);
            if (k.month) monthSet.add(k.month);
        });
        brandSummary.forEach(function (b) {
            if (b.brand) brandSet.add(b.brand);
        });

        edAvailableBrands = [...brandSet].sort();
        edAvailableMonths = [...monthSet].sort();
    }

    function edApplyFilters() {
        const data = edGetFilteredData();
        edRenderSummaryCards({
            overall: (edAllData.summary && edAllData.summary.overall) || {},
            brandSummary: data.brandSummary
        });
        edRenderTrendChart(data);
        edRenderNetGrowthChart(data);
        edRenderKeywordLists(data);
        edRenderMonthlyTable(data);
        edRenderBrandSummaryTable(data);
    }

    function edResetFilters() {
        document.getElementById('ed-filter-brand').value = 'all';
        document.getElementById('ed-filter-month').value = 'all';
        edApplyFilters();
    }

    async function loadEmergingDeclining() {
        edShowLoading();
        try {
            const data = await fetchEmergingDecliningData();
            const hasData = Object.keys(data).length > 0 &&
                (data.summary || data.trends || data.keywords);

            if (!hasData) {
                edShowNoData();
                return;
            }

            edAllData = data;
            edCollectFilters();
            edPopulateFilters();
            edShowContent();
            edApplyFilters();
        } catch (error) {
            console.error('Error loading emerging vs declining:', error);
            edShowError(error.message || 'Failed to load data from Supabase.');
        }
    }

    window.loadEmergingDeclining = loadEmergingDeclining;
    window.edApplyFilters = edApplyFilters;
    window.edResetFilters = edResetFilters;
})();
