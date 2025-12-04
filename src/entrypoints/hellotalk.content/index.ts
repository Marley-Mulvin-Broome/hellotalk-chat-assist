import { 
  apiKeyStore, 
  selectedModelStore, 
  globalContextStore, 
  settingsStore,
  contactContextsStore,
  getContactContext 
} from '@/lib/storable.svelte';
import {
  getSelectedContact,
  getRecentMessages,
  getMessageInputContainer,
  getAllUserItems,
  getContactIdFromElement,
  startObservingChatList,
  startObservingMessages,
  SELECTORS,
} from '@/lib/hellotalk-dom';
import { mount } from 'svelte';
import { createIntegratedUi } from '#imports';
import SuggestionsPanel from '@/lib/SuggestionsPanel.svelte';
import ContactContextButton from '@/lib/ContactContextButton.svelte';
import ContactContextEditor from '@/lib/ContactContextEditor.svelte';
import './style.css';

export default defineContentScript({
  matches: ['*://*.hellotalk.com/*', '*://hellotalk.com/*'],
  main(ctx) {
    console.log('[HelloTalk Assistant] Content script loaded');

    // Current state
    let currentContactId: string | null = null;
    let chatListObserver: MutationObserver | null = null;
    let suggestionsPanelUi: ReturnType<typeof createIntegratedUi> | null = null;
    let contextEditorUi: ReturnType<typeof createIntegratedUi> | null = null;
    let contactButtonUis: Map<string, ReturnType<typeof createIntegratedUi>> = new Map();

    // Debounce helper
    function debounce<T extends (...args: unknown[]) => void>(fn: T, delay: number): T {
      let timeoutId: ReturnType<typeof setTimeout>;
      return ((...args: unknown[]) => {
        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => fn(...args), delay);
      }) as T;
    }

    /**
     * Create and inject the suggestions panel near the message input
     */
    async function injectSuggestionsPanel() {
      // Remove existing panel if any
      removeSuggestionsPanel();

      const inputContainer = getMessageInputContainer();
      if (!inputContainer) {
        console.log('[HelloTalk Assistant] Message input container not found');
        return;
      }

      const selectedContact = getSelectedContact();
      if (!selectedContact) {
        console.log('[HelloTalk Assistant] No contact selected');
        return;
      }

      // Wait for stores to be ready
      await Promise.all([
        apiKeyStore.ready,
        selectedModelStore.ready,
        globalContextStore.ready,
        settingsStore.ready,
        contactContextsStore.ready,
      ]);

      // Get current settings
      let apiKey = '';
      let model = '';
      let globalContext = '';
      let contextMessageCount = 10;
      let contactContexts: Record<string, string> = {};

      apiKeyStore.subscribe(v => apiKey = v)();
      selectedModelStore.subscribe(v => model = v)();
      globalContextStore.subscribe(v => globalContext = v)();
      settingsStore.subscribe(v => contextMessageCount = v.contextMessageCount)();
      contactContextsStore.subscribe(v => contactContexts = v)();

      const contactContext = getContactContext(selectedContact.id, contactContexts);
      const messages = getRecentMessages(contextMessageCount);

      // Create integrated UI using WXT's pattern
      suggestionsPanelUi = createIntegratedUi(ctx, {
        position: 'inline',
        anchor: inputContainer,
        append: 'before',
        onMount: (container: HTMLElement) => {
          // Style the container
          container.id = 'ht-assistant-suggestions-panel';
          container.style.cssText = `
            position: relative;
            width: 100%;
            padding: 12px;
            box-sizing: border-box;
          `;

          // Mount the Svelte component
          mount(SuggestionsPanel, {
            target: container,
            props: {
              apiKey,
              model,
              messages,
              globalContext,
              contactContext,
              contactName: selectedContact.name,
              onClose: () => removeSuggestionsPanel(),
            },
          });
        },
      });

      suggestionsPanelUi.mount();
      currentContactId = selectedContact.id;
    }

    /**
     * Remove the suggestions panel
     */
    function removeSuggestionsPanel() {
      if (suggestionsPanelUi) {
        suggestionsPanelUi.remove();
        suggestionsPanelUi = null;
      }
    }

    /**
     * Update contact context buttons on all user items
     */
    async function updateContactButtons() {
      // Wait for contact contexts to be ready
      await contactContextsStore.ready;

      let contactContexts: Record<string, string> = {};
      contactContextsStore.subscribe(v => contactContexts = v)();

      const userItems = getAllUserItems();

      for (const userItem of userItems) {
        const contactId = getContactIdFromElement(userItem);
        if (!contactId) continue;

        // Check if button already exists
        if (contactButtonUis.has(contactId)) {
          continue;
        }

        // Ensure the user item has relative positioning
        const itemStyle = getComputedStyle(userItem);
        if (itemStyle.position === 'static') {
          userItem.style.position = 'relative';
        }

        const hasContext = !!contactContexts[contactId];
        const userName = userItem.querySelector(SELECTORS.userName)?.textContent?.trim() || 'Unknown';

        // Create integrated UI for the button
        const buttonUi = createIntegratedUi(ctx, {
          position: 'inline',
          anchor: userItem,
          append: 'first',
          onMount: (container: HTMLElement) => {
            container.className = 'ht-assistant-context-btn';
            container.style.cssText = `
              position: absolute;
              right: 8px;
              top: 50%;
              transform: translateY(-50%);
              z-index: 100;
              display: none;
            `;

            // Mount the button component
            mount(ContactContextButton, {
              target: container,
              props: {
                hasContext,
                onClick: () => openContextEditor(contactId, userName, contactContexts[contactId] || '', userItem),
              },
            });

            // Show/hide on hover
            ctx.addEventListener(userItem, 'mouseenter', () => {
              container.style.display = 'block';
            });

            ctx.addEventListener(userItem, 'mouseleave', () => {
              container.style.display = 'none';
            });
          },
        });

        buttonUi.mount();
        contactButtonUis.set(contactId, buttonUi);
      }
    }

    /**
     * Open the context editor for a contact
     */
    function openContextEditor(contactId: string, contactName: string, currentContext: string, triggerElement: HTMLElement) {
      // Close existing editor
      closeContextEditor();

      // Calculate position near the trigger element
      const rect = triggerElement.getBoundingClientRect();
      const position = {
        x: Math.min(rect.right + 10, window.innerWidth - 340),
        y: Math.max(rect.top, 20),
      };

      // Create integrated UI for the editor
      contextEditorUi = createIntegratedUi(ctx, {
        position: 'overlay',
        onMount: (container: HTMLElement) => {
          container.id = 'ht-assistant-context-editor';

          // Mount the editor component
          mount(ContactContextEditor, {
            target: container,
            props: {
              contactId,
              contactName,
              currentContext,
              position,
              onClose: () => closeContextEditor(),
              onSave: (newContext: string) => {
                // Update the button to reflect the new state
                const buttonUi = contactButtonUis.get(contactId);
                if (buttonUi) {
                  // Remove and recreate the button with updated state
                  buttonUi.remove();
                  contactButtonUis.delete(contactId);
                  // The button will be recreated on next updateContactButtons call
                }
              },
            },
          });
        },
      });

      contextEditorUi.mount();
    }

    /**
     * Close the context editor
     */
    function closeContextEditor() {
      if (contextEditorUi) {
        contextEditorUi.remove();
        contextEditorUi = null;
      }
    }

    /**
     * Handle chat selection changes
     */
    const handleChatChange = debounce(() => {
      const selectedContact = getSelectedContact();
      
      if (!selectedContact) {
        removeSuggestionsPanel();
        currentContactId = null;
        return;
      }

      // Only reinject if contact changed
      if (selectedContact.id !== currentContactId) {
        injectSuggestionsPanel();
      }
    }, 300);

    /**
     * Initialize the extension on the HelloTalk web page
     */
    function initialize() {
      console.log('[HelloTalk Assistant] Initializing...');

      // Wait for the page to be ready
      const checkAndInit = () => {
        // Check if context is still valid
        if (ctx.isInvalid) {
          console.log('[HelloTalk Assistant] Context invalidated, stopping');
          return;
        }

        const chatList = document.querySelector(SELECTORS.chatList);
        const messageContainer = document.querySelector(SELECTORS.messageContainer);

        if (chatList) {
          console.log('[HelloTalk Assistant] Chat list found, setting up...');
          
          // Setup observers
          chatListObserver = startObservingChatList(handleChatChange);
          
          if (messageContainer) {
            startObservingMessages(handleChatChange);
          }

          // Initial setup
          updateContactButtons();
          
          // Check if a chat is already selected
          const selectedContact = getSelectedContact();
          if (selectedContact) {
            injectSuggestionsPanel();
          }

          // Periodically update contact buttons (for newly loaded contacts)
          ctx.setInterval(() => {
            if (ctx.isValid) {
              updateContactButtons();
            }
          }, 5000);

          console.log('[HelloTalk Assistant] Initialization complete!');
        } else {
          // Retry after a short delay
          ctx.setTimeout(checkAndInit, 1000);
        }
      };

      // Start checking when DOM is ready
      if (document.readyState === 'loading') {
        ctx.addEventListener(document, 'DOMContentLoaded', checkAndInit);
      } else {
        checkAndInit();
      }
    }

    // Start initialization
    initialize();
  },
});
