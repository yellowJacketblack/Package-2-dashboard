/* assets/js/ui.js — shared UI helpers: escaping, badges, page states, stat cards. */
(function () {
    'use strict';

    function escapeHtml(value) {
        if (value === null || value === undefined) return '';
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function el(id) { return document.getElementById(id); }
    function show(id) { const n = el(id); if (n) n.classList.remove('hidden'); }
    function hide(id) { const n = el(id); if (n) n.classList.add('hidden'); }
    function setVisible(id, visible) { visible ? show(id) : hide(id); }

    // ids = { loading, error, noData, content }
    function setPageState(ids, state) {
        ['loading', 'error', 'noData', 'content'].forEach(function (key) {
            const n = el(ids[key]);
            if (n) n.classList.toggle('hidden', key !== state);
        });
    }

    function loadingHtml(message) {
        return '<div class="loading"><div class="loading-spinner"></div><p>' +
            escapeHtml(message || 'Loading...') + '</p></div>';
    }

    function errorAlertHtml(message) {
        return '<div class="alert alert-danger"><p>Error: ' + escapeHtml(message) + '</p></div>';
    }

    function emptyStateHtml(title, body) {
        return '<div class="empty-state"><h3>' + escapeHtml(title) + '</h3><p>' +
            escapeHtml(body) + '</p></div>';
    }

    const BADGE_VARIANTS = {
        success: 'badge-success', danger: 'badge-danger', warning: 'badge-warning',
        info: 'badge-info', neutral: 'badge-neutral', admin: 'badge-admin',
        seller: 'badge-seller', pending: 'badge-pending'
    };

    function badge(text, variant) {
        const cls = BADGE_VARIANTS[variant] || variant || 'badge-neutral';
        return '<span class="badge ' + cls + '">' + text + '</span>';
    }

    function strategyStatusBadge(actedOn) {
        if (actedOn === true) return '<span class="badge badge-success">✓ Acted On</span>';
        if (actedOn === false) return '<span class="badge badge-danger">✗ Not Acted On</span>';
        return '<span class="badge badge-warning">pending Pending</span>';
    }

    function alertTypeBadge(type) {
        const map = {
            'daily strategy': 'badge-info', 'sell prompt': 'badge-seller',
            'inventory prompt': 'badge-admin', 'roi prompt': 'badge-warning'
        };
        return '<span class="badge ' + (map[type] || 'badge-neutral') + '">' +
            escapeHtml(type) + '</span>';
    }

    function deliveryStatusBadge(status) {
        const map = { success: 'badge-success', failed: 'badge-danger', pending: 'badge-pending' };
        const icon = status === 'success' ? 'success' : status === 'failed' ? 'x' : 'pending';
        return '<span class="badge ' + (map[status] || 'badge-neutral') + '">' +
            icon + ' ' + escapeHtml(status) + '</span>';
    }

    function intentBadge(intent) {
        const map = { purchase: 'badge-success', comparison: 'badge-info', informational: 'badge-neutral' };
        return '<span class="badge ' + (map[intent] || 'badge-neutral') + '">' +
            escapeHtml(intent) + '</span>';
    }

    function signalBadge(signal) {
        const map = {
            rising: 'badge-success', high: 'badge-info', medium: 'badge-neutral',
            low: 'badge-warning', 'very-low': 'badge-neutral', declining: 'badge-danger'
        };
        return '<span class="badge ' + (map[signal] || 'badge-neutral') + '">' +
            escapeHtml(signal) + '</span>';
    }

    function sourceBadge(source) {
        if (source === 'atpp') return '<span class="badge badge-admin">ATPP</span>';
        if (source === 'google_trends') return '<span class="badge badge-info">Google Trends</span>';
        return '<span class="badge badge-neutral">' + escapeHtml(source) + '</span>';
    }

    function scoreBadge(score) {
        let cls = 'badge-neutral';
        if (score >= 80) cls = 'badge-success';
        else if (score >= 65) cls = 'badge-info';
        else if (score >= 50) cls = 'badge-warning';
        else if (score < 35) cls = 'badge-danger';
        return '<span class="badge ' + cls + '">' + escapeHtml(score) + '</span>';
    }

    function answerBadge(answer) {
        if (!answer) return '<span class="badge badge-neutral">N/A</span>';
        const lower = String(answer).toLowerCase();
        if (lower.indexOf('yes') === 0) return '<span class="badge badge-success">✓ ' + escapeHtml(answer) + '</span>';
        if (lower.indexOf('no') === 0) return '<span class="badge badge-danger">✗ ' + escapeHtml(answer) + '</span>';
        return '<span class="badge badge-info">' + escapeHtml(answer) + '</span>';
    }

    function renderStatCards(containerId, cards) {
        const container = el(containerId);
        if (!container) return;
        container.innerHTML = '';
        cards.forEach(function (card) {
            const div = document.createElement('div');
            div.className = 'stat-card' + (card.className ? ' ' + card.className : '');
            div.innerHTML = '<div class="stat-value">' + escapeHtml(card.value) + '</div>' +
                '<div class="stat-label">' + escapeHtml(card.label) + '</div>';
            container.appendChild(div);
        });
    }

    function openModal(id) { show(id); }
    function closeModal(id, event) {
        if (event && event.target !== event.currentTarget) return;
        hide(id);
    }

    const CHART_COLORS = [
        '#e74c3c', '#3498db', '#2ecc71', '#f39c12',
        '#9b59b6', '#1abc9c', '#e67e22', '#34495e'
    ];

    window.UI = {
        escapeHtml: escapeHtml, show: show, hide: hide, setVisible: setVisible,
        setPageState: setPageState, loadingHtml: loadingHtml, errorAlertHtml: errorAlertHtml,
        emptyStateHtml: emptyStateHtml, badge: badge, strategyStatusBadge: strategyStatusBadge,
        alertTypeBadge: alertTypeBadge, deliveryStatusBadge: deliveryStatusBadge,
        intentBadge: intentBadge, signalBadge: signalBadge, sourceBadge: sourceBadge,
        scoreBadge: scoreBadge, answerBadge: answerBadge, renderStatCards: renderStatCards,
        openModal: openModal, closeModal: closeModal, CHART_COLORS: CHART_COLORS
    };
    window.escapeHtml = escapeHtml;
})();
