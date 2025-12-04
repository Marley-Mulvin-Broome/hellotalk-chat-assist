/**
 * Utilities for interacting with the HelloTalk web chat DOM.
 * Based on selectors from the PRD.
 */

// DOM Selectors based on HelloTalk web chat structure
export const SELECTORS = {
  // Chat list (contacts sidebar)
  chatList: '.mainChat .userList-box',
  userItem: '.userItem',
  selectedUserItem: '.userItem.select',
  userName: '.userName',
  
  // Message area
  messageContainer: '.mainMsgSelection .mainMsgWrapper ul',
  messageItem: 'li',
  textWrapper: '.textWrapper pre',
  translateWrapper: '.translateWrapper pre',
  messageItemWrapper: '.msgItemWrapper',
  
  // Message input
  messageInputContainer: '.mainMsgSelection .bigMsgInput',
  messageInput: '.mainMsgSelection .bigMsgInput .mainMsgInput .msgInputWrapper',
  
  // Message types
  sendBox: '.sendBox',
  receiveBox: '.receiveBox',
} as const;

export interface ChatMessage {
  content: string;
  sender: 'user' | 'contact';
  timestamp?: string;
}

export interface SelectedContact {
  id: string;
  name: string;
  element: HTMLElement;
}

/**
 * Get the currently selected contact from the chat list
 */
export function getSelectedContact(): SelectedContact | null {
  const selectedItem = document.querySelector(SELECTORS.selectedUserItem) as HTMLElement;
  if (!selectedItem) return null;

  const contactId = selectedItem.getAttribute('online');
  const nameElement = selectedItem.querySelector(SELECTORS.userName);
  const name = nameElement?.textContent?.trim() || 'Unknown';

  if (!contactId) return null;

  return {
    id: contactId,
    name,
    element: selectedItem,
  };
}

/**
 * Extract text content from a message element
 */
function extractMessageText(messageElement: Element): string | null {
  // Try textWrapper first (regular messages)
  const textPre = messageElement.querySelector(SELECTORS.textWrapper);
  if (textPre?.textContent) {
    return textPre.textContent.trim();
  }

  // Try translateWrapper (messages with translations)
  const translatePre = messageElement.querySelector(SELECTORS.translateWrapper);
  if (translatePre?.textContent) {
    return translatePre.textContent.trim();
  }

  return null;
}

/**
 * Determine if a message is sent by the user or received from contact
 */
function getMessageSender(messageElement: Element): 'user' | 'contact' {
  if (messageElement.querySelector(SELECTORS.sendBox)) {
    return 'user';
  }
  return 'contact';
}

/**
 * Extract timestamp from a message element
 */
function extractTimestamp(messageElement: Element): string | undefined {
  const timeSpan = messageElement.querySelector('.msgItemSendTime span');
  return timeSpan?.textContent?.trim();
}

/**
 * Get recent chat messages from the currently open conversation
 * @param limit Maximum number of messages to return
 */
export function getRecentMessages(limit: number = 10): ChatMessage[] {
  const messageContainer = document.querySelector(SELECTORS.messageContainer);
  if (!messageContainer) return [];

  const messageItems = Array.from(messageContainer.querySelectorAll(SELECTORS.messageItem));
  const messages: ChatMessage[] = [];

  // Process messages (they're in chronological order in the DOM)
  for (const item of messageItems) {
    const content = extractMessageText(item);
    if (!content) continue; // Skip non-text messages (stickers, etc.)

    const sender = getMessageSender(item);
    const timestamp = extractTimestamp(item);

    messages.push({
      content,
      sender,
      timestamp,
    });
  }

  // Return the last N messages
  return messages.slice(-limit);
}

/**
 * Insert text into the HelloTalk message input
 */
export function insertTextIntoInput(text: string): boolean {
  const inputElement = document.querySelector(SELECTORS.messageInput) as HTMLElement;
  if (!inputElement) return false;

  // The input is a contenteditable pre element
  inputElement.textContent = text;
  
  // Trigger input event to notify HelloTalk's Vue app
  inputElement.dispatchEvent(new Event('input', { bubbles: true }));
  
  // Focus the input
  inputElement.focus();
  
  return true;
}

/**
 * Get the message input container where we can inject our suggestions panel
 */
export function getMessageInputContainer(): HTMLElement | null {
  return document.querySelector(SELECTORS.messageInputContainer) as HTMLElement;
}

/**
 * Get all user items from the chat list
 */
export function getAllUserItems(): NodeListOf<HTMLElement> {
  return document.querySelectorAll(`${SELECTORS.chatList} ${SELECTORS.userItem}`);
}

/**
 * Get contact ID from a user item element
 */
export function getContactIdFromElement(element: HTMLElement): string | null {
  return element.getAttribute('online');
}

/**
 * Create a MutationObserver to watch for chat selection changes
 */
export function observeChatChanges(callback: () => void): MutationObserver {
  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      // Check if class changes indicate selection change
      if (mutation.type === 'attributes' && mutation.attributeName === 'class') {
        const target = mutation.target as HTMLElement;
        if (target.classList.contains('userItem')) {
          callback();
          return;
        }
      }
      
      // Check for new nodes added (e.g., new messages)
      if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
        callback();
        return;
      }
    }
  });

  return observer;
}

/**
 * Start observing the chat list for selection changes
 */
export function startObservingChatList(callback: () => void): MutationObserver | null {
  const chatList = document.querySelector(SELECTORS.chatList);
  if (!chatList) return null;

  const observer = observeChatChanges(callback);
  observer.observe(chatList, {
    attributes: true,
    subtree: true,
    attributeFilter: ['class'],
  });

  return observer;
}

/**
 * Start observing the message container for new messages
 */
export function startObservingMessages(callback: () => void): MutationObserver | null {
  const messageContainer = document.querySelector(SELECTORS.messageContainer);
  if (!messageContainer) return null;

  const observer = observeChatChanges(callback);
  observer.observe(messageContainer, {
    childList: true,
    subtree: true,
  });

  return observer;
}
