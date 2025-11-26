# 🔧 Troubleshooting Guide

If you are facing issues with the extension, please follow these steps to identify and fix the problem.

## 1. "Chat list not found" Error
**Issue:** The extension cannot find the list of chats on the left side.
**Fix:**
- Ensure WhatsApp Web is fully loaded.
- Try reloading the WhatsApp Web tab.
- If the window is too narrow, the chat list might be hidden. Maximize the window.

## 2. "Chat header not found" Error
**Issue:** The extension cannot click the header to open group info.
**Fix:**
- Ensure a chat is open.
- If using "Specific Group" mode, ensure the group name matches exactly.

## 3. Extraction Returns 0 Numbers
**Issue:** The process finishes but finds 0 numbers.
**Fix:**
- **Scroll manually:** Sometimes the extension cannot scroll the list automatically. Open the group info, click "View all" on participants, and scroll down manually before clicking Extract.
- **Check Mode:** Ensure you are in the correct mode (e.g., "Current Group" vs "Global").
- **Language:** Ensure WhatsApp Web is in English. Sometimes selectors depend on English text (like "Group admin").

## 4. Batch Extraction Not Working
**Issue:** It gets stuck or doesn't load chats.
**Fix:**
- This is a **Pro feature**. Ensure you have a valid license activated.
- Click "Load Chats" first and wait for the list to appear.
- Do not switch tabs while batch extraction is running.

## 5. License Key Not Working
**Issue:** "Invalid license key" error.
**Fix:**
- Ensure you are using a key generated from the Admin Panel.
- Demo keys are disabled in production mode.
- Check for extra spaces when copying.

## 6. General Reset
If nothing works:
1. Go to `chrome://extensions/`
2. Click **"Reload"** on the extension.
3. Refresh the WhatsApp Web page.
4. Try again.

## 📧 Contact Support
If issues persist, please contact support with:
1. A screenshot of the error.
2. The mode you were using.
3. Your Chrome version.
