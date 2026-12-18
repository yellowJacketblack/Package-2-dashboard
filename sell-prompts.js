/* assets/js/sell-prompts.js — Page 3: sell entry form. Shared by administrator.html and seller.html. */
(function () {
    'use strict';

    function hasBinaryToggle() {
        return !!document.getElementById('sell-toggle-yes');
    }

    function toggleSellForm(answer) {
        if (!hasBinaryToggle()) return;
        const yesBtn = document.getElementById('sell-toggle-yes');
        const noBtn = document.getElementById('sell-toggle-no');
        const details = document.getElementById('sell-details-section');
        const submitBtn = document.getElementById('sell-submit-btn');

        if (answer === 'yes') {
            yesBtn.classList.add('selected-yes');
            yesBtn.classList.remove('selected-no');
            noBtn.classList.remove('selected-yes', 'selected-no');
            details.classList.add('is-visible');
            submitBtn.disabled = false;
        } else {
            noBtn.classList.add('selected-no');
            noBtn.classList.remove('selected-yes');
            yesBtn.classList.remove('selected-yes', 'selected-no');
            details.classList.remove('is-visible');
            submitBtn.disabled = true;
        }
    }

    function toggleSocialMediaField() {
        const channelEl = document.getElementById('sell-channel');
        const group = document.getElementById('social-media-group');
        const input = document.getElementById('sell-social-media');
        if (!channelEl || !group || !input) return;

        if (channelEl.value === 'Social Media') {
            group.classList.add('is-visible');
            input.required = true;
        } else {
            group.classList.remove('is-visible');
            input.required = false;
            input.value = '';
        }
    }

    async function submitSellPrompt(event) {
        event.preventDefault();

        const submitBtn = document.getElementById('sell-submit-btn');
        const successAlert = document.getElementById('sell-success');
        const errorAlert = document.getElementById('sell-error');
        const errorMsg = document.getElementById('sell-error-message');

        successAlert.classList.add('hidden');
        errorAlert.classList.add('hidden');
        if (!submitBtn.dataset.label) submitBtn.dataset.label = submitBtn.textContent;
        submitBtn.disabled = true;
        submitBtn.textContent = 'Saving...';

        const dateChoice = document.getElementById('sell-date').value;
        let sellDate;
        if (dateChoice === 'today') {
            sellDate = new Date().toISOString().split('T')[0];
        } else if (dateChoice === 'yesterday') {
            const yesterday = new Date();
            yesterday.setDate(yesterday.getDate() - 1);
            sellDate = yesterday.toISOString().split('T')[0];
        }

        const data = {
            seller_name: document.getElementById('sell-seller-name').value.trim(),
            city: document.getElementById('sell-city').value.trim(),
            state: document.getElementById('sell-state').value.trim(),
            sell_date: sellDate,
            sell_time: document.getElementById('sell-time').value,
            brand: document.getElementById('sell-brand').value.trim(),
            product: document.getElementById('sell-product').value,
            sales_channel: document.getElementById('sell-channel').value,
            social_media_site: document.getElementById('sell-social-media').value.trim() || null,
            price: parseFloat(document.getElementById('sell-price').value)
        };

        try {
            const { error } = await supabaseClient.from('sell_prompts').insert([data]);
            if (error) throw error;

            successAlert.classList.remove('hidden');
            resetSellForm();
            if (document.getElementById('recent-sells-list')) loadRecentSells();
        } catch (err) {
            errorMsg.textContent = err.message;
            errorAlert.classList.remove('hidden');
        } finally {
            submitBtn.textContent = submitBtn.dataset.label;
            submitBtn.disabled = hasBinaryToggle() &&
                !document.getElementById('sell-details-section').classList.contains('is-visible');
        }
    }

    function resetSellForm() {
        document.getElementById('sell-form').reset();
        if (hasBinaryToggle()) toggleSellForm('no');
        toggleSocialMediaField();
        document.getElementById('sell-success').classList.add('hidden');
        document.getElementById('sell-error').classList.add('hidden');
    }

    async function loadRecentSells() {
        const listEl = document.getElementById('recent-sells-list');
        if (!listEl) return;

        listEl.innerHTML = UI.loadingHtml('Loading recent entries...');

        try {
            const { data, error } = await supabaseClient
                .from('sell_prompts')
                .select('*')
                .order('created_at', { ascending: false })
                .limit(5);
            if (error) throw error;

            if (!data || data.length === 0) {
                listEl.innerHTML = UI.emptyStateHtml(
                    'No Entries Yet',
                    'Sell prompts will appear here after you submit the form above.'
                );
                return;
            }

            listEl.innerHTML = data.map(function (item) {
                return `
                    <div class="list-item">
                        <div class="list-item-content">
                            <div class="list-item-title">
                                <span class="badge badge-seller">${UI.escapeHtml(item.brand)}</span>
                                ${UI.escapeHtml(item.product)} - ${UI.escapeHtml(item.price)}
                            </div>
                            <div class="list-item-subtitle">
                                Seller: ${UI.escapeHtml(item.seller_name)} | ${UI.escapeHtml(item.city)}, ${UI.escapeHtml(item.state)} | ${UI.escapeHtml(item.sell_date)} at ${UI.escapeHtml(item.sell_time)}
                                ${item.sales_channel ? ' | Channel: ' + UI.escapeHtml(item.sales_channel) : ''}
                                ${item.social_media_site ? ' (' + UI.escapeHtml(item.social_media_site) + ')' : ''}
                            </div>
                        </div>
                    </div>`;
            }).join('');
        } catch (err) {
            listEl.innerHTML = UI.errorAlertHtml(err.message);
        }
    }

    window.toggleSellForm = toggleSellForm;
    window.toggleSocialMediaField = toggleSocialMediaField;
    window.submitSellPrompt = submitSellPrompt;
    window.resetSellForm = resetSellForm;
    window.loadRecentSells = loadRecentSells;
})();
