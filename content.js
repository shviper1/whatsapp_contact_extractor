/**
 * WhatsApp Number Extractor - Content Script
 * Scrapes phone numbers from the current page DOM.
 */

(function() {
  // Prevent multiple injections
  if (window.hasRun) {
    return;
  }
  window.hasRun = true;

  /**
   * Main extraction function
   * @returns {Array<string>} Array of unique phone numbers
   */
  function extractNumbers() {
    const numbers = new Set();
    
    // Regex to match phone numbers
    // Matches:
    // +1234567890 (International format)
    // (123) 456-7890 (US format with separators)
    // 123-456-7890
    // Min 8 digits, max 15 digits (standard E.164 is max 15, but we allow some flexibility for formatting chars)
    // We look for sequences that look like phone numbers.
    // A simple robust approach for WA Web is to look for the specific formats they use.
    // Usually: +[Country Code] [Rest of number]
    // Or just digits if saved as contact (but we want raw numbers mostly?)
    // Requirement says: +880xxxxxxx or any phone format 8–15 digits.
    
    const phoneRegex = /(?:\+|00)\d[\d\s-]{7,15}\d/g;
    // Also match numbers that might not start with + but look like valid numbers in context
    // But to be safe and avoid false positives (like times, dates), we'll stick to strict patterns or specific DOM elements.
    
    // Strategy 1: Scrape specific elements where numbers are known to appear
    
    // 1. Chat List / Headers / Titles
    const titleElements = document.querySelectorAll('span[title]');
    titleElements.forEach(el => {
      const title = el.getAttribute('title');
      if (title) {
        // Check if the title itself is a number or contains numbers (comma separated in groups)
        const matches = title.match(phoneRegex);
        if (matches) {
          matches.forEach(num => numbers.add(cleanNumber(num)));
        }
      }
    });

    // 2. Message Bubbles & System Messages
    // WA Web uses various classes, but text content is usually accessible.
    // We can scan the entire body text for patterns, but that's heavy.
    // Let's target specific containers if possible, or fall back to a general scan of visible text.
    // Given the dynamic nature, a general scan of text nodes in relevant containers is often more robust than class names.
    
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

    // 3. Group Participants (if header is clicked and list is visible)
    // These often appear in 'span' or 'div' with specific attributes.
    // The previous selectors might catch them, but let's be sure.
    // Sometimes numbers are just text in a span.
    
    // Fallback: Scan all spans and divs with text content that looks like a phone number
    // This is "expensive" but effective for a manual trigger.
    const allElements = document.querySelectorAll('span, div');
    allElements.forEach(el => {
      // Optimization: Only check leaf nodes or nodes with short text
      if (el.children.length === 0 && el.innerText && el.innerText.length < 50) {
        const text = el.innerText;
        // Strict check: text *is* a number (with some formatting)
        // or contains a number.
        if (text.match(phoneRegex)) {
           const matches = text.match(phoneRegex);
           if (matches) {
             matches.forEach(num => numbers.add(cleanNumber(num)));
           }
        }
      }
    });

    return Array.from(numbers);
  }

  /**
   * Cleans a phone number string
   * @param {string} rawNumber 
   * @returns {string} Normalized number (e.g., +1234567890)
   */
  function cleanNumber(rawNumber) {
    // Remove spaces, dashes, parentheses
    // Keep + if present
    let cleaned = rawNumber.replace(/[\s\-\(\)]/g, '');
    return cleaned;
  }

  // Listen for messages from the popup
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "extract_numbers") {
      try {
        const extracted = extractNumbers();
        sendResponse({ status: "success", data: extracted });
      } catch (error) {
        console.error("Extraction error:", error);
        sendResponse({ status: "error", message: error.toString() });
      }
    }
    // Return true to indicate we wish to send a response asynchronously (if needed, though here we are synchronous)
    return true;
  });

})();
