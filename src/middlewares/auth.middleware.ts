
import type { RequestHandler } from "express";
import { fromNodeHeaders } from "better-auth/node";

import type { createAuth } from "../modules/auth/auth.js";

type Auth = ReturnType<typeof createAuth>;

export const requireAuth = (auth: Auth): RequestHandler => {
  return async (req, res, next) => {
    try {
      // Verify Better Auth session
      const session = await auth.api.getSession({
        headers: fromNodeHeaders(req.headers),
      });

      // Reject unauthenticated requests
      if (!session?.user) {
        res.status(401).json({
          success: false,
          message: "Unauthorized. Please login first.",
        });
        return;
      }

      // Reject blocked accounts
      if (session.user.status === "blocked") {
        res.status(403).json({
          success: false,
          message: "Your account has been blocked.",
        });
        return;
      }

      // Make authenticated user available to next handler
      res.locals.authUser = session.user;

      next();
    } catch (error) {
      console.error("Authentication middleware error:", error);

      res.status(500).json({
        success: false,
        message: "Authentication verification failed.",
      });
    }
  };
};