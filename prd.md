# HelloTalk Assistant — Product Requirements Document (PRD)

## Overview

Web browser extension to generate responses to people on HelloTalk. The extension provides suggested replies in the HelloTalk web chat UI using Google Gemini models. All data and credentials remain in the user's browser (no shared cloud storage).

**Platform:** Browser extension (Chrome / Chromium-based, Firefox optional)

**Tech stack:** Svelte, WXT (Web eXtension Toolkit), browser extension APIs, optional Web Crypto APIs for local encryption

**Goals:**
- Reduce friction when replying by providing context-aware suggested messages.
- Keep user data local and private.
- Make model selection and API key management straightforward.

## Scope

In scope:
- Settings UI to store Gemini API key and select model.
- In-chat suggested messages panel that uses recent chat context.
- Per-contact extra context editable from the chat list via hover action.
- Use only browser-local storage (no server-side storage).
- Implemented in Svelte and WXT.

Out of scope (v1):
- Shared team accounts or cloud-synced contexts.
- Automatic background sending of messages (user must confirm send).

## Features

| ID | Feature | Description | Priority | Acceptance Criteria |
|---:|---|---|---:|---|
| F-001 | API Key Settings | Settings page to set and persist the user's Gemini API key locally. | High | User can open Settings, enter API key, save, and key persists in `chrome.storage.local` or equivalent. Key is never uploaded to any external server by the extension. |
| F-002 | Model Selection | Allow selecting a Gemini model from the official list (link to https://ai.google.dev/gemini-api/docs/models). | High | User can choose a model from a dropdown. Selected model is used for subsequent generation calls. Defaults to a recommended model. |
| F-003 | Suggested Messages in Chat | When viewing a chat window, show 3 recommended messages (short/medium/long). Buttons: Send, Regenerate (generate more), Copy, and Edit. | High | Panel appears next to the message input when a chat is active. Clicking Send inserts the text into the HelloTalk message input (but user must click Send in HelloTalk). Regenerate replaces recommendations using same context. |
| F-004 | Use Recent Chat Context | Use recent N messages (configurable, default 10) from the selected chat as model context. | High | Model receives last N messages (incoming+outgoing) in prompt. If messages contain non-text (stickers), they are skipped. |
| F-005 | Per-Account Extra Context | On the sidebar chat list, hovering a user shows an "Add context" button; clicking opens a textbox to set per-account context (saved locally). | Medium | Hovering a `.userItem` shows a small button. Opening the editor allows saving text which is stored keyed by user id. Saved content is included with recent chat context when generating replies. |
| F-006 | Local-only Storage | All data (API key, per-account context, settings) stored locally in the browser (not shared). | Critical | Verify that no network calls from extension upload keys/contexts to any third-party cloud. Data stored in `chrome.storage.local` or `browser.storage.local`. |
| F-007 | Svelte + WXT Implementation | Project uses Svelte for UI and WXT for extension packaging. | High | Codebase contains Svelte components and WXT config; build produces extension artifacts compatible with Chrome. |
| F-008 | Global Context | Settings page includes a global context text area applied to all chats (used before per-account context in prompts). | Medium | User can edit global context in Settings and save; the value persists in `chrome.storage.local` under `ht_assistant_global_context` and is included in prompt composition for all chats. |

## UX Flows

- Settings flow:
  - User opens extension popup or settings page -> navigates to "Settings" -> enters Gemini API key and selects model -> clicks Save -> sees confirmation.

- Chat flow:
  - User navigates to HelloTalk web chat. When a conversation is active (selected), extension injects a suggestions panel near the message input.
  - The panel shows 3 suggestions. User can click "Insert" to place suggestion into HelloTalk's contenteditable input, or "Copy" to clipboard, or "Regenerate" for new variations.
  - A small per-contact context pill or icon is visible when hovering contacts in the sidebar; click to open modal to edit/save per-contact context.

## Implementation Notes & DOM Selectors

These selectors are taken from a representative HelloTalk web page HTML snippet and will be used to detect UI elements and extract content for context.

- Chat list (contacts): `.mainChat .userList-box .userItem`
  - Each contact element contains an `online` attribute with a numeric id (e.g. `online="149400899"`) — use this as the contact key where available.
  - The selected contact has `.userItem.select`.

- Currently open chat / messages container: `.mainMsgSelection .mainMsgWrapper ul`
  - Message nodes: list `li` elements inside the ul. Text messages appear inside `.textWrapper pre` or `.translateWrapper pre`.
  - Example text selectors: `.mainMsgSelection .msgItemWrapper .textWrapper pre`, `.mainMsgSelection .translateWrapper pre`.

- Message input (HelloTalk): `.mainMsgSelection .bigMsgInput .mainMsgInput .msgInputWrapper` is a `contenteditable` element — extension should insert suggested text here programmatically.

- Place to inject suggestions panel: adjacent to `.bigMsgInput` or inside `.mainMsgSelection` near the input area. Keep panel z-index and responsive style to match HelloTalk layout.

Note: HelloTalk uses dynamic classes and Vue-generated elements. The extension should: (1) wait for the DOM to be ready, (2) observe DOM changes (MutationObserver) to detect chat selection changes, and (3) fallback gracefully if selectors change (allow user to manually open suggestions from the extension popup).

## Data Model & Storage

- Storage keys (examples):
  - `ht_assistant_api_key` — stores Gemini API key (encrypted optional).
  - `ht_assistant_selected_model` — selected model id.
  - `ht_assistant_contact_contexts` — map: contactId -> string extra context.
  - `ht_assistant_settings` — general settings (message window size, N messages for context).

- Storage APIs: `chrome.storage.local` (or `browser.storage.local`). For local encryption at rest, use Web Crypto to derive a key from a passphrase (optional); default is raw storage with clear user consent described in UI.

## Gemini API Integration

- Provide a Settings UI that explains model selection and links to: https://ai.google.dev/gemini-api/docs/models
- Provide a Settings UI that explains model selection and links to the Gemini models documentation: `https://ai.google.dev/gemini-api/docs/models`.
- Prompt composition: combine per-account context (if exists) + last N messages (timestamp ascending) + fixed system instruction (tone, max length, safety constraints).
- Rate-limiting: implement client-side throttle (e.g., 1 request per second) and exponential backoff on 429/5xx.

## Security & Privacy

- By design, all data (API key, per-account context) stays in the user's browser and is not uploaded. The extension must not send storage data to external servers.
- Minimize permissions: request only the minimal `host_permissions` for HelloTalk domains and `storage` permission; avoid additional broad permissions.
- API key handling: clearly indicate in UI that the API key is stored locally. Offer option to encrypt API key using a passphrase stored only in session (optional) or use the browser-managed storage only.
- No telemetry is collected in v1. If telemetry is added later, it must be opt-in and aggregated/anonymized.

## Accessibility & Internationalization

- UI text must be translatable; default language English with Japanese fallback for key strings (HelloTalk users often use Japanese UI elements).
- Panels and buttons must be keyboard accessible and screen-reader friendly.

## Error Handling & Edge Cases

- If Gemini API key is missing or invalid: show a clear message and a one-click path to Settings.
- If DOM selectors fail (HelloTalk updated): show a fallback note in the extension popup allowing the user to open suggestions manually.
- If rate limit or network error: show status and allow retry/regenerate.

## Testing & Acceptance

- Unit tests for Svelte components and prompt composition functions.
- Manual testing flows:
  - Save API key and model selection; generate suggestions in an active chat.
  - Save per-contact context; verify it's included in prompt and persists.
  - Confirm no stored data is sent to external servers (network inspector during use).

## Metrics for Success (v1)

- Reliability: suggestions panel appears for >95% of active chats.
- Privacy: zero external uploads of stored contexts/keys during tests.
- UX: users can insert or copy suggestions in 1 click; regenerate returns new suggestions within 3s (depending on model latency).

## Future / Nice-to-have

- Local caching of recent generations for offline copy/paste.
- Per-conversation tone presets (friendly/formal/concise).
- Support for other LLM providers with pluggable adapters.

## Appendix — Key DOM snippets & example selectors

- Contact list element: `.mainChat .userList-box .userItem` (attribute `online` often available as numeric id).
- Selected contact: `.mainChat .userList-box .userItem.select`.
- Message list container: `.mainMsgSelection .mainMsgWrapper ul`.
- Message text nodes: `.msgItemWrapper .textWrapper pre`, `.translateWrapper pre`.
- HelloTalk message input: `.mainMsgSelection .bigMsgInput .mainMsgInput .msgInputWrapper[contenteditable="true"]`.

---

Last updated: 2025-12-04
