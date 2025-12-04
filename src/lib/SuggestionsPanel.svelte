<script lang="ts">
  import type { Suggestion } from './suggestion-service';
  import { generateSuggestions, regenerateSuggestion } from './suggestion-service';
  import type { ChatMessage } from './hellotalk-dom';
  import { insertTextIntoInput } from './hellotalk-dom';

  interface Props {
    apiKey: string;
    model: string;
    messages: ChatMessage[];
    globalContext: string;
    contactContext: string;
    contactName: string;
    onClose?: () => void;
  }

  let { 
    apiKey, 
    model, 
    messages, 
    globalContext, 
    contactContext, 
    contactName,
    onClose 
  }: Props = $props();

  // Cache for storing suggestions per contact
  const suggestionsCache = new Map<string, Suggestion[]>();

  let suggestions = $state<Suggestion[]>([]);
  let isLoading = $state(false);
  let error = $state<string | null>(null);
  let editingId = $state<string | null>(null);
  let editText = $state('');
  let regeneratingId = $state<string | null>(null);
  let hasGenerated = $state(false);

  // Check cache when component mounts or contact changes
  $effect(() => {
    // Check cache first
    const cached = suggestionsCache.get(contactName);
    if (cached && cached.length > 0) {
      suggestions = cached;
      hasGenerated = true;
    } else {
      suggestions = [];
      hasGenerated = false;
    }
  });

  async function loadSuggestions() {
    if (!apiKey) {
      error = 'API key not configured. Please set it in the extension settings.';
      return;
    }

    isLoading = true;
    error = null;

    try {
      const response = await generateSuggestions(
        apiKey,
        model,
        messages,
        globalContext,
        contactContext,
        contactName
      );
      suggestions = response.suggestions;
      hasGenerated = true;
      // Cache the results
      suggestionsCache.set(contactName, response.suggestions);
    } catch (e) {
      console.error('Failed to generate suggestions:', e);
      error = e instanceof Error ? e.message : 'Failed to generate suggestions';
    } finally {
      isLoading = false;
    }
  }

  async function handleRegenerate(suggestion: Suggestion) {
    if (!apiKey || regeneratingId) return;

    regeneratingId = suggestion.id;

    try {
      const newSuggestion = await regenerateSuggestion(
        apiKey,
        model,
        messages,
        globalContext,
        contactContext,
        contactName,
        suggestion
      );
      
      // Update the suggestion in the list
      suggestions = suggestions.map(s => 
        s.id === suggestion.id ? newSuggestion : s
      );
      // Update cache
      suggestionsCache.set(contactName, suggestions);
    } catch (e) {
      console.error('Failed to regenerate suggestion:', e);
    } finally {
      regeneratingId = null;
    }
  }

  function handleInsert(text: string) {
    const success = insertTextIntoInput(text);
    if (!success) {
      error = 'Could not insert text. Please copy and paste manually.';
    }
  }

  function handleCopy(text: string) {
    navigator.clipboard.writeText(text).then(() => {
      // Could show a toast notification here
    }).catch((e) => {
      console.error('Failed to copy:', e);
    });
  }

  function startEdit(suggestion: Suggestion) {
    editingId = suggestion.id;
    editText = suggestion.text;
  }

  function cancelEdit() {
    editingId = null;
    editText = '';
  }

  function saveEdit(suggestion: Suggestion) {
    suggestions = suggestions.map(s => 
      s.id === suggestion.id ? { ...s, text: editText } : s
    );
    // Update cache
    suggestionsCache.set(contactName, suggestions);
    editingId = null;
    editText = '';
  }

  function getVariationLabel(variation: number): string {
    return `💬 Option ${variation}`;
  }
</script>

