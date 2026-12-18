/* assets/js/roi-prompts.js — Page 5: Friday ROI cost entry. */
(function () {
    'use strict';

    function setDefaultRoiDate() {
        const today = new Date();
        const dayOfWeek = today.getDay();
        const daysToSubtract = (dayOfWeek - 5 + 7) % 7;
        const mostRecentFriday = new Date(today);
        mostRecentFriday.setDate(today.getDate() - daysToSubtract);

        const field = document.getElementById('roi-week-ending');
        if (field && !field.value) {
            field.value = mostRecentFriday.toISOString().split('T')[0];
        }
    }

    function calculateRoiTotal() {
        const merchandise = parseFloat(document.getElementById('roi-merchandise-cost').value) || 0;
        const shipping = parseFloat(document.getElementById('roi-shipping-cost').value) || 0;
        const travel = parseFloat(document.getElementById('roi-travel-cost').value) || 0;
        const services = parseFloat(document.getElementById('roi-services-cost').value) || 0;
        document.getElementById('roi-total-cost').value =
            '$' + (merchandise + shipping + travel + services).toFixed(2);
    }

    async function submitRoiPrompt(event) {
        event.preventDefault();

        const submitBtn = document.getElementById('roi-submit-btn');
        const successAlert = document.getElementById('roi-success');
        const errorAlert = document.getElementById('roi-error');
        const errorMsg = document.getElementById('roi-error-message');

        successAlert.classList.add('hidden');
        errorAlert.classList.add('hidden');
        submitBtn.disabled = true;
        submitBtn.textContent = 'Saving...';

        const data = {
            week_ending: document.getElementById('roi-week-ending').value,
            merchandise_cost: parseFloat(document.getElementById('roi-merchandise-cost').value),
            shipping_cost: parseFloat(document.getElementById('roi-shipping-cost').value),
            admin_travel_cost: parseFloat(document.getElementById('roi-travel-cost').value),
            admin_services_cost: parseFloat(document.getElementById('roi-services-cost').value)
        };

        try {
            const { error } = await supabaseClient.from('roi_prompts').insert([data]);
            if (error) throw error;
            successAlert.classList.remove('hidden');
            resetRoiForm();
            loadRecentRoi();
        } catch (err) {
            errorMsg.textContent = err.message;
            errorAlert.classList.remove('hidden');
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Save to The Library';
        }
    }

    function resetRoiForm() {
        document.getElementById('roi-form').reset();
        setDefaultRoiDate();
        calculateRoiTotal();
        document.getElementById('roi-success').classList.add('hidden');
        document.getElementById('roi-error').classList.add('hidden');
    }

    async function loadRecentRoi() {
        const listEl = document.getElementById('recent-roi-list');
        if (!listEl) return;

        listEl.innerHTML = UI.loadingHtml('Loading recent entries...');

        try {
            const { data, error } = await supabaseClient
                .from('roi_prompts')
                .select('*')
                .order('created_at', { ascending: false })
                .limit(5);
            if (error) throw error;

            if (!data || data.length === 0) {
                listEl.innerHTML = UI.emptyStateHtml(
                    'No Entries Yet',
                    'ROI prompts will appear here after you submit the form above.'
                );
                return;
            }

            listEl.innerHTML = data.map(function (item) {
                const total = Number(item.merchandise_cost || 0) + Number(item.shipping_cost || 0) +
                    Number(item.admin_travel_cost || 0) + Number(item.admin_services_cost || 0);
                return `
                    <div class="list-item">
                        <div class="list-item-content">
                            <div class="list-item-title">
                                <span class="badge badge-admin">Week Ending: ${UI.escapeHtml(item.week_ending)}</span>
                                Total: $${total.toFixed(2)}
                            </div>
                            <div class="list-item-subtitle">
                                Merchandise: $${Number(item.merchandise_cost || 0).toFixed(2)} |
                                Shipping: $${Number(item.shipping_cost || 0).toFixed(2)} |
                                Travel: $${Number(item.admin_travel_cost || 0).toFixed(2)} |
                                Services: $${Number(item.admin_services_cost || 0).toFixed(2)}
                            </div>
                        </div>
                    </div>`;
            }).join('');
        } catch (err) {
            listEl.innerHTML = UI.errorAlertHtml(err.message);
        }
    }

    window.setDefaultRoiDate = setDefaultRoiDate;
    window.calculateRoiTotal = calculateRoiTotal;
    window.submitRoiPrompt = submitRoiPrompt;
    window.resetRoiForm = resetRoiForm;
    window.loadRecentRoi = loadRecentRoi;
})();
