import { storage } from '#imports';

/**
 * Storage keys and definitions for the HelloTalk Assistant extension.
 * All data is stored locally in the browser using chrome.storage.local.
 * See: https://wxt.dev/storage.html
 */

// F-001: API Key Settings - stores the user's Gemini API key locally
export const apiKey = storage.defineItem<string>('local:ht_assistant_api_key', {
  fallback: '',
});

// F-002: Model Selection - stores the selected Gemini model ID
export const selectedModel = storage.defineItem<string>('local:ht_assistant_selected_model', {
  fallback: 'gemini-2.0-flash',
});

// F-008: Global Context - text applied to all chats before per-account context
export const globalContext = storage.defineItem<string>('local:ht_assistant_global_context', {
  fallback: '',
});

// General settings (message window size, etc.)
export interface AssistantSettings {
  /** Number of recent messages to use as context (default: 10) */
  contextMessageCount: number;
}

export const settings = storage.defineItem<AssistantSettings>('local:ht_assistant_settings', {
  fallback: {
    contextMessageCount: 10,
  },
});

// F-005: Per-Account Extra Context - map of contactId to extra context string
export const contactContexts = storage.defineItem<Record<string, string>>('local:ht_assistant_contact_contexts', {
  fallback: {},
});

/**
 * Helper function to get context for a specific contact
 */
export async function getContactContext(contactId: string): Promise<string> {
  const contexts = await contactContexts.getValue();
  return contexts[contactId] || '';
}

/**
 * Helper function to set context for a specific contact
 */
export async function setContactContext(contactId: string, context: string): Promise<void> {
  const contexts = await contactContexts.getValue();
  await contactContexts.setValue({
    ...contexts,
    [contactId]: context,
  });
}

/**
 * Helper function to remove context for a specific contact
 */
export async function removeContactContext(contactId: string): Promise<void> {
  const contexts = await contactContexts.getValue();
  const { [contactId]: _, ...rest } = contexts;
  await contactContexts.setValue(rest);
}
