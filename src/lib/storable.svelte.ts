import { writable, type Writable } from 'svelte/store';
import { storage } from '#imports';

/**
 * A Svelte store that syncs with browser extension storage (chrome.storage.local).
 * Writes update both the internal state and the storage, keeping them in sync.
 * 
 * @example
 * ```ts
 * const selectedModel = storable('local:ht_assistant_selected_model', 'gemini-2.0-flash');
 * 
 * // In Svelte components, use the $ prefix for reactivity
 * $selectedModel = 'gemini-1.5-pro';
 * 
 * // Or use .set() / .update()
 * selectedModel.set('gemini-1.5-pro');
 * ```
 */
export interface Storable<T> extends Writable<T> {
  /** Reload the value from storage */
  reload: () => Promise<void>;
  /** Check if the store has been initialized from storage */
  readonly ready: Promise<void>;
}

/** Storage key type that matches WXT's expected format */
export type StorageKey = `local:${string}` | `session:${string}` | `sync:${string}` | `managed:${string}`;

/**
 * Creates a Svelte store that persists to browser extension storage.
 * The store automatically syncs with chrome.storage.local, so changes
 * are persisted and survive browser restarts.
 * 
 * @param key - Storage key with area prefix (e.g., 'local:my_key')
 * @param fallback - Default value if nothing is stored
 * @returns A writable store that syncs with storage
 */
export function storable<T>(key: StorageKey, fallback: T): Storable<T> {
  // Create the underlying writable store with fallback value
  const store = writable<T>(fallback);
  
  // Track initialization
  let resolveReady: () => void;
  const ready = new Promise<void>((resolve) => {
    resolveReady = resolve;
  });

  // Define the storage item using WXT's storage API
  const storageItem = storage.defineItem<T>(key, { fallback });

  // Initialize: load from storage
  const initialize = async () => {
    try {
      const value = await storageItem.getValue();
      store.set(value);
    } catch (error) {
      console.error(`[storable] Failed to load ${key}:`, error);
    } finally {
      resolveReady();
    }
  };

  // Start initialization immediately
  initialize();

  // Watch for external storage changes (e.g., from other tabs/contexts)
  const unwatch = storageItem.watch((newValue) => {
    if (newValue !== undefined) {
      store.set(newValue);
    }
  });

  // Return enhanced store with custom set/update that also persist to storage
  return {
    subscribe: store.subscribe,
    
    set: (value: T) => {
      store.set(value);
      // Persist to storage (fire-and-forget, but log errors)
      storageItem.setValue(value).catch((error) => {
        console.error(`[storable] Failed to save ${key}:`, error);
      });
    },
    
    update: (updater: (value: T) => T) => {
      store.update((currentValue) => {
        const newValue = updater(currentValue);
        // Persist to storage
        storageItem.setValue(newValue).catch((error) => {
          console.error(`[storable] Failed to save ${key}:`, error);
        });
        return newValue;
      });
    },

    reload: async () => {
      const value = await storageItem.getValue();
      store.set(value);
    },

    ready,
  };
}

// ============================================================================
// Pre-defined storable instances for the extension
// ============================================================================

/**
 * F-001: API Key Settings - stores the user's Gemini API key locally
 */
export const apiKeyStore = storable<string>('local:ht_assistant_api_key', '');

/**
 * F-002: Model Selection - stores the selected Gemini model ID
 */
export const selectedModelStore = storable<string>('local:ht_assistant_selected_model', 'gemini-2.0-flash');

/**
 * F-008: Global Context - text applied to all chats before per-account context
 */
export const globalContextStore = storable<string>('local:ht_assistant_global_context', '');

/**
 * General settings (message window size, etc.)
 */
export interface AssistantSettings {
  /** Number of recent messages to use as context (default: 10) */
  contextMessageCount: number;
}

export const settingsStore = storable<AssistantSettings>('local:ht_assistant_settings', {
  contextMessageCount: 10,
});

/**
 * F-005: Per-Account Extra Context - map of contactId to extra context string
 */
export const contactContextsStore = storable<Record<string, string>>('local:ht_assistant_contact_contexts', {});

// ============================================================================
// Helper functions for contact contexts
// ============================================================================

/**
 * Helper function to get context for a specific contact
 */
export function getContactContext(contactId: string, contexts: Record<string, string>): string {
  return contexts[contactId] || '';
}

/**
 * Helper function to set context for a specific contact
 */
export function setContactContext(contactId: string, context: string): void {
  contactContextsStore.update((contexts) => ({
    ...contexts,
    [contactId]: context,
  }));
}

/**
 * Helper function to remove context for a specific contact
 */
export function removeContactContext(contactId: string): void {
  contactContextsStore.update((contexts) => {
    const { [contactId]: _, ...rest } = contexts;
    return rest;
  });
}
