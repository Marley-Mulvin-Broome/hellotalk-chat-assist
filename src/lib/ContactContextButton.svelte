<script lang="ts">
  interface Props {
    hasContext: boolean;
    onClick: () => void;
  }

  let { hasContext, onClick }: Props = $props();
</script>

<button 
  class="context-button"
  class:has-context={hasContext}
  onclick={onClick}
  title={hasContext ? 'Edit contact context' : 'Add context for this contact'}
>
  {hasContext ? '📝' : '➕'}
</button>

<style>
  .context-button {
    position: absolute;
    right: 8px;
    top: 50%;
    transform: translateY(-50%);
    width: 28px;
    height: 28px;
    border-radius: 50%;
    border: 1px solid #d1d5db;
    background: white;
    font-size: 12px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
    transition: all 0.15s;
    z-index: 100;
  }

  .context-button:hover {
    background: #f3f4f6;
    transform: translateY(-50%) scale(1.1);
  }

  .context-button.has-context {
    border-color: #3b82f6;
    background: #eff6ff;
  }

  .context-button.has-context:hover {
    background: #dbeafe;
  }
</style>
