/* assets/js/search-strategies.js — Page 6: strategies log, evidence modal, acted-on evaluator. */
(function () {
    'use strict';

    async function loadSearchStrategies() {
        const listEl = document.getElementById('strategies-list');
        const emptyEl = document.getElementById('strategies-empty');
        const countEl = document.getElementById('strategies-count');

        if (listEl) listEl.innerHTML = UI.loadingHtml('Loading strategies...');

        try {
            let query = supabaseClient
                .from('search_strategies')
                .select('*')
                .order('strategy_date', { ascending: false })
                .order('created_at', { ascending: false });

            const dateStart = document.getElementById('strat-filter-start').value;
            const dateEnd = document.getElementById('strat-filter-end').value;
            const brandFilter = document.getElementById('strat-filter-brand').value.trim();
            const statusFilter = document.getElementById('strat-filter-status').value;

            if (dateStart) query = query.gte('strategy_date', dateStart);
            if (dateEnd) query = query.lte('strategy_date', dateEnd);
            if (brandFilter) query = query.ilike('brand', '%' + brandFilter + '%');
            if (statusFilter === 'acted-on') query = query.eq('acted_on', true);
            else if (statusFilter === 'not-acted-on') query = query.eq('acted_on', false);
            else if (statusFilter === 'pending') query = query.is('acted_on', null);

            const { data, error } = await query.limit(100);
            if (error) throw error;

            if (listEl) listEl.innerHTML = '';

            if (!data || data.length === 0) {
                if (emptyEl) emptyEl.classList.remove('hidden');
                if (countEl) countEl.textContent = '(0)';
                return;
            }

            if (emptyEl) emptyEl.classList.add('hidden');
            if (countEl) countEl.textContent = '(' + data.length + ')';

            listEl.innerHTML = data.map(function (item) {
                const statusBadge = UI.strategyStatusBadge(item.acted_on);
                const evidenceButton = item.acted_on_evidence
                    ? '<button class="btn btn-sm btn-secondary" onclick="viewEvidence(\'' + item.id + '\')">View Evidence</button>'
                    : '<span class="font-sm" style="color: #999;">No evidence</span>';

                return `
                    <div class="list-item">
                        <div class="list-item-content">
                            <div class="list-item-title">
                                <span class="badge badge-${item.strategy_type === 'ATPP' ? 'seller' : 'admin'}">${UI.escapeHtml(item.strategy_type)}</span>
                                <span class="badge badge-admin">${UI.escapeHtml(item.brand)}</span>
                                ${UI.escapeHtml(item.keyword)}
                                ${statusBadge}
                            </div>
                            <div class="list-item-subtitle">
                                ${UI.escapeHtml(item.strategy_date)} ${item.day_of_week ? '(' + UI.escapeHtml(item.day_of_week) + ')' : ''}
                                ${item.acted_on_date ? ' | Acted on: ' + UI.escapeHtml(item.acted_on_date) : ''}
                            </div>
                        </div>
                        <div class="list-item-actions" style="margin-left: 15px;">${evidenceButton}</div>
                    </div>`;
            }).join('');
        } catch (err) {
            if (listEl) listEl.innerHTML = UI.errorAlertHtml(err.message);
        }
    }

    function resetStrategyFilters() {
        document.getElementById('strat-filter-start').value = '';
        document.getElementById('strat-filter-end').value = '';
        document.getElementById('strat-filter-brand').value = '';
        document.getElementById('strat-filter-status').value = 'all';
        loadSearchStrategies();
    }

    function viewEvidence(strategyId) {
        UI.openModal('evidence-modal');
        const content = document.getElementById('evidence-modal-content');
        content.innerHTML = '<p>Loading...</p>';

        supabaseClient.from('search_strategies').select('*').eq('id', strategyId).single()
            .then(function (result) {
                const data = result.data;
                if (result.error || !data) {
                    content.innerHTML = '<p>Error loading evidence.</p>';
                    return;
                }

                let html = '<div style="margin-bottom: 20px;">';
                html += '<p><strong>Strategy Date:</strong> ' + UI.escapeHtml(data.strategy_date) + '</p>';
                html += '<p><strong>Brand:</strong> ' + UI.escapeHtml(data.brand) + '</p>';
                html += '<p><strong>Keyword:</strong> ' + UI.escapeHtml(data.keyword) + '</p>';
                html += '<p><strong>Type:</strong> ' + UI.escapeHtml(data.strategy_type) + '</p>';
                html += '<p><strong>Acted On:</strong> ' +
                    (data.acted_on === true ? 'Yes' : data.acted_on === false ? 'No' : 'Pending') + '</p>';
                if (data.acted_on_date) {
                    html += '<p><strong>Acted On Date:</strong> ' + UI.escapeHtml(data.acted_on_date) + '</p>';
                }
                html += '</div>';

                if (data.acted_on_evidence) {
                    html += '<h4>Evidence Details</h4>';
                    html += '<pre style="background: #f8f9fa; padding: 15px; border-radius: 5px; overflow-x: auto; font-size: 0.85rem;">' +
                        UI.escapeHtml(JSON.stringify(data.acted_on_evidence, null, 2)) + '</pre>';
                } else {
                    html += '<p>No evidence data available.</p>';
                }

                content.innerHTML = html;
            });
    }

    function closeEvidenceModal(event) {
        UI.closeModal('evidence-modal', event);
    }

    async function updateAllPendingStrategies() {
        const btn = document.getElementById('run-status-update-btn');
        const alertEl = document.getElementById('strategies-update-alert');
        const errorEl = document.getElementById('strategies-error');
        const titleEl = document.getElementById('strategies-update-title');
        const msgEl = document.getElementById('strategies-update-message');

        alertEl.classList.add('hidden');
        errorEl.classList.add('hidden');
        btn.disabled = true;
        btn.textContent = 'Running...';

        try {
            const { data: pendingStrategies, error: fetchError } = await supabaseClient
                .from('search_strategies')
                .select('*')
                .is('acted_on', null)
                .order('strategy_date', { ascending: false });
            if (fetchError) throw fetchError;

            if (!pendingStrategies || pendingStrategies.length === 0) {
                titleEl.textContent = 'Nothing to Update';
                msgEl.textContent = 'All strategies already have a status.';
                alertEl.classList.remove('hidden');
                return;
            }

            const oldestDate = pendingStrategies.reduce(function (min, s) {
                return s.strategy_date < min ? s.strategy_date : min;
            }, pendingStrategies[0].strategy_date);

            const results = await Promise.all([
                supabaseClient.from('inventory_prompts').select('*').gte('date_captured', oldestDate),
                supabaseClient.from('sell_prompts').select('*').gte('sell_date', oldestDate),
                supabaseClient.from('google_trends_uploads').select('*').gte('uploaded_at', oldestDate),
                supabaseClient.from('roi_prompts').select('*').gte('week_ending', oldestDate)
            ]);

            results.forEach(function (res) { if (res.error) throw res.error; });

            const inventory = results[0].data || [];
            const sells = results[1].data || [];
            const trends = results[2].data || [];
            const roi = results[3].data || [];

            let updatedCount = 0;
            let actedOnCount = 0;
            let notActedOnCount = 0;

            for (const strategy of pendingStrategies) {
                const result = evaluateStrategyActedOn(strategy, inventory, sells, trends, roi);
                const { error: updateError } = await supabaseClient
                    .from('search_strategies')
                    .update({
                        acted_on: result.actedOn,
                        acted_on_date: result.actedOn ? new Date().toISOString().split('T')[0] : null,
                        acted_on_evidence: result.evidence
                    })
                    .eq('id', strategy.id);

                if (updateError) {
                    console.error('Failed to update strategy ' + strategy.id + ':', updateError);
                    continue;
                }

                updatedCount++;
                if (result.actedOn === true) actedOnCount++;
                else if (result.actedOn === false) notActedOnCount++;
            }

            titleEl.textContent = 'Status Update Complete';
            msgEl.textContent = updatedCount + ' strategies evaluated. ' +
                actedOnCount + ' acted on, ' + notActedOnCount + ' not acted on.';
            alertEl.classList.remove('hidden');
            loadSearchStrategies();
        } catch (err) {
            document.getElementById('strategies-error-message').textContent = err.message;
            errorEl.classList.remove('hidden');
        } finally {
            btn.disabled = false;
            btn.textContent = 'Run Status Update';
        }
    }

    function evaluateStrategyActedOn(strategy, inventory, sells, trends, roi) {
        const strategyDate = new Date(strategy.strategy_date);
        const sevenDaysLater = new Date(strategyDate);
        sevenDaysLater.setDate(sevenDaysLater.getDate() + 7);

        const evidence = {
            strategy_date: strategy.strategy_date,
            brand: strategy.brand,
            keyword: strategy.keyword,
            strategy_type: strategy.strategy_type,
            checks: {},
            matched_entries: []
        };

        const matchingInventory = inventory.filter(function (item) {
            const itemDate = new Date(item.date_captured);
            const brandMatch = item.brand && strategy.brand &&
                item.brand.toLowerCase().includes(strategy.brand.toLowerCase());
            const keywordMatch = item.keyword && strategy.keyword &&
                (item.keyword.toLowerCase().includes(strategy.keyword.toLowerCase()) ||
                 strategy.keyword.toLowerCase().includes(item.keyword.toLowerCase()));
            const dateMatch = itemDate >= strategyDate && itemDate <= sevenDaysLater;
            return brandMatch && dateMatch && keywordMatch;
        });

        evidence.checks.inventory_match = {
            found: matchingInventory.length > 0,
            count: matchingInventory.length,
            entries: matchingInventory.map(function (i) {
                return { date: i.date_captured, brand: i.brand, keyword: i.keyword, vendor: i.vendor };
            })
        };
        if (matchingInventory.length > 0) {
            evidence.matched_entries.push({ type: 'inventory', count: matchingInventory.length });
        }

        const matchingSells = sells.filter(function (item) {
            const itemDate = new Date(item.sell_date);
            const brandMatch = item.brand && strategy.brand &&
                item.brand.toLowerCase().includes(strategy.brand.toLowerCase());
            const dateMatch = itemDate >= strategyDate && itemDate <= sevenDaysLater;
            return brandMatch && dateMatch;
        });

        evidence.checks.sell_match = {
            found: matchingSells.length > 0,
            count: matchingSells.length,
            entries: matchingSells.map(function (s) {
                return { date: s.sell_date, brand: s.brand, product: s.product, price: s.price, seller: s.seller_name };
            })
        };
        if (matchingSells.length > 0) {
            evidence.matched_entries.push({ type: 'sell', count: matchingSells.length });
        }

        if (strategy.strategy_type === 'Google Trends') {
            const matchingTrends = trends.filter(function (item) {
                const itemDate = new Date(item.uploaded_at);
                const brandMatch = item.brand && strategy.brand &&
                    item.brand.toLowerCase().includes(strategy.brand.toLowerCase());
                const dateMatch = itemDate >= strategyDate && itemDate <= sevenDaysLater;
                return brandMatch && dateMatch;
            });

            evidence.checks.google_trends_match = {
                found: matchingTrends.length > 0,
                count: matchingTrends.length,
                entries: matchingTrends.map(function (t) {
                    return { uploaded_at: t.uploaded_at, brand: t.brand, date_range: t.date_range };
                })
            };
            if (matchingTrends.length > 0) {
                evidence.matched_entries.push({ type: 'google_trends', count: matchingTrends.length });
            }
        }

        const matchingRoi = roi.filter(function (item) {
            const weekEnding = new Date(item.week_ending);
            const daysDiff = Math.abs((weekEnding - strategyDate) / (1000 * 60 * 60 * 24));
            return daysDiff <= 7;
        });

        const hasMerchandiseCost = matchingRoi.some(function (r) { return r.merchandise_cost > 0; });
        const hasShippingCost = matchingRoi.some(function (r) { return r.shipping_cost > 0; });
        const hasTravelCost = matchingRoi.some(function (r) { return r.admin_travel_cost > 0; });
        const hasServicesCost = matchingRoi.some(function (r) { return r.admin_services_cost > 0; });

        evidence.checks.roi_costs = {
            found: matchingRoi.length > 0,
            merchandise_cost_incurred: hasMerchandiseCost,
            shipping_cost_incurred: hasShippingCost,
            admin_travel_cost_incurred: hasTravelCost,
            admin_services_cost_incurred: hasServicesCost
        };

        const hasDirectAction = matchingInventory.length > 0 || matchingSells.length > 0;
        const hasTrendsAction = strategy.strategy_type === 'Google Trends' &&
            evidence.checks.google_trends_match && evidence.checks.google_trends_match.found;
        const hasCosts = hasMerchandiseCost || hasShippingCost;
        const hasOnlyCosts = hasCosts && !hasDirectAction && !hasTravelCost && !hasServicesCost;

        let actedOn = false;

        if (hasDirectAction || hasTrendsAction) {
            actedOn = true;
            evidence.determination = 'Acted On — direct action evidence found (inventory entry, sell entry, or Google Trends upload matching brand within 7 days)';
        } else if (hasOnlyCosts) {
            actedOn = false;
            evidence.determination = 'Not Acted On — costs incurred but no matching inventory or sell entries (partial action detected: merchandise/shipping costs only)';
        } else if (hasTravelCost || hasServicesCost) {
            actedOn = true;
            evidence.determination = 'Acted On — admin travel or services costs indicate action was taken';
        } else {
            actedOn = false;
            evidence.determination = 'Not Acted On — no matching entries or costs found within 7 days';
        }

        evidence.evaluated_at = new Date().toISOString();
        return { actedOn: actedOn, evidence: evidence };
    }

    window.loadSearchStrategies = loadSearchStrategies;
    window.resetStrategyFilters = resetStrategyFilters;
    window.viewEvidence = viewEvidence;
    window.closeEvidenceModal = closeEvidenceModal;
    window.updateAllPendingStrategies = updateAllPendingStrategies;
    window.getStatusBadge = UI.strategyStatusBadge;
})();
