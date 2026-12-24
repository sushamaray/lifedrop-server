export type ChatRole = "user" | "assistant";

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface ChatInput {
  message: string;
  history: ChatMessage[];
}

export interface ChatResult {
  reply: string;
}

export interface ChatFAQ {
  question: string;
  answer: string;
}