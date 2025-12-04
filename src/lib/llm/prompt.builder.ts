import { err, ok, type Result, ResultAsync } from '@freelight-software/dont-throw';
import {
  type ContentListUnion,
  createPartFromBase64,
  type FunctionDeclaration,
  type ToolListUnion,
} from '@google/genai';
import { downloadFile } from './utils';

export default class PromptBuilder<T, K = unknown> {
  private context: string;
  private chatMessages: AiChatMessage[] = [];
  private instructions: string[] = [];
  private files: AiFile[] = [];
  private schema_: K;
  private functions_: FunctionDeclaration[] = [];
  isJsonResponse = true;

  constructor(schema: K, options?: { isJsonResponse?: boolean }) {
    this.context = '';
    this.schema_ = schema;

    if (options?.isJsonResponse !== undefined) {
      this.isJsonResponse = options.isJsonResponse;
    }
  }

  clone(): PromptBuilder<T, K> {
    const newBuilder = new PromptBuilder<T, K>(this.schema_);
    newBuilder.context = this.context;
    newBuilder.chatMessages = [...this.chatMessages];
    newBuilder.instructions = [...this.instructions];
    newBuilder.files = [...this.files];
    newBuilder.functions_ = [...this.functions_];
    newBuilder.isJsonResponse = this.isJsonResponse;
    return newBuilder;
  }

  addFunction(f: FunctionDeclaration): PromptBuilder<T, K> {
    this.functions_.push(f);
    return this;
  }

  addFunctions(f: FunctionDeclaration[]): PromptBuilder<T, K> {
    this.functions_.push(...f);
    return this;
  }

  addContext(text: string): PromptBuilder<T, K> {
    this.context += text;
    return this;
  }

  addChatMessage(message: AiChatMessage): PromptBuilder<T, K> {
    this.chatMessages.push(message);
    return this;
  }

  addInstructions(instructions: string): PromptBuilder<T, K> {
    this.instructions.push(instructions);
    return this;
  }

  addFile(file: AiFile): PromptBuilder<T, K> {
    this.files.push(file);
    return this;
  }

  /**
   * @deprecated Use addFile() with pre-downloaded data instead.
   * File downloads should be authenticated at the service layer.
   */
  async downloadAndAddFile(
    url: string,
    mimeType: string,
  ): Promise<Result<PromptBuilder<T, K>, Error>> {
    const result = await downloadFile(url);
    if (result.isErr()) {
      return err(result.error);
    }

    this.files.push({
      contents: Buffer.from(result.value).toString('base64'),
      mimeType,
    });

    return ok(this);
  }

  /**
   * @deprecated Use addFile() with pre-downloaded data instead.
   * File downloads should be authenticated at the service layer.
   */
  async downloadAndAddFiles(
    files: Array<{ url: string; mimeType: string }>,
  ): Promise<Result<PromptBuilder<T, K>, Error>> {
    for (const file of files) {
      const result = await this.downloadAndAddFile(file.url, file.mimeType);
      if (result.isErr()) {
        return err(result.error);
      }
    }

    return ok(this);
  }

  build(): ContentListUnion {
    const trimmedContext = this.context.trim();

    const messages = this.chatMessages
      .map((msg) => ({
        role: msg.sender,
        content: msg.content,
        timestamp: msg.timestamp,
      }))
      .sort(
        (a, b) =>
          new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
      );

    const cleanedInstructions = this.instructions
      .map((instruction) => instruction.trim())
      .filter((instruction) => instruction.length > 0);

    let combinedText = trimmedContext;

    if (messages.length) {
      combinedText +=
        '\n\nHere is the message history of the current current in chronological order:\n' +
        messages.map((msg) => `${msg.role}: ${msg.content}`).join('\n');
    }

    if (cleanedInstructions.length) {
      combinedText +=
        '\n\nHere are the instructions for the task:\n' +
        cleanedInstructions.join('\n');
    }

    return [
      combinedText,
      ...this.files.map((file) =>
        createPartFromBase64(file.contents, file.mimeType),
      ),
    ];
  }

  get hasFunctions(): boolean {
    return this.functions_.length > 0;
  }

  get functions(): ToolListUnion {
    return [
      {
        functionDeclarations: this.functions_,
      },
    ];
  }

  get schema(): K {
    return this.schema_;
  }
}

export interface AiChatMessage {
  sender: 'USER' | 'AI';
  content: string;
  timestamp: string;
}

export interface AiFile {
  contents: string;
  mimeType: string;
}
