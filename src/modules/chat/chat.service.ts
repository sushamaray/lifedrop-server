import { GoogleGenAI } from "@google/genai";

import {
  BLOOD_DONATION_FAQS,
  CHAT_SYSTEM_INSTRUCTION,
} from "./chat.faq.js";

import {
  ChatError,
  validateChatInput,
} from "./chat.validation.js";

import type {
  ChatResult,
} from "./chat.types.js";

let aiClient: GoogleGenAI | null = null;

function getAIClient(): GoogleGenAI {
  const apiKey =
    process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    throw new ChatError(
      "The AI assistant is currently unavailable.",
      503
    );
  }

  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey,

      httpOptions: {
        timeout: 20000,
      },
    });
  }

  return aiClient;
}

function getModel(): string {
  return (
    process.env.GEMINI_MODEL?.trim() ||
    "gemini-3.5-flash-lite"
  );
}

function getSystemInstruction(): string {
  const faqContext = BLOOD_DONATION_FAQS.map(
    (faq, index) =>
      `${index + 1}. Question: ${faq.question}\nAnswer: ${faq.answer}`
  ).join("\n\n");

  return `
${CHAT_SYSTEM_INSTRUCTION}

REFERENCE FAQ CONTEXT:

${faqContext}
`;
}

function getProviderStatus(
  error: unknown
): number | undefined {
  if (
    error &&
    typeof error === "object" &&
    "status" in error
  ) {
    const status = Number(error.status);

    if (Number.isFinite(status)) {
      return status;
    }
  }

  return undefined;
}

export const chatService = {
  async sendMessage(
    body: unknown
  ): Promise<ChatResult> {
    const input = validateChatInput(body);

    const ai = getAIClient();

    const conversation = input.history.map(
      (entry) => ({
        role:
          entry.role === "assistant"
            ? "model"
            : "user",

        parts: [
          {
            text: entry.content,
          },
        ],
      })
    );

    const contents = [
      ...conversation,

      {
        role: "user",

        parts: [
          {
            text: input.message,
          },
        ],
      },
    ];

    try {
      const response =
        await ai.models.generateContent({
          model: getModel(),

          contents,

          config: {
            systemInstruction:
              getSystemInstruction(),

            temperature: 0.3,

            maxOutputTokens: 600,
          },
        });

      const reply = response.text?.trim();

      if (!reply) {
        throw new ChatError(
          "The assistant could not generate a response. Please try asking a different question.",
          502
        );
      }

      return {
        reply: reply.slice(0, 4000),
      };
    } catch (error) {
      if (error instanceof ChatError) {
        throw error;
      }

      const providerStatus =
        getProviderStatus(error);

      // Do not log API keys, raw user messages
      // or full provider error responses.

      console.error(
        "Gemini chat request failed:",
        providerStatus || "Unknown status"
      );

      if (providerStatus === 429) {
        throw new ChatError(
          "The AI assistant is busy or has reached its usage limit. Please try again later.",
          429
        );
      }

      if (
        providerStatus === 401 ||
        providerStatus === 403 ||
        providerStatus === 404
      ) {
        throw new ChatError(
          "The AI assistant is temporarily unavailable.",
          503
        );
      }

      throw new ChatError(
        "Unable to contact the AI assistant. Please try again later.",
        502
      );
    }
  },
};