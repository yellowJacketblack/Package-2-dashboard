/* assets/js/friday-report.js — Page 11 (admin) + roi-analysis.html (viewer). */
(function () {
    'use strict';

    const IDS = {
        loading: 'fr-loading', error: 'fr-error', errorText: 'fr-error-text',
        noData: 'fr-no-data', content: 'fr-content'
    };

    function showState(state) { UI.setPageState(IDS, state); }

    async function fetchAvailableWeeks() {
        const { data, error } = await supabaseClient
            .from('analysis_results')
            .select('date_range')
            .like('analysis_type', 'friday_roi_summary')
            .order('date_range', { ascending: false });
        if (error) throw error;
        const seen = {};
        const weeks = [];
        (data || []).forEach(function (row) {
            if (row.date_range && !seen[row.date_range]) {
                seen[row.date_range] = true;
                weeks.push(row.date_range);
            }
        });
        return weeks;
    }

    async function fetchMostRecentWeek() {
        const { data, error } = await supabaseClient
            .from('analysis_results')
            .select('date_range')
            .like('analysis_type', 'friday_roi_summary')
            .order('date_range', { ascending: false })
            .limit(1);
        if (error) throw error;
        return data && data.length > 0 ? data[0].date_range : null;
    }

    async function fetchFridayReport(weekEnding) {
        let query = supabaseClient
            .from('analysis_results')
            .select('*')
            .like('analysis_type', 'friday_roi_%');
        if (weekEnding) query = query.eq('date_range', weekEnding);

        const { data, error } = await query;
        if (error) throw error;

        const grouped = {};
        for (const row of data) {
            const key = row.analysis_type.replace('friday_roi_', '');
            if (!grouped[key]) grouped[key] = JSON.parse(row.results);
        }
        return grouped;
    }

    function renderSummary(data) {
        const summary = data.summary || {};
        const roiPct = summary.roi_percentage;
        UI.renderStatCards('fr-summary-cards', [
            { label: 'Total Revenue', value: '$' + Number(summary.total_revenue || 0).toFixed(2), className: 'success' },
            { label: 'Total Costs', value: '$' + Number(summary.total_costs || 0).toFixed(2), className: 'danger' },
            { label: 'Net Profit', value: '$' + Number(summary.net_profit || 0).toFixed(2), className: (summary.net_profit || 0) >= 0 ? 'success' : 'danger' },
            { label: 'ROI %', value: roiPct !== null && roiPct !== undefined ? roiPct + '%' : 'N/A', className: (roiPct || 0) >= 0 ? 'success' : 'danger' },
            { label: 'Total Sells', value: summary.total_sells || 0 },
            { label: 'Inventory Entries', value: summary.total_inventory_entries || 0 },
            { label: 'Strategies Acted On', value: (summary.strategies_acted_on || 0) + ' / ' + (summary.total_strategies || 0) },
            { label: 'Action Rate', value: (summary.action_rate || 0) + '%', className: (summary.action_rate || 0) >= 50 ? 'success' : 'warning' }
        ]);
    }

    function renderNarrative(data) {
        const narrative = data.narrative || {};
        const textEl = document.getElementById('fr-narrative-text');
        const breakdownEl = document.getElementById('fr-narrative-breakdown');
        if (!textEl || !breakdownEl) return;

        const text = narrative.narrative || 'No narrative available.';
        textEl.innerHTML = '<p>' + UI.escapeHtml(text).replace(/\n/g, '<br>') + '</p>';

        const breakdown = [
            { label: 'Seller Revenue', value: '$' + Number(narrative.total_revenue || 0).toFixed(2), cls: 'success' },
            { label: 'Seller Costs', value: '$' + Number(narrative.seller_costs || 0).toFixed(2), cls: 'danger' },
            { label: 'Seller Net Profit', value: '$' + Number(narrative.seller_net_profit || 0).toFixed(2), cls: (narrative.seller_net_profit || 0) >= 0 ? 'success' : 'danger' },
            { label: 'Admin Earnings', value: '$' + Number(narrative.admin_earnings || 0).toFixed(2), cls: 'info' }
        ];

        breakdownEl.innerHTML = breakdown.map(function (b) {
            return '<div class="fr-breakdown-item"><div class="fr-breakdown-label">' + UI.escapeHtml(b.label) +
                '</div><div class="fr-breakdown-value ' + b.cls + '">' + UI.escapeHtml(b.value) + '</div></div>';
        }).join('');
    }

    function renderRecommendations(data) {
        const container = document.getElementById('fr-recommendations');
        if (!container) return;

        const rec = data.recommendations;
        let items = [];
        if (Array.isArray(rec)) items = rec;
        else if (rec && Array.isArray(rec.recommendations)) items = rec.recommendations;
        else if (rec && typeof rec === 'object') items = Object.keys(rec).map(function (k) { return rec[k]; });

        if (items.length === 0) {
            container.innerHTML = '<p class="font-sm text-muted">No recommendations available.</p>';
            return;
        }

        container.innerHTML = items.map(function (item) {
            if (typeof item === 'string') {
                return '<div class="list-item"><div class="list-item-content"><div class="list-item-title">' +
                    UI.escapeHtml(item) + '</div></div></div>';
            }
            const title = item.title || item.recommendation || item.action || item.text || '';
            const detail = item.detail || item.description || item.reason || item.impact || '';
            return '<div class="list-item"><div class="list-item-content">' +
                '<div class="list-item-title">' + UI.escapeHtml(title) + '</div>' +
                (detail ? '<div class="list-item-subtitle">' + UI.escapeHtml(detail) + '</div>' : '') +
                '</div></div>';
        }).join('');
    }

    function renderCategory(categoryData, containerId) {
        const container = document.getElementById(containerId);
        if (!container) return;

        if (!categoryData || !categoryData.questions) {
            container.innerHTML = '<p class="font-sm text-muted">No data available for this category.</p>';
            return;
        }

        container.innerHTML = categoryData.questions.map(function (q) {
            let evidenceHtml = '';

            if (q.evidence) {
                if (Array.isArray(q.evidence) && q.evidence.length > 0) {
                    evidenceHtml = '<div class="fr-evidence"><strong>Evidence:</strong><ul>' +
                        q.evidence.map(function (e) {
                            if (e && typeof e === 'object') {
                                return '<li>' + Object.keys(e).map(function (k) {
                                    return UI.escapeHtml(k) + ': ' + UI.escapeHtml(e[k]);
                                }).join(', ') + '</li>';
                            }
                            return '<li>' + UI.escapeHtml(e) + '</li>';
                        }).join('') + '</ul></div>';
                } else if (typeof q.evidence === 'object' && Object.keys(q.evidence).length > 0) {
                    evidenceHtml = '<div class="fr-evidence"><strong>Evidence:</strong><ul>' +
                        Object.keys(q.evidence).map(function (key) {
                            const value = q.evidence[key];
                            if (Array.isArray(value)) {
                                return '<li>' + UI.escapeHtml(key) + ': ' + value.length + ' items</li>';
                            }
                            if (value && typeof value === 'object') {
                                return '<li>' + UI.escapeHtml(key) + ': ' + UI.escapeHtml(JSON.stringify(value)) + '</li>';
                            }
                            return '<li>' + UI.escapeHtml(key) + ': ' + UI.escapeHtml(value) + '</li>';
                        }).join('') + '</ul></div>';
                }
            }

            return '<div class="fr-question">' +
                '<div class="fr-question-header">' +
                '<span class="fr-question-number">Q' + UI.escapeHtml(q.id) + '</span>' +
                '<span class="fr-question-text">' + UI.escapeHtml(q.question) + '</span>' +
                '</div>' +
                '<div class="fr-question-answer">' + UI.answerBadge(q.answer) + '</div>' +
                '<div class="fr-question-details">' + UI.escapeHtml(q.details || '') + '</div>' +
                evidenceHtml +
                '</div>';
        }).join('');
    }

    function renderReport(data) {
        renderSummary(data);
        renderNarrative(data);
        renderRecommendations(data);
        renderCategory(data.category_1_direct_action, 'fr-category-1');
        renderCategory(data.category_2_effectiveness, 'fr-category-2');
        renderCategory(data.category_3_time_gap, 'fr-category-3');
        renderCategory(data.category_4_financial_impact, 'fr-category-4');
    }

    async function loadFridayReport() {
        showState('loading');
        try {
            const select = document.getElementById('fr-week-select');
            let week = select ? select.value : '';

            if (select) {
                const weeks = await fetchAvailableWeeks();
                if (weeks.length === 0) {
                    showState('noData');
                    return;
                }
                if (!week || weeks.indexOf(week) === -1) week = weeks[0];
                select.innerHTML = weeks.map(function (w) {
                    return '<option value="' + UI.escapeHtml(w) + '"' + (w === week ? ' selected' : '') + '>' +
                        UI.escapeHtml(w) + '</option>';
                }).join('');
            }

            const data = await fetchFridayReport(week);
            if (!data.summary) {
                showState('noData');
                return;
            }

            renderReport(data);
            showState('content');
        } catch (error) {
            console.error('Error loading Friday report:', error);
            const textEl = document.getElementById('fr-error-text');
            if (textEl) textEl.textContent = error.message || 'Failed to load report from Supabase.';
            showState('error');
        }
    }

    async function loadFridayReportViewer() {
        showState('loading');
        try {
            const accessGranted = await checkRoleAccess(['viewer', 'seller', 'administrator']);
            if (!accessGranted) return;

            const week = await fetchMostRecentWeek();
            if (!week) {
                showState('noData');
                return;
            }

            const data = await fetchFridayReport(week);
            if (!data.summary) {
                showState('noData');
                return;
            }

            renderReport(data);
            showState('content');
        } catch (error) {
            console.error('Error loading Friday report:', error);
            const textEl = document.getElementById('fr-error-text');
            if (textEl) textEl.textContent = error.message || 'Failed to load report from Supabase.';
            showState('error');
        }
    }

    window.loadFridayReport = loadFridayReport;
    window.loadFridayReportViewer = loadFridayReportViewer;
})();
