/**
 * Suggestion service for generating chat reply suggestions using Gemini.
 */

import { GeminiRepository } from './llm/LLMRepository';
import PromptBuilder from './llm/prompt.builder';
import type { ChatMessage } from './hellotalk-dom';

export interface Suggestion {
  id: string;
  text: string;
  variation: number; // 1, 2, or 3
}

export interface SuggestionResponse {
  suggestions: Suggestion[];
}

// Schema for the LLM response
const suggestionSchema = {
  type: 'object',
  properties: {
    suggestions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          text: { type: 'string' },
          variation: { type: 'number' },
        },
        required: ['id', 'text', 'variation'],
      },
    },
  },
  required: ['suggestions'],
} as const;

/**
 * Build the system prompt for generating suggestions
 */
function buildSystemPrompt(globalContext: string, contactContext: string, contactName: string): string {
  let prompt = `You are a helpful assistant that generates conversational reply suggestions for a language learning chat application called HelloTalk.

Your task is to generate exactly 3 different reply suggestions based on the recent conversation. Each should be a distinct variation with different wording, tone, or approach.

Guidelines:
- Keep responses natural and friendly
- Match the conversation's language and tone
- Be encouraging for language learners
- Avoid overly formal or robotic responses
- Consider cultural context when appropriate
- Do not include greetings if the conversation is already ongoing
- Provide variety: different approaches, tones, or focuses
- Each variation should be numbered 1, 2, and 3
`;

  if (globalContext.trim()) {
    prompt += `\n\nUser's global context/preferences:\n${globalContext}`;
  }

  if (contactContext.trim()) {
    prompt += `\n\nContext about this contact (${contactName}):\n${contactContext}`;
  }

  return prompt;
}

/**
 * Format chat messages for the prompt
 */
function formatChatHistory(messages: ChatMessage[]): string {
  if (messages.length === 0) {
    return 'No previous messages in this conversation.';
  }

  return messages
    .map((msg) => {
      const role = msg.sender === 'user' ? 'Me' : 'Contact';
      return `${role}: ${msg.content}`;
    })
    .join('\n');
}

/**
 * Generate reply suggestions using the Gemini API
 */
export async function generateSuggestions(
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  globalContext: string,
  contactContext: string,
  contactName: string
): Promise<SuggestionResponse> {
  const repository = new GeminiRepository({
    apiKey,
    model,
    fallbackModel: 'gemini-2.0-flash',
    maxRetries: 3,
  });
  
  const systemPrompt = buildSystemPrompt(globalContext, contactContext, contactName);
  const chatHistory = formatChatHistory(messages);

  const prompt = new PromptBuilder<SuggestionResponse>(suggestionSchema)
    .addContext(systemPrompt)
    .addInstructions(`Here is the recent conversation history:\n\n${chatHistory}`)
    .addInstructions(`
Based on this conversation, generate exactly 3 reply suggestions in JSON format:
{
  "suggestions": [
    { "id": "short", "text": "...", "length": "short" },
    { "id": "medium", "text": "...", "length": "medium" },
    { "id": "long", "text": "...", "length": "long" }
  ]
}

Generate replies that would be appropriate for me (the user) to send as the next message.
The replies should flow naturally from the conversation context.`);

  const result = await repository.runPrompt(prompt);
  
  if (result.isErr()) {
    throw result.error;
  }

  return result.value.data;
}

/**
 * Generate a single regenerated suggestion
 */
export async function regenerateSuggestion(
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  globalContext: string,
  contactContext: string,
  contactName: string,
  currentSuggestion: Suggestion
): Promise<Suggestion> {
  const repository = new GeminiRepository({
    apiKey,
    model,
    fallbackModel: 'gemini-2.0-flash',
    maxRetries: 3,
  });
  
  const systemPrompt = buildSystemPrompt(globalContext, contactContext, contactName);
  const chatHistory = formatChatHistory(messages);

  const singleSuggestionSchema = {
    type: 'object',
    properties: {
      text: { type: 'string' },
    },
    required: ['text'],
  } as const;

  const prompt = new PromptBuilder<{ text: string }>(singleSuggestionSchema)
    .addContext(systemPrompt)
    .addInstructions(`Here is the recent conversation history:\n\n${chatHistory}`)
    .addInstructions(`
The previous suggestion (variation ${currentSuggestion.variation}) was: "${currentSuggestion.text}"

Generate a NEW and DIFFERENT reply suggestion as variation ${currentSuggestion.variation}.
Make sure it's distinct from the previous suggestion while still being appropriate for the conversation.

Return in JSON format: { "text": "your new suggestion here" }`);

  const result = await repository.runPrompt(prompt);
  
  if (result.isErr()) {
    throw result.error;
  }

  return {
    id: currentSuggestion.id,
    text: result.value.data.text,
    variation: currentSuggestion.variation,
  };
}
