/* assets/js/brand-metadata.js — Page 7: brand CRUD. */
(function () {
    'use strict';

    async function loadBrands() {
        const listEl = document.getElementById('brand-list');
        const emptyEl = document.getElementById('brand-empty');
        const countEl = document.getElementById('brand-count');

        if (listEl) listEl.innerHTML = UI.loadingHtml('Loading brands...');

        try {
            const { data, error } = await supabaseClient
                .from('brand_metadata')
                .select('*')
                .order('brand_full_name', { ascending: true });
            if (error) throw error;

            if (listEl) listEl.innerHTML = '';

            if (!data || data.length === 0) {
                if (emptyEl) emptyEl.classList.remove('hidden');
                if (countEl) countEl.textContent = '(0)';
                return;
            }

            if (emptyEl) emptyEl.classList.add('hidden');
            if (countEl) countEl.textContent = '(' + data.length + ')';

            listEl.innerHTML = data.map(function (brand) {
                const fullName = brand.brand_full_name || '';
                const logoHtml = brand.logo_url
                    ? '<img src="' + UI.escapeHtml(brand.logo_url) + '" alt="' + UI.escapeHtml(fullName) + '" style="width: 50px; height: 50px; object-fit: contain; border: 2px solid #2d2d2d; border-radius: 8px; background: white; padding: 3px;">'
                    : '<div style="width: 50px; height: 50px; border: 2px solid #2d2d2d; border-radius: 8px; background: var(--card-bg-alt); display: flex; align-items: center; justify-content: center; font-size: 1.5rem; font-weight: bold; color: #888;">' +
                      UI.escapeHtml(fullName.charAt(0)) + '</div>';

                return `
                    <div class="list-item" style="align-items: flex-start;">
                        <div style="flex-shrink: 0; margin-right: 15px;">${logoHtml}</div>
                        <div class="list-item-content">
                            <div class="list-item-title">
                                <span class="badge badge-admin">${UI.escapeHtml(brand.brand_key)}</span>
                                ${UI.escapeHtml(fullName)}
                            </div>
                            <div class="list-item-subtitle">
                                ${brand.category ? 'Category: ' + UI.escapeHtml(brand.category) + ' | ' : ''}
                                ${brand.website ? '<a href="' + UI.escapeHtml(brand.website) + '" target="_blank" style="color: var(--info-color);">' + UI.escapeHtml(brand.website) + '</a> | ' : ''}
                                Added: ${new Date(brand.created_at).toLocaleDateString()}
                            </div>
                            ${brand.description ? '<div class="font-sm" style="margin-top: 8px; color: #555;">' + UI.escapeHtml(brand.description) + '</div>' : ''}
                        </div>
                        <div class="list-item-actions">
                            <button class="btn btn-sm btn-secondary" onclick="openEditBrandModal('${brand.id}')">Edit</button>
                        </div>
                    </div>`;
            }).join('');
        } catch (err) {
            if (listEl) listEl.innerHTML = UI.errorAlertHtml(err.message);
        }
    }

    function toggleBrandForm() {
        const form = document.getElementById('brand-form');
        const toggleBtn = document.getElementById('brand-form-toggle');

        if (form.style.display === 'none') {
            form.style.display = 'block';
            toggleBtn.textContent = '− Cancel';
        } else {
            form.style.display = 'none';
            toggleBtn.textContent = '+ Add Brand';
            resetBrandForm();
        }
    }

    async function submitBrand(event) {
        event.preventDefault();

        const submitBtn = document.getElementById('brand-submit-btn');
        const successAlert = document.getElementById('brand-success');
        const errorAlert = document.getElementById('brand-error');
        const successMsg = document.getElementById('brand-success-message');
        const errorMsg = document.getElementById('brand-error-message');

        successAlert.classList.add('hidden');
        errorAlert.classList.add('hidden');
        submitBtn.disabled = true;
        submitBtn.textContent = 'Saving...';

        const data = {
            brand_key: document.getElementById('brand-key').value.trim().toLowerCase(),
            brand_full_name: document.getElementById('brand-full-name').value.trim(),
            category: document.getElementById('brand-category').value.trim() || null,
            website: document.getElementById('brand-website').value.trim() || null,
            description: document.getElementById('brand-description').value.trim() || null,
            logo_url: document.getElementById('brand-logo-url').value.trim() || null
        };

        try {
            const { error } = await supabaseClient.from('brand_metadata').insert([data]);
            if (error) throw error;

            successMsg.textContent = 'Brand "' + data.brand_full_name + '" added successfully.';
            successAlert.classList.remove('hidden');
            toggleBrandForm();
            loadBrands();
        } catch (err) {
            errorMsg.textContent = err.message;
            errorAlert.classList.remove('hidden');
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Add Brand';
        }
    }

    function resetBrandForm() {
        document.getElementById('brand-form').reset();
        document.getElementById('brand-edit-id').value = '';
        document.getElementById('brand-success').classList.add('hidden');
        document.getElementById('brand-error').classList.add('hidden');
    }

    async function openEditBrandModal(brandId) {
        UI.openModal('brand-edit-modal');
        try {
            const { data, error } = await supabaseClient
                .from('brand_metadata')
                .select('*')
                .eq('id', brandId)
                .single();
            if (error) throw error;

            document.getElementById('edit-brand-id').value = data.id;
            document.getElementById('edit-brand-key').value = data.brand_key || '';
            document.getElementById('edit-brand-full-name').value = data.brand_full_name || '';
            document.getElementById('edit-brand-category').value = data.category || '';
            document.getElementById('edit-brand-website').value = data.website || '';
            document.getElementById('edit-brand-description').value = data.description || '';
            document.getElementById('edit-brand-logo-url').value = data.logo_url || '';
        } catch (err) {
            showBrandError('Failed to load brand for editing: ' + err.message);
            closeBrandEditModal();
        }
    }

    async function submitBrandEdit(event) {
        event.preventDefault();

        const submitBtn = document.getElementById('brand-edit-submit-btn');
        const brandId = document.getElementById('edit-brand-id').value;

        submitBtn.disabled = true;
        submitBtn.textContent = 'Saving...';

        const data = {
            brand_key: document.getElementById('edit-brand-key').value.trim().toLowerCase(),
            brand_full_name: document.getElementById('edit-brand-full-name').value.trim(),
            category: document.getElementById('edit-brand-category').value.trim() || null,
            website: document.getElementById('edit-brand-website').value.trim() || null,
            description: document.getElementById('edit-brand-description').value.trim() || null,
            logo_url: document.getElementById('edit-brand-logo-url').value.trim() || null,
            updated_at: new Date().toISOString()
        };

        try {
            const { error } = await supabaseClient
                .from('brand_metadata')
                .update(data)
                .eq('id', brandId);
            if (error) throw error;

            closeBrandEditModal();
            showBrandSuccess('Brand "' + data.brand_full_name + '" updated successfully.');
            loadBrands();
        } catch (err) {
            showBrandError('Failed to update brand: ' + err.message);
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Save Changes';
        }
    }

    async function deleteBrandFromModal() {
        const brandId = document.getElementById('edit-brand-id').value;
        const brandName = document.getElementById('edit-brand-full-name').value;

        if (!confirm('Are you sure you want to delete "' + brandName + '"? This cannot be undone.')) {
            return;
        }

        try {
            const { error } = await supabaseClient
                .from('brand_metadata')
                .delete()
                .eq('id', brandId);
            if (error) throw error;

            closeBrandEditModal();
            showBrandSuccess('Brand "' + brandName + '" deleted.');
            loadBrands();
        } catch (err) {
            showBrandError('Failed to delete brand: ' + err.message);
        }
    }

    function closeBrandEditModal(event) {
        UI.closeModal('brand-edit-modal', event);
    }

    function showBrandSuccess(message) {
        document.getElementById('brand-success-message').textContent = message;
        document.getElementById('brand-success').classList.remove('hidden');
    }

    function showBrandError(message) {
        document.getElementById('brand-error-message').textContent = message;
        document.getElementById('brand-error').classList.remove('hidden');
    }

    window.loadBrands = loadBrands;
    window.toggleBrandForm = toggleBrandForm;
    window.submitBrand = submitBrand;
    window.resetBrandForm = resetBrandForm;
    window.openEditBrandModal = openEditBrandModal;
    window.submitBrandEdit = submitBrandEdit;
    window.deleteBrandFromModal = deleteBrandFromModal;
    window.closeBrandEditModal = closeBrandEditModal;
})();
