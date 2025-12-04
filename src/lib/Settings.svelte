<script lang="ts">
  import { GEMINI_MODELS, type GeminiModel } from './gemini-models';
  import { 
    apiKeyStore, 
    selectedModelStore, 
    globalContextStore, 
    settingsStore 
  } from './storable.svelte';

  // UI state
  let showApiKey = $state(false);
  let isLoading = $state(true);

  // Wait for stores to be ready
  $effect(() => {
    Promise.all([
      apiKeyStore.ready,
      selectedModelStore.ready,
      globalContextStore.ready,
      settingsStore.ready,
    ]).then(() => {
      isLoading = false;
    });
  });

  function toggleApiKeyVisibility() {
    showApiKey = !showApiKey;
  }

  function getSelectedModel(): GeminiModel | undefined {
    return GEMINI_MODELS.find(m => m.id === $selectedModelStore);
  }
</script>

<div class="settings-container">
  <h2 class="settings-title">Settings</h2>

  {#if isLoading}
    <div class="loading">Loading settings...</div>
  {:else}
    <div>
      <!-- API Key Section (F-001) -->
      <div class="form-section">
        <label for="api-key" class="form-label">
          Gemini API Key
          <span class="label-hint">Stored locally in your browser — saves automatically</span>
        </label>
        <div class="api-key-input-wrapper">
          <input
            id="api-key"
            type={showApiKey ? 'text' : 'password'}
            bind:value={$apiKeyStore}
            placeholder="Enter your Gemini API key"
            class="form-input"
            autocomplete="off"
          />
          <button
            type="button"
            onclick={toggleApiKeyVisibility}
            class="toggle-visibility-btn"
            aria-label={showApiKey ? 'Hide API key' : 'Show API key'}
          >
            {showApiKey ? '🙈' : '👁️'}
          </button>
        </div>
        <p class="form-help">
          Get your API key from{' '}
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noopener noreferrer"
            class="link"
          >
            Google AI Studio
          </a>
        </p>
      </div>

      <!-- Model Selection (F-002) -->
      <div class="form-section">
        <label for="model-select" class="form-label">
          Gemini Model
          <span class="label-hint">Used for generating responses</span>
        </label>
        <select
          id="model-select"
          bind:value={$selectedModelStore}
          class="form-select"
        >
          {#each GEMINI_MODELS as model (model.id)}
            <option value={model.id}>
              {model.name}
            </option>
          {/each}
        </select>
        {#if getSelectedModel()}
          <p class="form-help">{getSelectedModel()?.description}</p>
        {/if}
        <p class="form-help">
          <a
            href="https://ai.google.dev/gemini-api/docs/models"
            target="_blank"
            rel="noopener noreferrer"
            class="link"
          >
            View all available models →
          </a>
        </p>
      </div>

      <!-- Global Context (F-008) -->
      <div class="form-section">
        <label for="global-context" class="form-label">
          Global Context
          <span class="label-hint">Applied to all chats</span>
        </label>
        <textarea
          id="global-context"
          bind:value={$globalContextStore}
          placeholder="Enter global context that will be included in all prompts (e.g., your name, language preferences, communication style...)"
          class="form-textarea"
          rows="4"
        ></textarea>
        <p class="form-help">
          This context will be included in every prompt before per-contact context.
        </p>
      </div>

      <!-- Context Message Count -->
      <div class="form-section">
        <label for="context-count" class="form-label">
          Recent Messages for Context
          <span class="label-hint">Number of messages to include</span>
        </label>
        <input
          id="context-count"
          type="number"
          value={$settingsStore.contextMessageCount}
          oninput={(e) => settingsStore.set({ ...$settingsStore, contextMessageCount: parseInt(e.currentTarget.value) || 10 })}
          min="1"
          max="50"
          class="form-input form-input-small"
        />
        <p class="form-help">
          The last N messages from the chat will be used as context (default: 10).
        </p>
      </div>
    </div>

    <!-- Privacy Notice (F-006) -->
    <div class="privacy-notice">
      <h3 class="privacy-title">🔒 Privacy</h3>
      <p class="privacy-text">
        All data (API key, settings, per-contact context) is stored locally in your browser 
        and is <strong>never uploaded</strong> to any external server by this extension.
        Changes are saved automatically.
      </p>
    </div>
  {/if}
</div>

<style>
  .settings-container {
    padding: 1rem;
    max-width: 400px;
    margin: 0 auto;
  }

  .settings-title {
    font-size: 1.25rem;
    font-weight: 600;
    margin-bottom: 1rem;
    color: #1f2937;
  }

  .loading {
    text-align: center;
    padding: 2rem;
    color: #6b7280;
  }

  .form-section {
    margin-bottom: 1.25rem;
  }

  .form-label {
    display: block;
    font-weight: 500;
    margin-bottom: 0.375rem;
    color: #374151;
  }

  .label-hint {
    display: block;
    font-size: 0.75rem;
    font-weight: 400;
    color: #6b7280;
    margin-top: 0.125rem;
  }

  .form-input,
  .form-select,
  .form-textarea {
    width: 100%;
    padding: 0.5rem 0.75rem;
    border: 1px solid #d1d5db;
    border-radius: 0.375rem;
    font-size: 0.875rem;
    background-color: #ffffff;
    color: #1f2937;
    transition: border-color 0.15s, box-shadow 0.15s;
  }

  .form-input:focus,
  .form-select:focus,
  .form-textarea:focus {
    outline: none;
    border-color: #3b82f6;
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
  }

  .form-input-small {
    width: 80px;
  }

  .form-textarea {
    resize: vertical;
    min-height: 80px;
  }

  .api-key-input-wrapper {
    position: relative;
    display: flex;
    gap: 0.5rem;
  }

  .api-key-input-wrapper .form-input {
    flex: 1;
  }

  .toggle-visibility-btn {
    padding: 0.5rem 0.75rem;
    border: 1px solid #d1d5db;
    border-radius: 0.375rem;
    background: #f9fafb;
    cursor: pointer;
    transition: background-color 0.15s;
  }

  .toggle-visibility-btn:hover {
    background: #f3f4f6;
  }

  .form-help {
    font-size: 0.75rem;
    color: #6b7280;
    margin-top: 0.375rem;
  }

  .link {
    color: #3b82f6;
    text-decoration: none;
  }

  .link:hover {
    text-decoration: underline;
  }

  .privacy-notice {
    margin-top: 1.5rem;
    padding: 0.75rem;
    background-color: #f0fdf4;
    border: 1px solid #bbf7d0;
    border-radius: 0.375rem;
  }

  .privacy-title {
    font-size: 0.875rem;
    font-weight: 600;
    color: #166534;
    margin-bottom: 0.25rem;
  }

  .privacy-text {
    font-size: 0.75rem;
    color: #15803d;
    line-height: 1.4;
  }
</style>
