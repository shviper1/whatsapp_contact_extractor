document.addEventListener('DOMContentLoaded', () => {
    const extractBtn = document.getElementById('extractBtn');
    const copyBtn = document.getElementById('copyBtn');
    const downloadBtn = document.getElementById('downloadBtn');
    const statusDiv = document.getElementById('status');
    const resultsDiv = document.getElementById('results');

    const modeRadios = document.getElementsByName('mode');
    const metadataOptions = document.getElementById('metadataOptions');

    const incName = document.getElementById('incName');
    const incAdmin = document.getElementById('incAdmin');
    const incSaved = document.getElementById('incSaved');

    let extractedData = [];

    // Toggle metadata options based on mode
    modeRadios.forEach(radio => {
        radio.addEventListener('change', (e) => {
            if (e.target.value === 'group') {
                metadataOptions.style.display = 'flex';
            } else {
                metadataOptions.style.display = 'none';
            }
        });
    });

    extractBtn.addEventListener('click', async () => {
        const mode = Array.from(modeRadios).find(r => r.checked).value;

        // Get active tab
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

        if (!tab) {
            statusDiv.textContent = "Error: No active tab found.";
            return;
        }

        if (!tab.url.includes("web.whatsapp.com")) {
            statusDiv.textContent = "Please open WhatsApp Web first.";
            return;
        }

        statusDiv.textContent = mode === 'group' ? "Scanning Group..." : "Scanning Global...";
        resultsDiv.innerHTML = '<div class="empty-state">Scanning...</div>';

        // Inject script and extract
        try {
            await chrome.scripting.executeScript({
                target: { tabId: tab.id },
                files: ['content.js']
            });

            chrome.tabs.sendMessage(tab.id, { action: "extract_numbers", mode: mode }, (response) => {
                if (chrome.runtime.lastError) {
                    statusDiv.textContent = "Error: " + chrome.runtime.lastError.message;
                    resultsDiv.innerHTML = '<div class="empty-state">Connection failed. Refresh page.</div>';
                    return;
                }

                if (response && response.status === "success") {
                    extractedData = response.data;
                    displayResults(extractedData, mode);
                } else {
                    statusDiv.textContent = "Extraction failed.";
                    resultsDiv.innerHTML = '<div class="empty-state">No data returned.</div>';
                }
            });
        } catch (err) {
            console.error(err);
            statusDiv.textContent = "Error: " + err.message;
        }
    });

    copyBtn.addEventListener('click', () => {
        if (extractedData.length === 0) return;

        // Copy only numbers for simplicity, or formatted list?
        // User usually wants numbers for bulk messaging.
        const text = extractedData.map(item => item.number).join('\n');
        navigator.clipboard.writeText(text).then(() => {
            const originalText = copyBtn.textContent;
            copyBtn.textContent = "Copied!";
            setTimeout(() => copyBtn.textContent = originalText, 1500);
        });
    });

    downloadBtn.addEventListener('click', () => {
        if (extractedData.length === 0) return;

        const mode = Array.from(modeRadios).find(r => r.checked).value;
        let csvContent = "data:text/csv;charset=utf-8,";

        // Header
        let headers = ["Number"];
        if (mode === 'group') {
            if (incName.checked) headers.push("Name");
            if (incAdmin.checked) headers.push("IsAdmin");
            if (incSaved.checked) headers.push("IsSaved");
        }
        csvContent += headers.join(",") + "\n";

        // Rows
        extractedData.forEach(item => {
            let row = [item.number];
            if (mode === 'group') {
                if (incName.checked) row.push(`"${item.name}"`); // Quote name to handle commas
                if (incAdmin.checked) row.push(item.isAdmin ? "Yes" : "No");
                if (incSaved.checked) row.push(item.isSaved ? "Yes" : "No");
            }
            csvContent += row.join(",") + "\n";
        });

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "whatsapp_numbers.csv");
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    });

    function displayResults(data, mode) {
        statusDiv.textContent = `Found ${data.length} numbers`;
        resultsDiv.innerHTML = '';

        if (data.length === 0) {
            resultsDiv.innerHTML = '<div class="empty-state">No numbers found.</div>';
            copyBtn.disabled = true;
            downloadBtn.disabled = true;
            return;
        }

        copyBtn.disabled = false;
        downloadBtn.disabled = false;

        data.forEach(item => {
            const div = document.createElement('div');
            div.className = 'number-item';

            if (mode === 'group') {
                // Rich display
                let html = `<div class="item-row"><strong>${item.number}</strong></div>`;

                let metaHtml = '';
                if (incName.checked) metaHtml += `<span>${item.name}</span>`;

                let tags = '';
                if (incAdmin.checked && item.isAdmin) tags += `<span class="tag tag-admin">Admin</span>`;
                if (incSaved.checked && item.isSaved) tags += `<span class="tag tag-saved">Saved</span>`;

                if (metaHtml || tags) {
                    html += `<div class="item-row item-meta">${metaHtml} ${tags}</div>`;
                }

                div.innerHTML = html;
            } else {
                // Simple display
                div.textContent = item.number;
            }

            resultsDiv.appendChild(div);
        });
    }
});