<div class="suggestions-panel">
  <div class="panel-header">
    <h3 class="panel-title">💬 Reply Suggestions</h3>
    <div class="header-actions">
      <button 
        class="btn btn-icon" 
        onclick={loadSuggestions} 
        disabled={isLoading}
        title="Regenerate all suggestions"
      >
        🔄
      </button>
      {#if onClose}
        <button class="btn btn-icon" onclick={onClose} title="Close">
          ✕
        </button>
      {/if}
    </div>
  </div>

  <div class="panel-content">
    {#if !apiKey}
      <div class="notice notice-warning">
        <p>⚠️ API key not configured.</p>
        <p class="notice-small">Please set your Gemini API key in the extension settings.</p>
      </div>
    {:else if isLoading}
      <div class="loading">
        <div class="loading-spinner"></div>
        <p>Generating suggestions...</p>
      </div>
    {:else if error}
      <div class="notice notice-error">
        <p>❌ {error}</p>
        <button class="btn btn-small" onclick={loadSuggestions}>Try Again</button>
      </div>
    {:else if !hasGenerated || suggestions.length === 0}
      <div class="notice">
        <p>Ready to generate reply suggestions.</p>
        <button class="btn btn-primary" onclick={loadSuggestions}>Generate Suggestions</button>
      </div>
    {:else}
      <div class="suggestions-list">
        {#each suggestions as suggestion (suggestion.id)}
          <div class="suggestion-item">
            <div class="suggestion-header">
              <span class="suggestion-length">{getVariationLabel(suggestion.variation)}</span>
              {#if regeneratingId === suggestion.id}
                <span class="regenerating">⏳</span>
              {/if}
            </div>
            
            {#if editingId === suggestion.id}
              <textarea
                class="edit-textarea"
                bind:value={editText}
                rows="3"
              ></textarea>
              <div class="suggestion-actions">
                <button class="btn btn-small btn-primary" onclick={() => saveEdit(suggestion)}>
                  Save
                </button>
                <button class="btn btn-small" onclick={cancelEdit}>
                  Cancel
                </button>
              </div>
            {:else}
              <p class="suggestion-text">{suggestion.text}</p>
              <div class="suggestion-actions">
                <button 
                  class="btn btn-small btn-primary" 
                  onclick={() => handleInsert(suggestion.text)}
                  title="Insert into message input"
                >
                  📤 Insert
                </button>
                <button 
                  class="btn btn-small" 
                  onclick={() => handleCopy(suggestion.text)}
                  title="Copy to clipboard"
                >
                  📋 Copy
                </button>
                <button 
                  class="btn btn-small" 
                  onclick={() => startEdit(suggestion)}
                  title="Edit suggestion"
                >
                  ✏️ Edit
                </button>
                <button 
                  class="btn btn-small" 
                  onclick={() => handleRegenerate(suggestion)}
                  disabled={regeneratingId !== null}
                  title="Regenerate this suggestion"
                >
                  🔄
                </button>
              </div>
            {/if}
          </div>
        {/each}
      </div>
    {/if}
  </div>
</div>

<style>
  .suggestions-panel {
    background: white;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
    max-width: 400px;
    width: 100%;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-size: 14px;
  }

  .panel-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 12px 16px;
    border-bottom: 1px solid #e5e7eb;
    background: linear-gradient(to right, #3b82f6, #2563eb);
    border-radius: 8px 8px 0 0;
  }

  .panel-title {
    margin: 0;
    font-size: 14px;
    font-weight: 600;
    color: white;
  }

  .header-actions {
    display: flex;
    gap: 4px;
  }

  .panel-content {
    padding: 12px;
    max-height: 400px;
    overflow-y: auto;
  }

  .suggestions-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .suggestion-item {
    border: 1px solid #e5e7eb;
    border-radius: 6px;
    padding: 10px;
    background: #f9fafb;
  }

  .suggestion-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
  }

  .suggestion-length {
    font-size: 12px;
    font-weight: 500;
    color: #6b7280;
  }

  .regenerating {
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }

  .suggestion-text {
    margin: 0 0 10px 0;
    line-height: 1.5;
    color: #1f2937;
  }

  .suggestion-actions {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }

  .btn {
    border: 1px solid #d1d5db;
    background: white;
    border-radius: 4px;
    padding: 6px 10px;
    font-size: 12px;
    cursor: pointer;
    transition: all 0.15s;
  }

  .btn:hover:not(:disabled) {
    background: #f3f4f6;
  }

  .btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .btn-small {
    padding: 4px 8px;
    font-size: 11px;
  }

  .btn-icon {
    padding: 4px 8px;
    background: transparent;
    border: none;
    color: white;
    font-size: 14px;
  }

  .btn-icon:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.1);
  }

  .btn-primary {
    background: #3b82f6;
    border-color: #3b82f6;
    color: white;
  }

  .btn-primary:hover:not(:disabled) {
    background: #2563eb;
  }

  .notice {
    text-align: center;
    padding: 16px;
    color: #6b7280;
  }

  .notice p {
    margin: 0 0 8px 0;
  }

  .notice-small {
    font-size: 12px;
  }

  .notice-warning {
    background: #fef3c7;
    border-radius: 6px;
    color: #92400e;
  }

  .notice-error {
    background: #fee2e2;
    border-radius: 6px;
    color: #991b1b;
  }

  .loading {
    text-align: center;
    padding: 24px;
    color: #6b7280;
  }

  .loading-spinner {
    width: 24px;
    height: 24px;
    border: 2px solid #e5e7eb;
    border-top-color: #3b82f6;
    border-radius: 50%;
    margin: 0 auto 12px;
    animation: spin 0.8s linear infinite;
  }

  .edit-textarea {
    width: 100%;
    padding: 8px;
    border: 1px solid #d1d5db;
    border-radius: 4px;
    font-size: 13px;
    font-family: inherit;
    resize: vertical;
    margin-bottom: 8px;
  }

  .edit-textarea:focus {
    outline: none;
    border-color: #3b82f6;
    box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.2);
  }
</style>
