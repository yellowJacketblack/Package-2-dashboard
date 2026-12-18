/* assets/js/administrator.js — admin shell: auth guard, sidebar, navigation, initial loads. */
(function () {
    'use strict';

    function showPage(pageId) {
        document.querySelectorAll('.admin-page').forEach(function (p) {
            p.classList.remove('active');
        });
        const page = document.getElementById(pageId);
        if (page) page.classList.add('active');

        document.querySelectorAll('.admin-nav-link').forEach(function (l) {
            l.classList.remove('active');
        });
        const link = document.querySelector('[data-page="' + pageId + '"]');
        if (link) link.classList.add('active');

        if (window.innerWidth <= 768) {
            document.getElementById('admin-sidebar').classList.remove('visible');
            document.getElementById('admin-content').classList.remove('sidebar-open');
        }
    }
    window.showPage = showPage;

    document.addEventListener('DOMContentLoaded', async function () {
        const accessGranted = await checkRoleAccess('administrator');
        if (!accessGranted) return;

        document.getElementById('admin-sidebar').classList.add('visible');
        document.getElementById('sidebar-toggle').classList.remove('hidden');
        document.getElementById('admin-content').classList.add('sidebar-open');

        document.getElementById('sidebar-toggle').addEventListener('click', function () {
            document.getElementById('admin-sidebar').classList.toggle('visible');
            document.getElementById('admin-content').classList.toggle('sidebar-open');
        });
        document.getElementById('sidebar-logout-btn').addEventListener('click', logout);

        loadPendingUsers();
        loadExistingUsers();
        setDefaultInventoryDate();
        setDefaultRoiDate();
        loadSearchStrategies();
        loadBrands();
        loadAlertsLog();
        loadPopularityData();
        loadPurchaseKeywords();
        loadBrandComparison();
        loadEmergingDeclining();
        loadKeywordDiscovery();
        loadFridayReport();
    });
})();
