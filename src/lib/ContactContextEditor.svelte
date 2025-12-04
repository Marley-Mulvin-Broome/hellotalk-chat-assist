<script lang="ts">
  import { setContactContext, removeContactContext } from './storable.svelte';

  interface Props {
    contactId: string;
    contactName: string;
    currentContext: string;
    position: { x: number; y: number };
    onClose: () => void;
    onSave: (context: string) => void;
  }

  let { 
    contactId, 
    contactName, 
    currentContext, 
    position,
    onClose,
    onSave
  }: Props = $props();

  // Track the edited text separately from the prop
  let editedText = $state<string | null>(null);
  let isSaving = $state(false);
  
  // Use editedText if user has made changes, otherwise use prop
  let contextText = $derived(editedText !== null ? editedText : currentContext);

  function updateText(value: string) {
    editedText = value;
  }

  function handleSave() {
    isSaving = true;
    const textToSave = contextText;
    setContactContext(contactId, textToSave);
    onSave(textToSave);
    isSaving = false;
    onClose();
  }

  function handleClear() {
    editedText = '';
    removeContactContext(contactId);
    onSave('');
    onClose();
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      onClose();
    } else if (event.key === 'Enter' && event.ctrlKey) {
      handleSave();
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="overlay" onclick={onClose}>
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div 
    class="context-editor"
    style="left: {position.x}px; top: {position.y}px;"
    onclick={(e) => e.stopPropagation()}
  >
    <div class="editor-header">
      <h3 class="editor-title">📝 Context for {contactName}</h3>
      <button class="btn-close" onclick={onClose} aria-label="Close">✕</button>
    </div>
    
    <div class="editor-body">
      <label for="context-input" class="editor-label">
        Add notes about this contact to personalize suggestions:
      </label>
      <textarea
        id="context-input"
        class="context-textarea"
        value={contextText}
        oninput={(e) => updateText(e.currentTarget.value)}
        placeholder="e.g., 'Studying Japanese, interested in anime, from Mumbai, works in IT...'"
        rows="4"
      ></textarea>
      <p class="editor-hint">
        This context will be included when generating reply suggestions for this contact.
      </p>
    </div>
    
    <div class="editor-footer">
      <button class="btn btn-secondary" onclick={handleClear} disabled={isSaving}>
        Clear
      </button>
      <div class="footer-right">
        <button class="btn" onclick={onClose} disabled={isSaving}>
          Cancel
        </button>
        <button class="btn btn-primary" onclick={handleSave} disabled={isSaving}>
          {isSaving ? 'Saving...' : 'Save'}
        </button>
      </div>
    </div>
  </div>
</div>

<style>
  .overlay {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.3);
    z-index: 10000;
  }

  .context-editor {
    position: absolute;
    background: white;
    border-radius: 8px;
    box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
    width: 320px;
    max-width: calc(100vw - 40px);
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-size: 14px;
    z-index: 10001;
  }

  .editor-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 12px 16px;
    border-bottom: 1px solid #e5e7eb;
    background: linear-gradient(to right, #3b82f6, #2563eb);
    border-radius: 8px 8px 0 0;
  }

  .editor-title {
    margin: 0;
    font-size: 14px;
    font-weight: 600;
    color: white;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 240px;
  }

  .btn-close {
    background: transparent;
    border: none;
    color: white;
    font-size: 16px;
    cursor: pointer;
    padding: 4px 8px;
    border-radius: 4px;
  }

  .btn-close:hover {
    background: rgba(255, 255, 255, 0.1);
  }

  .editor-body {
    padding: 16px;
  }

  .editor-label {
    display: block;
    font-size: 13px;
    color: #374151;
    margin-bottom: 8px;
  }

  .context-textarea {
    width: 100%;
    padding: 10px;
    border: 1px solid #d1d5db;
    border-radius: 6px;
    font-size: 13px;
    font-family: inherit;
    resize: vertical;
    min-height: 80px;
  }

  .context-textarea:focus {
    outline: none;
    border-color: #3b82f6;
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
  }

  .editor-hint {
    margin: 8px 0 0 0;
    font-size: 11px;
    color: #6b7280;
  }

  .editor-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 12px 16px;
    border-top: 1px solid #e5e7eb;
    background: #f9fafb;
    border-radius: 0 0 8px 8px;
  }

  .footer-right {
    display: flex;
    gap: 8px;
  }

  .btn {
    padding: 8px 16px;
    border: 1px solid #d1d5db;
    border-radius: 6px;
    background: white;
    font-size: 13px;
    font-weight: 500;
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

  .btn-primary {
    background: #3b82f6;
    border-color: #3b82f6;
    color: white;
  }

  .btn-primary:hover:not(:disabled) {
    background: #2563eb;
  }

  .btn-secondary {
    color: #dc2626;
    border-color: #fecaca;
  }

  .btn-secondary:hover:not(:disabled) {
    background: #fee2e2;
  }
</style>
