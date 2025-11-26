// Popup logic – no auth, no license, all features free

let usage = {
  extractionsUsed: 0,
};

document.addEventListener('DOMContentLoaded', async () => {
  const authCheck = document.getElementById('authCheck');
  const mainApp = document.getElementById('mainApp');

  if (authCheck) authCheck.style.display = 'none';
  if (mainApp) mainApp.style.display = 'block';

  setupUserHeader();
  await loadUsageFromStorage();
  setupEventListeners();
});

function setupUserHeader() {
  const userNameEl = document.getElementById('userName');
  const avatarEl = document.getElementById('userAvatar');

  if (userNameEl) userNameEl.textContent = 'Guest user';
  if (avatarEl) {
    // keep existing SVG/avatar if any – nothing extra needed
  }

  const badge = document.getElementById('tierBadge');
  if (badge) {
    badge.textContent = 'UNLIMITED';
    badge.style.background = '#ffd700';
    badge.style.color = '#000';
  }
}

function loadUsageFromStorage() {
  return new Promise((resolve) => {
    chrome.storage.local.get(['extractionsUsed'], (result) => {
      usage.extractionsUsed = result.extractionsUsed || 0;
      updateUsageUI();
      resolve();
    });
  });
}

function incrementExtractionCount() {
  usage.extractionsUsed += 1;
  chrome.storage.local.set({ extractionsUsed: usage.extractionsUsed });
  updateUsageUI();
}

function updateUsageUI() {
  const extractionCountEl = document.getElementById('extractionCount');
  if (extractionCountEl) {
    extractionCountEl.textContent = `${usage.extractionsUsed}`;
  }
}

