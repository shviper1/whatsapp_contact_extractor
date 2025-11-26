document.addEventListener('DOMContentLoaded', () => {
    const extractBtn = document.getElementById('extractBtn');
    const copyBtn = document.getElementById('copyBtn');
    const downloadBtn = document.getElementById('downloadBtn');
    const statusDiv = document.getElementById('status');
    const resultsDiv = document.getElementById('results');

    let extractedNumbers = [];

    extractBtn.addEventListener('click', async () => {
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

        statusDiv.textContent = "Extracting...";
        resultsDiv.innerHTML = '<div class="empty-state">Scanning...</div>';

        // Inject script and extract
        try {
            // We use executeScript to ensure the content script is loaded
            await chrome.scripting.executeScript({
                target: { tabId: tab.id },
                files: ['content.js']
            });

            // Send message to content script
            chrome.tabs.sendMessage(tab.id, { action: "extract_numbers" }, (response) => {
                if (chrome.runtime.lastError) {
                    statusDiv.textContent = "Error: " + chrome.runtime.lastError.message;
                    resultsDiv.innerHTML = '<div class="empty-state">Connection failed. Refresh page.</div>';
                    return;
                }

                if (response && response.status === "success") {
                    extractedNumbers = response.data;
                    displayResults(extractedNumbers);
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
        if (extractedNumbers.length === 0) return;

        const text = extractedNumbers.join('\n');
        navigator.clipboard.writeText(text).then(() => {
            const originalText = copyBtn.textContent;
            copyBtn.textContent = "Copied!";
            setTimeout(() => copyBtn.textContent = originalText, 1500);
        });
    });

    downloadBtn.addEventListener('click', () => {
        if (extractedNumbers.length === 0) return;

        const csvContent = "number\n" + extractedNumbers.join("\n");
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", "numbers.csv");
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    });

    function displayResults(numbers) {
        statusDiv.textContent = `Found ${numbers.length} unique numbers`;
        resultsDiv.innerHTML = '';

        if (numbers.length === 0) {
            resultsDiv.innerHTML = '<div class="empty-state">No numbers found. Try scrolling chats.</div>';
            copyBtn.disabled = true;
            downloadBtn.disabled = true;
            return;
        }

        copyBtn.disabled = false;
        downloadBtn.disabled = false;

        numbers.forEach(num => {
            const div = document.createElement('div');
            div.className = 'number-item';
            div.textContent = num;
            resultsDiv.appendChild(div);
        });
    }
});
