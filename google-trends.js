/* assets/js/google-trends.js — Page 4: Google Trends CSV upload. */
(function () {
    'use strict';

    function previewCsvFile() {
        const fileInput = document.getElementById('gt-file');
        const previewContainer = document.getElementById('gt-preview-container');
        const previewEl = document.getElementById('gt-preview');
        const file = fileInput.files[0];

        if (!file) {
            previewContainer.classList.remove('is-visible');
            return;
        }

        const reader = new FileReader();
        reader.onload = function (e) {
            const lines = e.target.result.split('\n').filter(function (line) { return line.trim(); });

            if (lines.length === 0) {
                previewEl.innerHTML = '<p>CSV file appears to be empty.</p>';
                previewContainer.classList.add('is-visible');
                return;
            }

            const previewRows = lines.slice(0, 6);
            let html = '<table style="width: 100%; border-collapse: collapse; font-size: 0.85rem;">';

            previewRows.forEach(function (line, idx) {
                const cells = line.split(',').map(function (c) {
                    return c.trim().replace(/^"|"$/g, '');
                });
                const isHeader = idx === 0;
                html += '<tr' + (isHeader ? ' style="background: #e9ecef; font-weight: bold;"' : '') + '>';
                cells.forEach(function (cell) {
                    html += isHeader
                        ? '<th style="padding: 6px; border: 1px solid #dee2e6; text-align: left;">' + UI.escapeHtml(cell) + '</th>'
                        : '<td style="padding: 6px; border: 1px solid #dee2e6;">' + UI.escapeHtml(cell) + '</td>';
                });
                html += '</tr>';
            });

            html += '</table>';
            html += '<p class="font-sm" style="margin-top: 8px; color: #555;">Total rows in file: ' + lines.length + '</p>';

            previewEl.innerHTML = html;
            previewContainer.classList.add('is-visible');
        };

        reader.readAsText(file);
    }

    function parseCsvToJson(csvText) {
        const lines = csvText.split('\n').filter(function (line) { return line.trim(); });
        if (lines.length === 0) return [];

        let headerIdx = 0;
        for (let i = 0; i < Math.min(5, lines.length); i++) {
            const lower = lines[i].toLowerCase();
            if (lower.includes('date') || lower.includes('query') ||
                lower.includes('category') || lower.includes('rank')) {
                headerIdx = i;
                break;
            }
        }

        const headers = lines[headerIdx].split(',').map(function (h) {
            return h.trim().replace(/^"|"$/g, '');
        });
        const data = [];

        for (let i = headerIdx + 1; i < lines.length; i++) {
            const values = lines[i].split(',').map(function (v) {
                return v.trim().replace(/^"|"$/g, '');
            });
            if (values.length === headers.length || (values.length === 1 && values[0] === '')) {
                const row = {};
                headers.forEach(function (header, idx) {
                    row[header] = values[idx] || null;
                });
                data.push(row);
            }
        }

        return { headers: headers, rows: data, total_rows: data.length, raw_line_count: lines.length };
    }

    async function submitGoogleTrendsUpload(event) {
        event.preventDefault();

        const submitBtn = document.getElementById('gt-submit-btn');
        const successAlert = document.getElementById('gt-success');
        const errorAlert = document.getElementById('gt-error');
        const errorMsg = document.getElementById('gt-error-message');

        successAlert.classList.add('hidden');
        errorAlert.classList.add('hidden');
        submitBtn.disabled = true;
        submitBtn.textContent = 'Saving...';

        try {
            const file = document.getElementById('gt-file').files[0];
            if (!file) throw new Error('Please select a CSV file.');

            const csvText = await new Promise(function (resolve, reject) {
                const reader = new FileReader();
                reader.onload = function (e) { resolve(e.target.result); };
                reader.onerror = function () { reject(new Error('Failed to read file.')); };
                reader.readAsText(file);
            });

            const parsedData = parseCsvToJson(csvText);
            if (parsedData.rows.length === 0) {
                throw new Error('No data rows found in CSV. Check the file format.');
            }

            const dateStart = document.getElementById('gt-date-start').value;
            const dateEnd = document.getElementById('gt-date-end').value;

            const data = {
                brand: document.getElementById('gt-brand').value.trim(),
                date_range: dateStart + ' to ' + dateEnd,
                csv_content: {
                    csv_type: document.getElementById('gt-csv-type').value,
                    file_name: file.name,
                    headers: parsedData.headers,
                    row_count: parsedData.total_rows,
                    data: parsedData.rows
                }
            };

            const { error } = await supabaseClient.from('google_trends_uploads').insert([data]);
            if (error) throw error;

            successAlert.classList.remove('hidden');
            resetGoogleTrendsForm();
            loadRecentGoogleTrends();
        } catch (err) {
            errorMsg.textContent = err.message;
            errorAlert.classList.remove('hidden');
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Save to The Library';
        }
    }

    function resetGoogleTrendsForm() {
        document.getElementById('gt-form').reset();
        document.getElementById('gt-preview-container').classList.remove('is-visible');
        document.getElementById('gt-preview').innerHTML = '';
        document.getElementById('gt-success').classList.add('hidden');
        document.getElementById('gt-error').classList.add('hidden');
    }

    async function loadRecentGoogleTrends() {
        const listEl = document.getElementById('recent-gt-list');
        if (!listEl) return;

        listEl.innerHTML = UI.loadingHtml('Loading recent uploads...');

        try {
            const { data, error } = await supabaseClient
                .from('google_trends_uploads')
                .select('*')
                .order('uploaded_at', { ascending: false })
                .limit(5);
            if (error) throw error;

            if (!data || data.length === 0) {
                listEl.innerHTML = UI.emptyStateHtml(
                    'No Uploads Yet',
                    'Google Trends uploads will appear here after you submit the form above.'
                );
                return;
            }

            listEl.innerHTML = data.map(function (item) {
                const content = item.csv_content || {};
                return `
                    <div class="list-item">
                        <div class="list-item-content">
                            <div class="list-item-title">
                                <span class="badge badge-admin">${UI.escapeHtml(item.brand)}</span>
                                ${UI.escapeHtml(content.csv_type ? content.csv_type.replace(/_/g, ' ') : 'CSV')}
                            </div>
                            <div class="list-item-subtitle">
                                Range: ${UI.escapeHtml(item.date_range)} | Rows: ${UI.escapeHtml(content.row_count || 'N/A')}
                                ${content.file_name ? ' | File: ' + UI.escapeHtml(content.file_name) : ''}
                                | Uploaded: ${new Date(item.uploaded_at).toLocaleDateString()}
                            </div>
                        </div>
                    </div>`;
            }).join('');
        } catch (err) {
            listEl.innerHTML = UI.errorAlertHtml(err.message);
        }
    }

    window.previewCsvFile = previewCsvFile;
    window.submitGoogleTrendsUpload = submitGoogleTrendsUpload;
    window.resetGoogleTrendsForm = resetGoogleTrendsForm;
    window.loadRecentGoogleTrends = loadRecentGoogleTrends;
})();
