// Background service worker
// Currently minimal as most logic is in popup and content script.
// Kept for future extensibility (e.g., context menus, alarms).

chrome.runtime.onInstalled.addListener(() => {
    console.log("WhatsApp Number Extractor installed.");
});
