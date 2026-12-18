/* assets/js/users.js — Page 1: pending users + role management. */
(function () {
    'use strict';

    async function loadPendingUsers() {
        const loadingEl = document.getElementById('pending-loading');
        const emptyEl = document.getElementById('pending-empty');
        const listEl = document.getElementById('pending-users-list');
        const badgeEl = document.getElementById('pending-badge');

        try {
            const { data: { session } } = await supabaseClient.auth.getSession();
            const response = await fetch(
                'https://imvpwcuzzjgcpikwgwqd.supabase.co/functions/v1/pending-users',
                {
                    method: 'GET',
                    headers: {
                        'Authorization': 'Bearer ' + session.access_token,
                        'apikey': SUPABASE_ANON_KEY
                    }
                }
            );
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || 'Failed to fetch pending users');

            loadingEl.classList.add('hidden');

            if (!result.pendingUsers || result.pendingUsers.length === 0) {
                emptyEl.classList.remove('hidden');
                if (badgeEl) badgeEl.style.display = 'none';
                return;
            }

            if (badgeEl) {
                badgeEl.textContent = result.pendingUsers.length;
                badgeEl.style.display = 'inline-block';
            }

            listEl.innerHTML = result.pendingUsers.map(function (user) {
                return `
                    <div class="user-card pending-card">
                        <div class="user-info">
                            <div class="user-id">
                                <strong>LINE User:</strong>
                                <span class="mono">${UI.escapeHtml(user.id.substring(0, 12))}...</span>
                            </div>
                            <div class="user-date">
                                <strong>Authenticated:</strong>
                                ${new Date(user.created_at).toLocaleDateString()}
                            </div>
                            ${user.last_sign_in_at ? `
                            <div class="user-date">
                                <strong>Last Login:</strong>
                                ${new Date(user.last_sign_in_at).toLocaleString()}
                            </div>` : ''}
                        </div>
                        <div class="role-assign-buttons">
                            <button class="btn btn-role-assign viewer" onclick="assignRole('${user.id}', 'viewer')">Assign as Viewer</button>
                            <button class="btn btn-role-assign seller" onclick="assignRole('${user.id}', 'seller')">Assign as Seller</button>
                            <button class="btn btn-role-assign administrator" onclick="assignRole('${user.id}', 'administrator')">Assign as Administrator</button>
                        </div>
                    </div>`;
            }).join('');
        } catch (err) {
            loadingEl.classList.add('hidden');
            listEl.innerHTML = UI.errorAlertHtml(err.message);
        }
    }

    async function assignRole(userId, role) {
        try {
            const { error } = await supabaseClient.from('user_profiles').insert([{
                line_user_id: userId,
                role: role,
                timezone: null,
                last_login: new Date().toISOString()
            }]);
            if (error) throw error;
            alert('User assigned as ' + role + '!');
            await loadPendingUsers();
            await loadExistingUsers();
        } catch (err) {
            alert('Failed to assign role: ' + err.message);
        }
    }

    async function loadExistingUsers() {
        const loadingEl = document.getElementById('existing-loading');
        const emptyEl = document.getElementById('existing-empty');
        const listEl = document.getElementById('existing-users-list');

        try {
            const { data: users, error } = await supabaseClient
                .from('user_profiles')
                .select('*')
                .order('created_at', { ascending: false });
            if (error) throw error;

            if (loadingEl) loadingEl.classList.add('hidden');

            if (!users || users.length === 0) {
                if (emptyEl) emptyEl.classList.remove('hidden');
                return;
            }

            listEl.innerHTML = users.map(function (user) {
                const uid = user.line_user_id || '';
                return `
                    <div class="user-card existing-card">
                        <div class="user-info">
                            <div class="user-id">
                                <strong>LINE User:</strong>
                                <span class="mono">${UI.escapeHtml(uid.substring(0, 12))}...</span>
                            </div>
                            <div class="user-role">
                                <strong>Current Role:</strong>
                                <span class="role-badge role-${UI.escapeHtml(user.role)}">${UI.escapeHtml(user.role)}</span>
                            </div>
                            <div class="user-date">
                                <strong>Last Login:</strong>
                                ${user.last_login ? new Date(user.last_login).toLocaleString() : 'Never'}
                            </div>
                            <div class="user-date">
                                <strong>Timezone:</strong>
                                ${UI.escapeHtml(user.timezone || 'Not set')}
                            </div>
                        </div>
                        <div class="role-change-section">
                            <label for="role-select-${UI.escapeHtml(uid)}">Change Role:</label>
                            <select id="role-select-${UI.escapeHtml(uid)}" class="role-select"
                                onchange="changeRole('${uid}', this.value)">
                                <option value="">-- Select --</option>
                                <option value="viewer">Viewer</option>
                                <option value="seller">Seller</option>
                                <option value="administrator">Administrator</option>
                            </select>
                        </div>
                    </div>`;
            }).join('');
        } catch (err) {
            if (loadingEl) loadingEl.classList.add('hidden');
            listEl.innerHTML = UI.errorAlertHtml(err.message);
        }
    }

    async function changeRole(userId, newRole) {
        if (!newRole) return;
        try {
            const { error } = await supabaseClient
                .from('user_profiles')
                .update({ role: newRole })
                .eq('line_user_id', userId);
            if (error) throw error;
            alert('Role changed to ' + newRole + '!');
            await loadExistingUsers();
        } catch (err) {
            alert('Failed to change role: ' + err.message);
            await loadExistingUsers();
        }
    }

    window.loadPendingUsers = loadPendingUsers;
    window.assignRole = assignRole;
    window.loadExistingUsers = loadExistingUsers;
    window.changeRole = changeRole;
})();
