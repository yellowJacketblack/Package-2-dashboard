/* assets/js/purchase-keywords.js — Page 10: purchase keywords. */
(function () {
    'use strict';

    let pkAllKeywords = [];

    const IDS = { loading: 'pk-loading', error: 'pk-error', noData: 'pk-no-data', content: 'pk-content' };

    function pkShowLoading() { UI.setPageState(IDS, 'loading'); }
    function pkShowError(message) {
        const el = document.getElementById('pk-error-text');
        if (el) el.textContent = message;
        UI.setPageState(IDS, 'error');
    }
    function pkShowNoData() { UI.setPageState(IDS, 'noData'); }
    function pkShowContent() { UI.setPageState(IDS, 'content'); }

    async function fetchPurchaseKeywordsData() {
        const { data, error } = await supabaseClient
            .from('analysis_results')
            .select('*')
            .like('analysis_type', 'purchase_keywords_%')
            .order('computed_at', { ascending: false });
        if (error) throw error;

        const grouped = {};
        for (const row of data) {
            const key = row.analysis_type.replace('purchase_keywords_', '');
            if (!grouped[key]) grouped[key] = JSON.parse(row.results);
        }
        return grouped;
    }

    function pkRenderSummaryCards(data) {
        const summary = data.summary || {};
        UI.renderStatCards('pk-summary-cards', [
            { label: 'Total Keywords', value: summary.total_keywords || 0 },
            { label: 'Purchase Intent', value: summary.purchase_intent_count || 0, className: 'success' },
            { label: 'Comparison', value: summary.comparison_count || 0, className: 'info' },
            { label: 'Informational', value: summary.informational_count || 0, className: 'warning' },
            { label: 'Brands Analyzed', value: summary.brands_analyzed || 0 },
            { label: 'With Competitors', value: summary.keywords_with_competitors || 0 }
        ]);
    }

    function pkRenderTable(data) {
        const tbody = document.getElementById('pk-tbody');
        const countEl = document.getElementById('pk-count');
        tbody.innerHTML = '';

        const topData = data.top_keywords_overall || {};
        const keywords = topData.keywords || [];
        pkAllKeywords = keywords;

        const brandFilter = document.getElementById('pk-filter-brand').value.trim().toLowerCase();
        const intentFilter = document.getElementById('pk-filter-intent').value;

        let filtered = keywords;
        if (brandFilter) {
            filtered = filtered.filter(function (k) {
                return (k.brand || '').toLowerCase().includes(brandFilter);
            });
        }
        if (intentFilter !== 'all') {
            filtered = filtered.filter(function (k) { return k.intent === intentFilter; });
        }

        if (countEl) countEl.textContent = '(' + filtered.length + ')';

        if (filtered.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 30px; color: #666;">No keywords match your filters.</td></tr>';
            return;
        }

        filtered.forEach(function (item, idx) {
            const row = document.createElement('tr');
            row.innerHTML =
                '<td><strong>' + (idx + 1) + '</strong></td>' +
                '<td><span class="badge badge-admin">' + UI.escapeHtml(item.brand) + '</span></td>' +
                '<td>' + UI.escapeHtml(item.keyword) + '</td>' +
                '<td>' + UI.escapeHtml(item.tfidf_score) + '</td>' +
                '<td>' + UI.intentBadge(item.intent) + '</td>' +
                '<td>' + (item.competitor ? '<span class="badge badge-seller">' + UI.escapeHtml(item.competitor) + '</span>' : '<span style="color: #999;">—</span>') + '</td>';
            tbody.appendChild(row);
        });
    }

    function pkRenderTopPerBrand(data) {
        const container = document.getElementById('pk-top-per-brand');
        container.innerHTML = '';

        const topPerBrand = data.top_keyword_per_brand || {};
        const brands = Object.keys(topPerBrand);

        if (brands.length === 0) {
            container.innerHTML = '<p class="font-sm" style="color: #666;">No brand data available.</p>';
            return;
        }

        brands.forEach(function (brand) {
            const kw = topPerBrand[brand];
            const div = document.createElement('div');
            div.className = 'list-item';
            div.innerHTML =
                '<div class="list-item-content">' +
                '<div class="list-item-title"><span class="badge badge-admin">' + UI.escapeHtml(brand) + '</span> ' + UI.escapeHtml(kw.keyword) + '</div>' +
                '<div class="list-item-subtitle">TF-IDF: ' + UI.escapeHtml(kw.tfidf_score) + ' | ' + UI.intentBadge(kw.intent) +
                (kw.competitor ? ' | Competitor: ' + UI.escapeHtml(kw.competitor) : '') + '</div>' +
                '</div>';
            container.appendChild(div);
        });
    }

    function resetPkFilters() {
        document.getElementById('pk-filter-brand').value = '';
        document.getElementById('pk-filter-intent').value = 'all';
        loadPurchaseKeywords();
    }

    async function loadPurchaseKeywords() {
        pkShowLoading();
        try {
            const data = await fetchPurchaseKeywordsData();
            if (Object.keys(data).length === 0 || !data.summary) {
                pkShowNoData();
                return;
            }
            pkRenderSummaryCards(data);
            pkRenderTable(data);
            pkRenderTopPerBrand(data);
            pkShowContent();
        } catch (error) {
            console.error('Error loading purchase keywords:', error);
            pkShowError(error.message || 'Failed to load data from Supabase.');
        }
    }

    window.loadPurchaseKeywords = loadPurchaseKeywords;
    window.resetPkFilters = resetPkFilters;
})();
