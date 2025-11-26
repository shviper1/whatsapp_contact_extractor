/**
 * WhatsApp Number Extractor - Content Script (Enhanced)
 * Scrapes phone numbers from the current page DOM with advanced features.
 */

(function () {
  if (window.hasRun) {
    return;
  }
  window.hasRun = true;

  const phoneRegex = /(?:\+|00)\d[\d\s-]{7,15}\d/g;

  function getCountryCode(number) {
    if (number.startsWith('+')) {
      if (number.startsWith('+1')) return '+1';
      if (number.startsWith('+880')) return '+880';
      if (number.startsWith('+44')) return '+44';
      if (number.startsWith('+91')) return '+91';
      if (number.startsWith('+86')) return '+86';
      return number.substring(0, 4).trim();
    }
    return "Unknown";
  }

  function getChatList() {
    // Try multiple selectors for chat list
    const chatListPane = document.querySelector('div[aria-label="Chat list"]') ||
      document.querySelector('#pane-side');

    if (!chatListPane) return [];

    const chats = [];
    // Select all potential chat rows
    const rows = chatListPane.querySelectorAll('div[role="row"], div[class*="_ak72"]'); // _ak72 is a common class for rows

    rows.forEach(row => {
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

  async function openChatAndExtract(chatTitle, options = {}) {
    const chatListPane = document.querySelector('div[aria-label="Chat list"]') ||
      document.querySelector('#pane-side');
    if (!chatListPane) throw new Error("Chat list not found");

    // Be generous with row selectors so it works with new WhatsApp updates
    const rows = chatListPane.querySelectorAll('div[role="row"], div[class*="_ak72"]');
    let targetRow = null;

    for (let row of rows) {
      const titleEl = row.querySelector('span[title]');
      if (titleEl && titleEl.getAttribute('title') === chatTitle) {
        targetRow = row;
        break;
      }
    }

    if (!targetRow) throw new Error(`Chat "${chatTitle}" not found. Scroll the chat list to load it, then try again.`);

    targetRow.click();
    await new Promise(r => setTimeout(r, 1500));

    // Click header to open info
    const header = document.querySelector('header');
    if (!header) throw new Error("Chat header not found");

    header.click();
    await new Promise(r => setTimeout(r, 2000));

    // Auto-scroll participant list if enabled (Pro feature)
    if (options.autoScroll) {
      await scrollParticipantList();
    }

    let data = extractGroupParticipants();

    // Filter admins only if enabled
    if (options.filterAdminsOnly) {
      data = data.filter(item => item.isAdmin);
    }

    return data;
  }

  async function scrollParticipantList() {
    // Find the sidebar that opens on the right
    const sidebars = document.querySelectorAll('div[class*="_aigv"], section, div[role="dialog"]'); // _aigv is common for sidebars
    let scrollable = null;

    for (let sidebar of sidebars) {
      // Look for a container with overflow-y: auto or scroll
      const candidates = sidebar.querySelectorAll('div');
      for (let div of candidates) {
        const style = window.getComputedStyle(div);
        if (style.overflowY === 'auto' || style.overflowY === 'scroll') {
          // Check if it contains list items
          if (div.querySelector('div[role="listitem"]') || div.innerText.includes('Group admin')) {
            scrollable = div;
            break;
          }
        }
      }
      if (scrollable) break;
    }

    if (scrollable) {
      // Scroll in chunks
      let previousHeight = 0;
      for (let i = 0; i < 20; i++) { // Limit to 20 scrolls to prevent infinite loops
        scrollable.scrollTop = scrollable.scrollHeight;
        await new Promise(r => setTimeout(r, 800));

        if (scrollable.scrollHeight === previousHeight) {
          // Stop if no new content loaded
          break;
        }
        previousHeight = scrollable.scrollHeight;
      }
    }
  }

  function extractGlobal() {
    const numbers = new Set();

    // Strategy 1: Title attributes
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

    // Strategy 2: Text content in potential containers
    const potentialContainers = document.querySelectorAll('div[role="row"], div[role="listitem"], span');
    potentialContainers.forEach(container => {
      // Avoid extracting from message input or irrelevant areas
      if (container.closest('footer')) return;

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

    // Try to find the specific participant list container first
    let container = document.querySelector('div[role="list"]'); // Generic list

    // If we can find the sidebar, look inside it
    const sidebars = document.querySelectorAll('div[class*="_aigv"], section');
    for (let sidebar of sidebars) {
      if (sidebar.innerText.includes('participants') || sidebar.innerText.includes('Group admin')) {
        const list = sidebar.querySelector('div[role="list"]');
        if (list) {
          container = list;
          break;
        }
      }
    }

    const listItems = container ? container.querySelectorAll('div[role="listitem"]') : document.querySelectorAll('div[role="listitem"]');

    listItems.forEach(item => {
      const text = item.innerText;
      if (!text) return;

      let number = null;
      let name = null;
      let isAdmin = false;
      let isSaved = false;

      if (text.toLowerCase().includes("group admin") || text.toLowerCase().includes("admin")) {
        isAdmin = true;
      }

      const matches = text.match(phoneRegex);

      // Check title attribute first (most reliable for unsaved numbers)
      const titleSpan = item.querySelector('span[title]');
      if (titleSpan) {
        const title = titleSpan.getAttribute('title');
        if (title && title.match(phoneRegex)) {
          number = cleanNumber(title);
        }
      }

      // Fallback to regex match in text
      if (!number && matches && matches.length > 0) {
        number = cleanNumber(matches[0]);
      }

      if (number) {
        // Determine name and saved status
        const lines = text.split('\n').map(l => l.trim()).filter(l => l && !l.toLowerCase().includes('admin') && !l.toLowerCase().includes('group'));
        const mainDisplay = lines[0];

        if (mainDisplay && cleanNumber(mainDisplay) === number) {
          name = "Unknown"; // It's just the number displayed
          isSaved = false;
        } else if (mainDisplay) {
          name = mainDisplay;
          isSaved = true;
        } else {
          name = "Unknown";
        }

        if (!processedNumbers.has(number)) {
          participants.push({
            number: number,
            name: name,
            isAdmin: isAdmin,
            isSaved: isSaved,
            countryCode: getCountryCode(number)
          });
          processedNumbers.add(number);
        }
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
        const options = request.options || {};

        if (request.mode === "group") {
          const doExtract = () => {
            let data = extractGroupParticipants();
            if (options.filterAdminsOnly) {
              data = data.filter(item => item.isAdmin);
            }
            sendResponse({ status: "success", data });
          };

          if (options.autoScroll) {
            scrollParticipantList()
              .then(doExtract)
              .catch(err => {
                console.error("Auto-scroll error:", err);
                sendResponse({ status: "error", message: err.message || String(err) });
              });
          } else {
            doExtract();
          }
          return true; // keep channel open if autoScroll is async
        } else if (request.mode === "specific_group") {
          openChatAndExtract(request.groupName, options).then(data => {
            sendResponse({ status: "success", data: data });
          }).catch(err => {
            sendResponse({ status: "error", message: err.message });
          });
          return true; // Keep channel open for async response
        } else {
          const data = extractGlobal();
          sendResponse({ status: "success", data });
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
