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
   * Helper to extract country code
   * @param {string} number 
   * @returns {string} Country code or "Unknown"
   */
  function getCountryCode(number) {
    // Basic heuristic: starts with +
    if (number.startsWith('+')) {
      // Grab first 1-4 digits
      // e.g. +1... +880... +44...
      // We can just return the first few chars, or try to be smarter.
      // Let's return the first 4 chars max as a loose code if we don't have a DB.
      // But usually country code is 1-3 digits.
      // Let's just take the first 4 chars for now (e.g. +880)
      return number.substring(0, 4).trim();
    }
    return "Unknown";
  }

  /**
   * Scrapes the list of visible chats from the sidebar
   * @returns {Array<{title: string, element: HTMLElement}>}
   */
  function getChatList() {
    // Chat list items usually have role="row" or specific classes in the left pane.
    // The left pane usually has an aria-label "Chat list" or similar.
    const chatListPane = document.querySelector('div[aria-label="Chat list"]');
    if (!chatListPane) return [];

    const chats = [];
    // Select all rows
    const rows = chatListPane.querySelectorAll('div[role="row"]');

    rows.forEach(row => {
      // Find the title element. usually a span with title attribute or text.
      // It's often in a specific container.
      // Let's look for the main text container.
      const titleEl = row.querySelector('span[title]');
      if (titleEl) {
        const title = titleEl.getAttribute('title');
        if (title) {
          chats.push({ title: title });
        }
      }
    });
    return chats;
  }

  /**
   * Automates opening a chat and extracting participants
   * @param {string} chatTitle 
   */
  async function openChatAndExtract(chatTitle) {
    // 1. Find the chat in the list
    const chatListPane = document.querySelector('div[aria-label="Chat list"]');
    if (!chatListPane) throw new Error("Chat list not found");

    const rows = chatListPane.querySelectorAll('div[role="row"]');
    let targetRow = null;

    for (let row of rows) {
      const titleEl = row.querySelector(`span[title="${chatTitle}"]`);
      if (titleEl) {
        targetRow = row;
        break;
      }
    }

    if (!targetRow) throw new Error(`Chat "${chatTitle}" not found in visible list. Scroll to load it.`);

    // 2. Click the chat
    // We need to simulate a click.
    targetRow.click();
    // Wait for chat to load.
    await new Promise(r => setTimeout(r, 1000));

    // 3. Click the header to open Group Info
    const header = document.querySelector('header');
    if (!header) throw new Error("Chat header not found");

    // The header usually has the title. Click the middle of it.
    header.click();

    // Wait for sidebar to open
    await new Promise(r => setTimeout(r, 1500));

    // 4. Extract participants
    // We reuse the existing logic, but we might need to scroll the list if it's long.
    // For now, we'll just extract what's visible + what we can get.
    // Ideally we'd find the participant list container and scroll it.

    // Attempt to find participant list container
    // It's usually in the right sidebar (drawer).
    // Look for text "Group info" or similar?
    // Or just run the extraction.

    return extractGroupParticipants();
  }

  function extractGlobal() {
    const numbers = new Set();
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

    return Array.from(numbers).map(num => ({
      number: num,
      name: "Unknown",
      isAdmin: false,
      isSaved: false,
      countryCode: getCountryCode(num)
    }));
  }

  function extractGroupParticipants() {
    const participants = [];
    const processedNumbers = new Set();
    const listItems = document.querySelectorAll('div[role="listitem"]');

    listItems.forEach(item => {
      const text = item.innerText;
      if (!text) return;

      let number = null;
      let name = null;
      let isAdmin = false;
      let isSaved = false;

      if (text.toLowerCase().includes("group admin")) {
        isAdmin = true;
      }

      const matches = text.match(phoneRegex);
      if (matches && matches.length > 0) {
        const titleSpan = item.querySelector('span[title]');
        if (titleSpan) {
          const title = titleSpan.getAttribute('title');
          if (title.match(phoneRegex)) {
            number = cleanNumber(title);
          }
        }
        if (!number) {
          number = cleanNumber(matches[0]);
        }

        const lines = text.split('\n').map(l => l.trim()).filter(l => l);
        const mainDisplay = lines[0];

        if (cleanNumber(mainDisplay) === number) {
          name = number;
          isSaved = false;
        } else {
          name = mainDisplay;
          isSaved = true;
        }

      } else {
        const titleSpan = item.querySelector('span[title]');
        if (titleSpan) {
          const title = titleSpan.getAttribute('title');
          if (title && title.match(phoneRegex)) {
            number = cleanNumber(title);
            name = text.split('\n')[0];
            isSaved = true;
          }
        }
      }

      if (number && !processedNumbers.has(number)) {
        participants.push({
          number: number,
          name: name || "Unknown",
          isAdmin: isAdmin,
          isSaved: isSaved,
          countryCode: getCountryCode(number)
        });
        processedNumbers.add(number);
      }
    });

    return participants;
  }

  function cleanNumber(rawNumber) {
    let cleaned = rawNumber.replace(/[\s\-\(\)]/g, '');
    return cleaned;
  }

  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "extract_numbers") {
      try {
        let data = [];
        if (request.mode === "group") {
          data = extractGroupParticipants();
          sendResponse({ status: "success", data: data });
        } else if (request.mode === "specific_group") {
          openChatAndExtract(request.groupName).then(data => {
            sendResponse({ status: "success", data: data });
          }).catch(err => {
            sendResponse({ status: "error", message: err.message });
          });
          return true; // Async response
        } else {
          data = extractGlobal();
          sendResponse({ status: "success", data: data });
        }
      } catch (error) {
        console.error("Extraction error:", error);
        sendResponse({ status: "error", message: error.toString() });
      }
    } else if (request.action === "get_chats") {
      const chats = getChatList();
      sendResponse({ status: "success", data: chats });
    }
    return true;
  });

})();
