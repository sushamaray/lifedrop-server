import type {
  Request,
  Response,
} from "express";

import {
  chatService,
} from "./chat.service.js";

import {
  ChatError,
} from "./chat.validation.js";

export const chatController = {
  async sendMessage(
    req: Request,
    res: Response
  ): Promise<void> {
    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    try {
      const data =
        await chatService.sendMessage(
          req.body
        );

      res.status(200).json({
        success: true,

        message:
          "Chat response generated successfully.",

        data,
      });
    } catch (error) {
      if (error instanceof ChatError) {
        res.status(error.statusCode).json({
          success: false,
          message: error.message,
        });

        return;
      }

      console.error(
        "Chat API error:",
        error instanceof Error
          ? error.name
          : "Unknown error"
      );

      res.status(500).json({
        success: false,

        message:
          "An unexpected chat error occurred.",
      });
    }
  },
};