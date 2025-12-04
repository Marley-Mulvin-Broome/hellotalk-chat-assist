import { err, ok, ResultAsync } from '@freelight-software/dont-throw';
import {
  type FunctionCall,
  type GenerateContentResponse,
  GoogleGenAI,
} from '@google/genai';
import logger from '../logger';
import type { ILLMRepository, LLMResponse, RepositoryResult } from './types';
import { parseJSON } from './utils';
import type PromptBuilder from './prompt.builder';
import { EmptyLLMResponseError, FatalRepositoryError, LLMOverloadError } from './errors';

export interface GeminiRepositoryOptions {
  apiKey: string;
  model?: string;
  fallbackModel?: string;
  maxRetries?: number;
}

export class GeminiRepository implements ILLMRepository {
  private genAi: GoogleGenAI;
  private primaryModel: string;
  private fallbackModel?: string;
  private maxRetries: number;

  constructor(options: GeminiRepositoryOptions) {
    this.genAi = new GoogleGenAI({
      apiKey: options.apiKey,
    });
    this.primaryModel = options.model ?? 'gemini-2.5-flash';
    this.fallbackModel = options.fallbackModel;
    this.maxRetries = options.maxRetries ?? 3;
  }

  private async sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private getRandomDelay(): number {
    // Random delay between 200ms and 1000ms
    return Math.floor(Math.random() * 800) + 200;
  }

  private is503Error(error: unknown): boolean {
    if (typeof error === 'object' && error !== null) {
      const err = error as { status?: number; code?: number; message?: string };
      return (
        err.status === 503 ||
        err.code === 503 ||
        (typeof err.message === 'string' &&
          (err.message.includes('503') ||
            err.message.includes('rate limit') ||
            err.message.includes('service unavailable') ||
            err.message.includes('quota exceeded')))
      );
    }
    return false;
  }

  private extractFunctionCalls(
    response: GenerateContentResponse,
  ): FunctionCall[] {
    if (!response) return [];

    const functionCalls: FunctionCall[] = [];

    if (response.candidates && response.candidates.length > 0) {
      const candidate = response.candidates[0];
      if (candidate.content?.parts && Array.isArray(candidate.content.parts)) {
        for (const part of candidate.content.parts) {
          if (part.functionCall) {
            functionCalls.push(part.functionCall);
          }
        }
      }
    }

    return functionCalls;
  }

  private async doRequest<T, K = unknown>(
    prompt: PromptBuilder<T, K>,
    model: string,
  ): RepositoryResult<
    LLMResponse<T>,
    FatalRepositoryError | LLMOverloadError | EmptyLLMResponseError
  > {
    const responseResult = await ResultAsync.fromPromise(
      this.genAi.models.generateContent({
        model,
        contents: prompt.build(),
        config: {
          responseMimeType: prompt.isJsonResponse
            ? 'application/json'
            : 'text/plain',
          responseSchema: prompt.isJsonResponse ? prompt.schema : undefined,
          tools: prompt.hasFunctions ? prompt.functions : undefined,
        },
      }),
    );

    if (responseResult.isErr() && this.is503Error(responseResult.error)) {
      return err(
        new LLMOverloadError(`LLM service is overloaded or rate limited`, {
          cause: responseResult.error,
        }),
      );
    } else if (responseResult.isErr()) {
      return err(
        new FatalRepositoryError(`Failed to run prompt with model ${model}`, {
          cause: responseResult.error,
        }),
      );
    }

    const response = responseResult.value;

    if (prompt.isJsonResponse && !response.text) {
      return err(new EmptyLLMResponseError(`No response text from LLM`));
    }

    const functionCalls = this.extractFunctionCalls(response);

    if (!prompt.isJsonResponse) {
      return ok({
        data: response.text as unknown as T,
        functionCalls,
      });
    }

    const json = parseJSON<T>(response.text ?? '{}');

    if (json.isErr()) {
      return err(
        new FatalRepositoryError(`Failed to parse LLM response`, {
          cause: json.error,
        }),
      );
    }

    return ok({
      data: json.value,
      functionCalls,
    });
  }

  private async makeRequestWithRetries<T, K = unknown>(
    prompt: PromptBuilder<T, K>,
    model: string,
  ): RepositoryResult<LLMResponse<T>> {
    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      const responseResult = await this.doRequest<T, K>(prompt, model);

      if (
        (responseResult.isErr() &&
          !(responseResult.error instanceof LLMOverloadError)) ||
        responseResult.isOk()
      ) {
        return responseResult;
      }

      await this.sleep(this.getRandomDelay());
    }

    return err(
      new LLMOverloadError(
        `LLM service is overloaded or rate limited after ${this.maxRetries} attempts`,
      ),
    );
  }

  async runPrompt<T, K = unknown>(
    prompt: PromptBuilder<T, K>,
  ): RepositoryResult<LLMResponse<T>> {
    // Try with primary model first
    const primaryResult = await this.makeRequestWithRetries(
      prompt,
      this.primaryModel,
    );

    if (
      primaryResult.isOk() ||
      !(primaryResult.error instanceof LLMOverloadError)
    ) {
      return primaryResult;
    }

    // If no fallback model is configured, return the primary error
    if (!this.fallbackModel) {
      return primaryResult;
    }

    // If primary model failed, try with fallback model
    logger.warn(
      `Primary model ${this.primaryModel} failed with overload error, trying fallback model ${this.fallbackModel}`,
    );

    const fallbackResult = await this.makeRequestWithRetries(
      prompt,
      this.fallbackModel!, // Safe to assert as we checked it exists above
    );

    if (fallbackResult.isOk()) {
      return fallbackResult;
    }

    // Both models failed, return the fallback error
    return fallbackResult;
  }
}
