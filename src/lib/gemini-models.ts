/**
 * Available Gemini models for the HelloTalk Assistant.
 * See: https://ai.google.dev/gemini-api/docs/models
 */

export interface GeminiModel {
  id: string;
  name: string;
  description: string;
}

export const GEMINI_MODELS: GeminiModel[] = [
  {
    id: 'gemini-2.5-pro',
    name: 'Gemini 2.5 Pro',
    description: 'Most advanced model for complex tasks',
  },
  {
    id: 'gemini-2.5-flash-lite',
    name: 'Gemini 2.5 Flash-Lite',
    description: 'Cost-effective with reasonable performance',
  },
  {
    id: 'gemini-2.5-flash',
    name: 'Gemini 2.5 Flash',
    description: 'Latest and most capable flash model',
  },
  {
    id: 'gemini-2.0-flash',
    name: 'Gemini 2.0 Flash',
    description: 'Fast and versatile, great for most tasks',
  },
  {
    id: 'gemini-2.0-flash-lite',
    name: 'Gemini 2.0 Flash-Lite',
    description: 'Cost-effective, optimized for speed',
  },
  {
    id: 'gemini-1.5-flash',
    name: 'Gemini 1.5 Flash',
    description: 'Fast and versatile performance',
  },
  {
    id: 'gemini-1.5-flash-8b',
    name: 'Gemini 1.5 Flash-8B',
    description: 'Smaller model, faster responses',
  },
  {
    id: 'gemini-1.5-pro',
    name: 'Gemini 1.5 Pro',
    description: 'Best for complex reasoning tasks',
  },
];

export const DEFAULT_MODEL_ID = 'gemini-2.0-flash';

/**
 * Get a model by its ID
 */
export function getModelById(id: string): GeminiModel | undefined {
  return GEMINI_MODELS.find(model => model.id === id);
}

/**
 * Get the default model
 */
export function getDefaultModel(): GeminiModel {
  return GEMINI_MODELS.find(model => model.id === DEFAULT_MODEL_ID) || GEMINI_MODELS[0];
}
