document.addEventListener('DOMContentLoaded', () => {
    const extractBtn = document.getElementById('extractBtn');
    const copyBtn = document.getElementById('copyBtn');
    const downloadBtn = document.getElementById('downloadBtn');
    const statusDiv = document.getElementById('status');
    const resultsDiv = document.getElementById('results');

    const modeRadios = document.getElementsByName('mode');
    const metadataOptions = document.getElementById('metadataOptions');
    const groupSelectorContainer = document.getElementById('groupSelectorContainer');
    const loadChatsBtn = document.getElementById('loadChatsBtn');
    const groupSelect = document.getElementById('groupSelect');

    const incName = document.getElementById('incName');
    const incAdmin = document.getElementById('incAdmin');
    const incSaved = document.getElementById('incSaved');
    const incCountry = document.getElementById('incCountry');

    let extractedData = [];

    // Toggle UI based on mode
    modeRadios.forEach(radio => {
        radio.addEventListener('change', (e) => {
            const val = e.target.value;
            if (val === 'specific_group') {
                groupSelectorContainer.style.display = 'flex';
                metadataOptions.style.display = 'block'; // Show metadata options for specific group too
            } else if (val === 'group') {
                groupSelectorContainer.style.display = 'none';
                metadataOptions.style.display = 'block';
            } else {
                groupSelectorContainer.style.display = 'none';
                metadataOptions.style.display = 'block'; // Global also supports metadata now (partially)
            }
        });
    });

    loadChatsBtn.addEventListener('click', async () => {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab || !tab.url.includes("web.whatsapp.com")) {
            statusDiv.textContent = "Open WhatsApp Web first.";
            return;
        }

        statusDiv.textContent = "Loading chats...";
        try {
            await chrome.scripting.executeScript({
                target: { tabId: tab.id },
                files: ['content.js']
            });

            chrome.tabs.sendMessage(tab.id, { action: "get_chats" }, (response) => {
                if (response && response.status === "success") {
                    const chats = response.data;
                    groupSelect.innerHTML = '<option value="">Select a group...</option>';
                    chats.forEach(chat => {
                        const option = document.createElement('option');
                        option.value = chat.title;
                        option.textContent = chat.title;
                        groupSelect.appendChild(option);
                    });
                    groupSelect.disabled = false;
                    statusDiv.textContent = `Loaded ${chats.length} chats.`;
                } else {
                    statusDiv.textContent = "Failed to load chats.";
                }
            });
        } catch (err) {
            statusDiv.textContent = "Error: " + err.message;
        }
    });

    extractBtn.addEventListener('click', async () => {
        const mode = Array.from(modeRadios).find(r => r.checked).value;
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

        if (!tab || !tab.url.includes("web.whatsapp.com")) {
            statusDiv.textContent = "Please open WhatsApp Web first.";
            return;
        }

        let groupName = null;
        if (mode === 'specific_group') {
            groupName = groupSelect.value;
            if (!groupName) {
                statusDiv.textContent = "Please select a group first.";
                return;
            }
        }

        statusDiv.textContent = "Extracting...";
        resultsDiv.innerHTML = '<div class="empty-state">Scanning...</div>';

        try {
            await chrome.scripting.executeScript({
                target: { tabId: tab.id },
                files: ['content.js']
            });

            chrome.tabs.sendMessage(tab.id, {
                action: "extract_numbers",
                mode: mode,
                groupName: groupName
            }, (response) => {
                if (chrome.runtime.lastError) {
                    statusDiv.textContent = "Error: " + chrome.runtime.lastError.message;
                    resultsDiv.innerHTML = '<div class="empty-state">Connection failed. Refresh page.</div>';
                    return;
                }

                if (response && response.status === "success") {
                    extractedData = response.data;
                    displayResults(extractedData, mode);
                } else {
                    statusDiv.textContent = response.message || "Extraction failed.";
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
        const text = extractedData.map(item => item.number).join('\n');
        navigator.clipboard.writeText(text).then(() => {
            const originalText = copyBtn.textContent;
            copyBtn.textContent = "Copied!";
            setTimeout(() => copyBtn.textContent = originalText, 1500);
        });
    });

    downloadBtn.addEventListener('click', () => {
        if (extractedData.length === 0) return;

        let csvContent = "data:text/csv;charset=utf-8,";

        // Header
        let headers = ["Number"];
        if (incName.checked) headers.push("Name");
        if (incAdmin.checked) headers.push("IsAdmin");
        if (incSaved.checked) headers.push("IsSaved");
        if (incCountry.checked) headers.push("CountryCode");

        csvContent += headers.join(",") + "\n";

        // Rows
        extractedData.forEach(item => {
            let row = [item.number];
            if (incName.checked) row.push(`"${item.name}"`);
            if (incAdmin.checked) row.push(item.isAdmin ? "Yes" : "No");
            if (incSaved.checked) row.push(item.isSaved ? "Yes" : "No");
            if (incCountry.checked) row.push(item.countryCode);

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

            let html = `<div class="item-row"><strong>${item.number}</strong></div>`;

            let metaHtml = '';
            if (incName.checked && item.name !== "Unknown") metaHtml += `<span>${item.name}</span>`;

            let tags = '';
            if (incAdmin.checked && item.isAdmin) tags += `<span class="tag tag-admin">Admin</span>`;
            if (incSaved.checked && item.isSaved) tags += `<span class="tag tag-saved">Saved</span>`;
            if (incCountry.checked && item.countryCode !== "Unknown") tags += `<span class="tag" style="background:#eee">${item.countryCode}</span>`;

            if (metaHtml || tags) {
                html += `<div class="item-row item-meta">${metaHtml} ${tags}</div>`;
            }

            div.innerHTML = html;
            resultsDiv.appendChild(div);
        });
    }
});
