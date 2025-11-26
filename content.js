/**
 * WhatsApp Number Extractor - Content Script
 * Scrapes phone numbers from the current page DOM.
 */

(function () {
  // Prevent multiple injections
  if (window.hasRun) {
    return;
  }
  window.hasRun = true;

  const phoneRegex = /(?:\+|00)\d[\d\s-]{7,15}\d/g;

  /**
   * Main extraction function for Global Scan
   * @returns {Array<Object>} Array of objects { number, name: null, isAdmin: false, isSaved: false }
   */
  function extractGlobal() {
    const numbers = new Set();

    // 1. Chat List / Headers / Titles
    const titleElements = document.querySelectorAll('span[title]');
    titleElements.forEach(el => {
      const title = el.getAttribute('title');
      if (title) {
        const matches = title.match(phoneRegex);
        if (matches) {
          matches.forEach(num => numbers.add(cleanNumber(num)));
        }
      }
    });

    // 2. Message Bubbles
    const potentialContainers = document.querySelectorAll('div[role="row"], div[role="listitem"], .message-in, .message-out');
    potentialContainers.forEach(container => {
      const text = container.innerText;
      if (text) {
        const matches = text.match(phoneRegex);
        if (matches) {
          matches.forEach(num => numbers.add(cleanNumber(num)));
        }
      }
    });

    // Convert Set to Array of Objects
    return Array.from(numbers).map(num => ({
      number: num,
      name: "Unknown",
      isAdmin: false,
      isSaved: false
    }));
  }

  /**
   * Extraction function for Group Participants
   * @returns {Array<Object>} Array of objects { number, name, isAdmin, isSaved }
   */
  function extractGroupParticipants() {
    const participants = [];
    const processedNumbers = new Set();

    // Strategy: Look for the list items in the group info sidebar.
    // They usually have role="listitem" or specific classes.
    // We need to be careful to target the right sidebar.
    // The sidebar usually appears on the right.

    // We can look for elements that contain "Group Admin" text to identify the container, 
    // or just scan all list items that look like contacts.

    // Select all list items that might be participants
    // This is a heuristic: look for items with a specific height or structure common in WA Web sidebars
    const listItems = document.querySelectorAll('div[role="listitem"]');

    listItems.forEach(item => {
      const text = item.innerText;
      if (!text) return;

      // Check if this item looks like a participant row
      // It usually contains a name/number and potentially "Group Admin"

      // Extract potential number
      let number = null;
      let name = null;
      let isAdmin = false;
      let isSaved = false;

      // Check for Admin status
      if (text.toLowerCase().includes("group admin")) {
        isAdmin = true;
      }

      // Try to find the number in the text
      const matches = text.match(phoneRegex);
      if (matches && matches.length > 0) {
        // If we found a number in the text, it's likely the display name IS the number (unsaved)
        // OR the number is shown as secondary text (saved but number visible? rare in list view)
        // In the participant list, usually:
        // Saved: "John Doe" (number not always visible unless hovered or clicked) -> This is hard to get without interaction.
        // Unsaved: "+1 234 567" -> Name is the number.

        // HOWEVER, sometimes the number is in the 'title' attribute of a span even if name is shown.
        // Let's check for title attributes in this item.
        const titleSpan = item.querySelector('span[title]');
        if (titleSpan) {
          // If title looks like a number, that's our number.
          const title = titleSpan.getAttribute('title');
          if (title.match(phoneRegex)) {
            number = cleanNumber(title);
          }
        }

        // If we still don't have a number, but regex matched the text:
        if (!number) {
          number = cleanNumber(matches[0]);
        }

        // Determine Name and Saved status
        // If the visible text (excluding "Group Admin") is just the number, then it's unsaved.
        // If there is other text, it's likely a name.

        // Simple heuristic:
        // Split text by newlines.
        const lines = text.split('\n').map(l => l.trim()).filter(l => l);
        // The first line is usually the main display (Name or Number).
        const mainDisplay = lines[0];

        if (cleanNumber(mainDisplay) === number) {
          // Display is number -> Unsaved
          name = number; // Or "Unknown"
          isSaved = false;
        } else {
          // Display is not number -> Saved
          name = mainDisplay;
          isSaved = true;
        }

      } else {
        // No number found in text.
        // This might be a saved contact where the number is NOT shown in the list item text (common in some views).
        // But usually WA Web puts the number in a tooltip or title attribute if you hover?
        // Or maybe we can't get it easily without clicking.
        // For now, we skip items where we can't find a number.
        // UNLESS we can find it in attributes.
        const titleSpan = item.querySelector('span[title]');
        if (titleSpan) {
          const title = titleSpan.getAttribute('title');
          if (title && title.match(phoneRegex)) {
            number = cleanNumber(title);
            name = text.split('\n')[0]; // First line as name
            isSaved = true;
          }
        }
      }

      if (number && !processedNumbers.has(number)) {
        participants.push({
          number: number,
          name: name || "Unknown",
          isAdmin: isAdmin,
          isSaved: isSaved
        });
        processedNumbers.add(number);
      }
    });

    return participants;
  }

  /**
   * Cleans a phone number string
   * @param {string} rawNumber 
   * @returns {string} Normalized number (e.g., +1234567890)
   */
  function cleanNumber(rawNumber) {
    let cleaned = rawNumber.replace(/[\s\-\(\)]/g, '');
    return cleaned;
  }

  // Listen for messages from the popup
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "extract_numbers") {
      try {
        let data = [];
        if (request.mode === "group") {
          data = extractGroupParticipants();
        } else {
          data = extractGlobal();
        }
        sendResponse({ status: "success", data: data });
      } catch (error) {
        console.error("Extraction error:", error);
        sendResponse({ status: "error", message: error.toString() });
      }
    }
    return true;
  });

})();
