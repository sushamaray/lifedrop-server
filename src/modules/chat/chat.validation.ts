import type {
  ChatInput,
  ChatMessage,
} from "./chat.types.js";

export const MAX_MESSAGE_LENGTH = 1000;

export const MAX_HISTORY_LENGTH = 6;

export const MAX_HISTORY_CONTENT_LENGTH = 2000;

export class ChatError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 400
  ) {
    super(message);
    this.name = "ChatError";
  }
}

export function validateChatInput(
  body: unknown
): ChatInput {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {
    throw new ChatError(
      "Invalid chat request."
    );
  }

  const input = body as Record<string, unknown>;

  const allowedFields = [
    "message",
    "history",
  ];

  const unexpectedFields = Object.keys(input).filter(
    (key) => !allowedFields.includes(key)
  );

  if (unexpectedFields.length > 0) {
    throw new ChatError(
      "Unexpected fields in chat request."
    );
  }

  if (
    typeof input.message !== "string" ||
    !input.message.trim()
  ) {
    throw new ChatError(
      "Please enter a message."
    );
  }

  const message = input.message.trim();

  if (message.length > MAX_MESSAGE_LENGTH) {
    throw new ChatError(
      `Message cannot exceed ${MAX_MESSAGE_LENGTH} characters.`
    );
  }

  const history: ChatMessage[] = [];

  if (input.history !== undefined) {
    if (
      !Array.isArray(input.history) ||
      input.history.length > MAX_HISTORY_LENGTH
    ) {
      throw new ChatError(
        "Invalid conversation history."
      );
    }

    for (const item of input.history) {
      if (
        !item ||
        typeof item !== "object" ||
        Array.isArray(item)
      ) {
        throw new ChatError(
          "Invalid conversation message."
        );
      }

      const entry =
        item as Record<string, unknown>;

      if (
        Object.keys(entry).some(
          (key) =>
            key !== "role" &&
            key !== "content"
        )
      ) {
        throw new ChatError(
          "Unexpected conversation fields."
        );
      }

      if (
        entry.role !== "user" &&
        entry.role !== "assistant"
      ) {
        throw new ChatError(
          "Invalid conversation role."
        );
      }

      if (
        typeof entry.content !== "string" ||
        !entry.content.trim() ||
        entry.content.length >
          MAX_HISTORY_CONTENT_LENGTH
      ) {
        throw new ChatError(
          "Invalid conversation content."
        );
      }

      history.push({
        role: entry.role,
        content: entry.content.trim(),
      });
    }
  }

  return {
    message,
    history,
  };
}