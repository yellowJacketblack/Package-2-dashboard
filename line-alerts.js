/* assets/js/line-alerts.js — Page 8: LINE alerts log. */
(function () {
    'use strict';

    async function loadAlertsLog() {
        const listEl = document.getElementById('alerts-list');
        const emptyEl = document.getElementById('alerts-empty');
        const countEl = document.getElementById('alerts-count');

        if (listEl) listEl.innerHTML = UI.loadingHtml('Loading alerts...');

        try {
            let query = supabaseClient
                .from('line_alerts_log')
                .select('*')
                .order('alert_timestamp', { ascending: false })
                .limit(200);

            const dateStart = document.getElementById('alerts-filter-start').value;
            const dateEnd = document.getElementById('alerts-filter-end').value;
            const typeFilter = document.getElementById('alerts-filter-type').value;
            const statusFilter = document.getElementById('alerts-filter-status').value;

            if (dateStart) query = query.gte('alert_timestamp', dateStart + 'T00:00:00');
            if (dateEnd) query = query.lte('alert_timestamp', dateEnd + 'T23:59:59');
            if (typeFilter !== 'all') query = query.eq('alert_type', typeFilter);
            if (statusFilter !== 'all') query = query.eq('delivery_status', statusFilter);

            const { data, error } = await query;
            if (error) throw error;

            if (listEl) listEl.innerHTML = '';

            if (!data || data.length === 0) {
                if (emptyEl) emptyEl.classList.remove('hidden');
                if (countEl) countEl.textContent = '(0)';
                return;
            }

            if (emptyEl) emptyEl.classList.add('hidden');
            if (countEl) countEl.textContent = '(' + data.length + ')';

            listEl.innerHTML = data.map(function (alert) {
                const typeBadge = UI.alertTypeBadge(alert.alert_type);
                const statusBadge = UI.deliveryStatusBadge(alert.delivery_status);
                const timestamp = new Date(alert.alert_timestamp).toLocaleString();
                const recipient = alert.recipient_line_user_id
                    ? '<span class="mono">' + UI.escapeHtml(alert.recipient_line_user_id.substring(0, 12)) + '...</span>'
                    : '<span style="color: #999;">N/A</span>';
                const errorButton = alert.error_message
                    ? '<button class="btn btn-sm btn-danger" onclick="viewAlertError(\'' + alert.id + '\')">View Error</button>'
                    : '';
                const strategyLink = alert.strategy_id
                    ? '<span class="font-sm" style="color: #888;">Strategy: ' + UI.escapeHtml(alert.strategy_id.substring(0, 8)) + '...</span>'
                    : '';

                return `
                    <div class="list-item">
                        <div class="list-item-content">
                            <div class="list-item-title">
                                ${typeBadge}
                                ${statusBadge}
                                <span style="font-size: 0.9rem; color: #555;">${timestamp}</span>
                            </div>
                            <div class="list-item-subtitle">
                                Recipient: ${recipient}
                                ${strategyLink}
                            </div>
                        </div>
                        <div class="list-item-actions">${errorButton}</div>
                    </div>`;
            }).join('');
        } catch (err) {
            if (listEl) listEl.innerHTML = UI.errorAlertHtml(err.message);
        }
    }

    function resetAlertsFilters() {
        document.getElementById('alerts-filter-start').value = '';
        document.getElementById('alerts-filter-end').value = '';
        document.getElementById('alerts-filter-type').value = 'all';
        document.getElementById('alerts-filter-status').value = 'all';
        loadAlertsLog();
    }

    function viewAlertError(alertId) {
        UI.openModal('alert-error-modal');
        const content = document.getElementById('alert-error-modal-content');
        content.innerHTML = '<p>Loading error details...</p>';

        supabaseClient.from('line_alerts_log').select('*').eq('id', alertId).single()
            .then(function (result) {
                const data = result.data;
                if (result.error || !data) {
                    content.innerHTML = '<p>Error loading details.</p>';
                    return;
                }

                let html = '<div style="margin-bottom: 20px;">';
                html += '<p><strong>Alert Type:</strong> ' + UI.escapeHtml(data.alert_type) + '</p>';
                html += '<p><strong>Timestamp:</strong> ' + new Date(data.alert_timestamp).toLocaleString() + '</p>';
                html += '<p><strong>Status:</strong> ' + UI.escapeHtml(data.delivery_status) + '</p>';
                html += '<p><strong>Recipient:</strong> <span class="mono">' + UI.escapeHtml(data.recipient_line_user_id) + '</span></p>';
                if (data.strategy_id) {
                    html += '<p><strong>Strategy ID:</strong> <span class="mono">' + UI.escapeHtml(data.strategy_id) + '</span></p>';
                }
                html += '</div>';

                if (data.error_message) {
                    html += '<h4>Error Message</h4>';
                    html += '<pre style="background: var(--card-bg-alt); border: var(--sketch-border-thin); border-radius: 8px; padding: 15px; overflow-x: auto; font-size: 0.85rem; font-family: \'Courier New\', monospace; box-shadow: var(--sketch-shadow-sm);">' +
                        UI.escapeHtml(data.error_message) + '</pre>';
                } else {
                    html += '<p>No error message recorded.</p>';
                }

                content.innerHTML = html;
            });
    }

    function closeAlertErrorModal(event) {
        UI.closeModal('alert-error-modal', event);
    }

    window.loadAlertsLog = loadAlertsLog;
    window.resetAlertsFilters = resetAlertsFilters;
    window.viewAlertError = viewAlertError;
    window.closeAlertErrorModal = closeAlertErrorModal;
})();
