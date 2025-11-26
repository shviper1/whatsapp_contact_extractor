## WhatsApp Number Extractor – Chrome Extension

Simple Chrome extension to extract phone numbers from WhatsApp Web.  
No login, no license key – everything works locally in your browser.

---

### Features

- **Two extraction modes**
  - **Current group (participants)** – scrape numbers from the open group’s participant list.
  - **Current screen (all visible numbers)** – scan the visible WhatsApp Web UI for any phone numbers.
- **Filters**
  - **Unique numbers only** – remove duplicates.
  - **Admins only (group mode)** – keep only group admins.
  - **Unsaved contacts only** – contacts where display name is just the number.
  - **Country code filter** – filter by codes like `+880`, `+91` or `+880, +91`.
- **Output control**
  - Toggle columns: **Name**, **Is Admin**, **Is Saved**, **Country Code**.
  - Copy all numbers to clipboard or **download as CSV**.
- **Optional auto‑scroll for groups**
  - Automatically scrolls the participant list to load more members before extracting.

---

### Installation (for end users / testers)

1. Download or clone this repository.
2. Open Chrome (or any Chromium browser) and go to `chrome://extensions/`.
3. Turn on **Developer mode** (top‑right corner).
4. Click **Load unpacked**.
5. Select the folder: `whatsapp_number_extractor` (this project folder).

The extension icon should now appear in your browser toolbar.

---

### How to Use

#### 1. Open WhatsApp Web

1. Go to `https://web.whatsapp.com/`.
2. Log in with your WhatsApp account (scan QR code if needed).

#### 2. Current group (participants)

Use this mode when you want numbers from a specific group chat.

1. In WhatsApp Web, **click a group** to open it.
2. Click the **group name at the top** to open the **group info / participants panel** on the right.
3. In the extension popup:
   - Under **“What to extract”**, select **“Current group (participants)”**.
   - (Optional) Under **Filters**:
     - Tick **Unique numbers only** to avoid duplicates.
     - Tick **Admins only (group mode)** to keep only admins.
     - Tick **Unsaved contacts only** to keep only numbers that are not saved as contacts.
     - Enter **Country code** filter, e.g. `+880` or `+880, +91`.
     - Tick **Auto-scroll full participant list (group)** if you want the extension to scroll the participant list automatically to load more members.
4. Click **Extract Numbers**.
5. Wait a few seconds while the extension scrolls (if auto‑scroll is enabled) and scans the group.
6. The results will appear in the popup:
   - Use **Copy All** to copy numbers to clipboard.
   - Use **Download CSV** to save them as a CSV file.

> Tip: For very large groups, auto‑scroll may take some time. You can also disable auto‑scroll and manually scroll the participant list yourself, then click **Extract Numbers** again.

#### 3. Current screen (all visible numbers)

Use this mode to find any visible phone numbers on the current WhatsApp Web page.

1. Open any screen in WhatsApp Web (chat list, chat view, etc.).
2. In the extension popup:
   - Under **“What to extract”**, select **“Current screen (all visible numbers)”**.
   - Adjust **Filters** and **Columns** as needed.
3. Click **Extract Numbers**.
4. Review the results, then **Copy All** or **Download CSV**.

---

### File Structure

```text
whatsapp_number_extractor/
├── manifest.json      # Chrome extension manifest (MV3)
├── background.js      # Service worker (minimal, for future use)
├── content.js         # Content script that scrapes WhatsApp Web DOM
├── popup.html         # Popup UI
├── popup-main.js      # Popup logic (modes, filters, CSV, etc.)
├── style.css          # Styling for popup UI
├── vite.config.js     # Vite build config (builds dist/popup-bundle.js)
└── dist/
    └── popup-bundle.js  # Built popup script loaded by popup.html
```

---

### Development

- Install dependencies:

```bash
npm install
```

- Build the popup bundle:

```bash
npm run build
```

After building, reload the extension from `chrome://extensions/`.

---

### Notes & Limitations

- This tool depends on the current WhatsApp Web DOM structure; if WhatsApp changes their HTML, selectors may need updates.
- Respect privacy and legal requirements – only extract numbers from groups and chats where you’re allowed to do so.


