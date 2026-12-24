import { Router } from "express";

import {
  rateLimit,
} from "express-rate-limit";

import {
  chatController,
} from "./chat.controller.js";

export const createChatRouter = (): Router => {
  const router = Router();

  const chatRateLimiter = rateLimit({
    windowMs: 60 * 1000,

    limit: 5,

    standardHeaders: "draft-7",

    legacyHeaders: false,

    handler: (_req, res) => {
      res.status(429).json({
        success: false,

        message:
          "Too many chat requests. Please wait a minute and try again.",
      });
    },
  });

  const globalChatRateLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,

    limit: 100,

    keyGenerator: () => "lifedrop-chat-global",

    standardHeaders: false,

    legacyHeaders: false,

    handler: (_req, res) => {
      res.status(429).json({
        success: false,

        message:
          "The AI assistant has reached its temporary usage limit. Please try again later.",
      });
    },
  });

  router.post(
    "/",
    chatRateLimiter,
    globalChatRateLimiter,
    chatController.sendMessage
  );

  return router;
};