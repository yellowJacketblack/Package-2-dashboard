/* assets/js/inventory-prompts.js — Page 2: ATPP inventory prompt entry. */
(function () {
    'use strict';

    function setDefaultInventoryDate() {
        const today = new Date().toISOString().split('T')[0];
        const field = document.getElementById('inv-date-captured');
        if (field && !field.value) field.value = today;
    }

    async function submitInventoryPrompt(event) {
        event.preventDefault();

        const submitBtn = document.getElementById('inventory-submit-btn');
        const successAlert = document.getElementById('inventory-success');
        const errorAlert = document.getElementById('inventory-error');
        const errorMsg = document.getElementById('inventory-error-message');

        successAlert.classList.add('hidden');
        errorAlert.classList.add('hidden');
        submitBtn.disabled = true;
        submitBtn.textContent = 'Saving...';

        const data = {
            brand: document.getElementById('inv-brand').value,
            keyword: document.getElementById('inv-keyword').value.trim(),
            category: document.getElementById('inv-category').value,
            search_volume_signal: document.getElementById('inv-signal').value,
            date_captured: document.getElementById('inv-date-captured').value,
            date_acquired: document.getElementById('inv-date-acquired').value || null,
            vendor: document.getElementById('inv-vendor').value.trim() || null,
            acquisition_location: document.getElementById('inv-location').value.trim() || null,
            acquisition_price: document.getElementById('inv-price').value
                ? parseFloat(document.getElementById('inv-price').value) : null
        };

        try {
            const { error } = await supabaseClient.from('inventory_prompts').insert([data]);
            if (error) throw error;
            successAlert.classList.remove('hidden');
            resetInventoryForm();
            loadRecentInventory();
        } catch (err) {
            errorMsg.textContent = err.message;
            errorAlert.classList.remove('hidden');
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Save to The Library';
        }
    }

    function resetInventoryForm() {
        document.getElementById('inventory-form').reset();
        setDefaultInventoryDate();
        document.getElementById('inventory-success').classList.add('hidden');
        document.getElementById('inventory-error').classList.add('hidden');
    }

    async function loadRecentInventory() {
        const listEl = document.getElementById('recent-inventory-list');
        if (!listEl) return;

        listEl.innerHTML = UI.loadingHtml('Loading recent entries...');

        try {
            const { data, error } = await supabaseClient
                .from('inventory_prompts')
                .select('*')
                .order('created_at', { ascending: false })
                .limit(5);
            if (error) throw error;

            if (!data || data.length === 0) {
                listEl.innerHTML = UI.emptyStateHtml(
                    'No Entries Yet',
                    'Inventory prompts will appear here after you submit the form above.'
                );
                return;
            }

            listEl.innerHTML = data.map(function (item) {
                return `
                    <div class="list-item">
                        <div class="list-item-content">
                            <div class="list-item-title">
                                <span class="badge badge-admin">${UI.escapeHtml(item.brand)}</span>
                                ${UI.escapeHtml(item.keyword)}
                            </div>
                            <div class="list-item-subtitle">
                                Category: ${UI.escapeHtml(item.category)} | Signal: ${UI.escapeHtml(item.search_volume_signal)} | Captured: ${UI.escapeHtml(item.date_captured)}
                                ${item.acquisition_price ? ' | Price: $' + UI.escapeHtml(item.acquisition_price) : ''}
                                ${item.vendor ? ' | Vendor: ' + UI.escapeHtml(item.vendor) : ''}
                            </div>
                        </div>
                    </div>`;
            }).join('');
        } catch (err) {
            listEl.innerHTML = UI.errorAlertHtml(err.message);
        }
    }

    window.submitInventoryPrompt = submitInventoryPrompt;
    window.resetInventoryForm = resetInventoryForm;
    window.loadRecentInventory = loadRecentInventory;
    window.setDefaultInventoryDate = setDefaultInventoryDate;
})();