function setupEventListeners() {
  const extractBtn = document.getElementById('extractBtn');
  const copyBtn = document.getElementById('copyBtn');
  const downloadBtn = document.getElementById('downloadBtn');
  const statusDiv = document.getElementById('status');
  const resultsDiv = document.getElementById('results');

  const modeRadios = document.getElementsByName('mode');

  const incName = document.getElementById('incName');
  const incAdmin = document.getElementById('incAdmin');
  const incSaved = document.getElementById('incSaved');
  const incCountry = document.getElementById('incCountry');

  // Filter controls
  const filterUnique = document.getElementById('filterUnique');
  const filterAdminsOnly = document.getElementById('filterAdminsOnly');
  const filterUnsaved = document.getElementById('filterUnsaved');
  const countryFilterInput = document.getElementById('countryFilter');
  const autoScrollGroup = document.getElementById('autoScrollGroup');

  let extractedData = [];

  // Extract
  extractBtn.addEventListener('click', async () => {
    const mode = Array.from(modeRadios).find((r) => r.checked).value;
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab || !tab.url.includes('web.whatsapp.com')) {
      statusDiv.textContent = '⚠️ Please open WhatsApp Web first.';
      return;
    }

    statusDiv.textContent = 'Extracting...';
    resultsDiv.innerHTML = '<div class="empty-state">Scanning...</div>';

    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js'],
      });

      chrome.tabs.sendMessage(
        tab.id,
        {
          action: 'extract_numbers',
          mode: mode,
          options: {
            autoScroll: mode === 'group' && autoScrollGroup ? autoScrollGroup.checked : false,
            filterAdminsOnly: filterAdminsOnly ? filterAdminsOnly.checked : false,
          },
        },
        async (response) => {
          if (chrome.runtime.lastError) {
            statusDiv.textContent = 'Error: ' + chrome.runtime.lastError.message;
            resultsDiv.innerHTML =
              '<div class="empty-state">Connection failed. Refresh WhatsApp Web.</div>';
            return;
          }

          if (response && response.status === 'success') {
            // Apply filters to raw data
            extractedData = applyFilters(response.data || [], {
              uniqueOnly: filterUnique ? filterUnique.checked : true,
              adminsOnly: filterAdminsOnly ? filterAdminsOnly.checked : false,
              unsavedOnly: filterUnsaved ? filterUnsaved.checked : false,
              countryFilter: countryFilterInput ? countryFilterInput.value : '',
            });

            displayResults(
              extractedData,
              mode,
              incName,
              incAdmin,
              incSaved,
              incCountry,
              resultsDiv,
              copyBtn,
              downloadBtn,
              statusDiv
            );

            incrementExtractionCount();
          } else {
            statusDiv.textContent = (response && response.message) || 'Extraction failed.';
            resultsDiv.innerHTML =
              '<div class="empty-state">No data returned.</div>';
          }
        }
      );
    } catch (err) {
      console.error(err);
      statusDiv.textContent = 'Error: ' + err.message;
    }
  });

  // Copy
  copyBtn.addEventListener('click', () => {
    if (extractedData.length === 0) return;
    const text = extractedData.map((item) => item.number).join('\n');
    navigator.clipboard.writeText(text).then(() => {
      const originalText = copyBtn.textContent;
      copyBtn.textContent = '✓ Copied!';
      setTimeout(() => (copyBtn.textContent = originalText), 1500);
    });
  });

  // Download CSV
  downloadBtn.addEventListener('click', () => {
    if (extractedData.length === 0) return;

    let csvContent = 'data:text/csv;charset=utf-8,';

    const headers = ['Number'];
    if (incName.checked) headers.push('Name');
    if (incAdmin.checked) headers.push('IsAdmin');
    if (incSaved.checked) headers.push('IsSaved');
    if (incCountry.checked) headers.push('CountryCode');

    csvContent += headers.join(',') + '\n';

    extractedData.forEach((item) => {
      const row = [item.number];
      if (incName.checked) row.push(`"${item.name}"`);
      if (incAdmin.checked) row.push(item.isAdmin ? 'Yes' : 'No');
      if (incSaved.checked) row.push(item.isSaved ? 'Yes' : 'No');
      if (incCountry.checked) row.push(item.countryCode);

      csvContent += row.join(',') + '\n';
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', 'whatsapp_numbers_' + Date.now() + '.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  });
}

// Apply filtering (unique, admins, unsaved, country codes) to extracted data
function applyFilters(data, { uniqueOnly, adminsOnly, unsavedOnly, countryFilter }) {
  let result = Array.isArray(data) ? [...data] : [];

  // Admin filter (only meaningful for group mode, but safe globally)
  if (adminsOnly) {
    result = result.filter((item) => item.isAdmin);
  }

  // Unsaved only
  if (unsavedOnly) {
    result = result.filter((item) => !item.isSaved);
  }

  // Country code filter: supports comma separated list like "+880, +91"
  if (countryFilter) {
    const rawCodes = countryFilter
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);
    if (rawCodes.length > 0) {
      result = result.filter((item) => {
        const cc = (item.countryCode || '').toString();
        return rawCodes.some((code) => cc.startsWith(code));
      });
    }
  }

  // Unique numbers only
  if (uniqueOnly) {
    const seen = new Set();
    result = result.filter((item) => {
      if (!item || !item.number) return false;
      if (seen.has(item.number)) return false;
      seen.add(item.number);
      return true;
    });
  }

  return result;
}

function displayResults(
  data,
  mode,
  incName,
  incAdmin,
  incSaved,
  incCountry,
  resultsDiv,
  copyBtn,
  downloadBtn,
  statusDiv
) {
  statusDiv.textContent = `✓ Found ${data.length} numbers`;
  resultsDiv.innerHTML = '';

  if (data.length === 0) {
    resultsDiv.innerHTML =
      '<div class="empty-state">No numbers found. Try scrolling the chat list first.</div>';
    copyBtn.disabled = true;
    downloadBtn.disabled = true;
    return;
  }

  copyBtn.disabled = false;
  downloadBtn.disabled = false;

  data.forEach((item) => {
    const div = document.createElement('div');
    div.className = 'number-item';

    let html = `<div class="item-row"><strong>${item.number}</strong></div>`;

    let metaHtml = '';
    if (incName.checked && item.name !== 'Unknown') metaHtml += `<span>${item.name}</span>`;

    let tags = '';
    if (incAdmin.checked && item.isAdmin) tags += `<span class="tag tag-admin">Admin</span>`;
    if (incSaved.checked && item.isSaved) tags += `<span class="tag tag-saved">Saved</span>`;
    if (incCountry.checked && item.countryCode !== 'Unknown')
      tags += `<span class="tag" style="background:#eee">${item.countryCode}</span>`;

    if (metaHtml || tags) {
      html += `<div class="item-row item-meta">${metaHtml} ${tags}</div>`;
    }

    div.innerHTML = html;
    resultsDiv.appendChild(div);
  });
}


