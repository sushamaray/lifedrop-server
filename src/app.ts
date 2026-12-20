
import express from "express";
import type { Application, Request, Response } from "express";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";

import type { createAuth } from "./modules/auth/auth.js";
import { requireAuth } from "./middlewares/auth.middleware.js";

export const createApp = (
  auth: ReturnType<typeof createAuth>
): Application => {
  const app = express();

  // CORS configuration
  app.use(
    cors({
      origin: process.env.CLIENT_URL || "http://localhost:3000",
      credentials: true,
    })
  );

  // Better Auth routes
  app.all("/api/auth/{*any}", toNodeHandler(auth));

  // JSON body parser
  app.use(express.json());

  // Public health check
  app.get("/api/health", (_req: Request, res: Response) => {
    res.status(200).json({
      success: true,
      message: "LifeDrop API is running successfully!",
      timestamp: new Date().toISOString(),
    });
  });

  // Protected profile endpoint
  app.get(
    "/api/users/me",
    requireAuth(auth),
    (_req: Request, res: Response) => {
      const user = res.locals.authUser;

      res.status(200).json({
        success: true,
        message: "User profile retrieved successfully",
        data: {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          role: user.role,
          status: user.status,
          bloodGroup: user.bloodGroup,
          district: user.district,
          upazila: user.upazila,
        },
      });
    }
  );

  // 404 handler
  app.use((_req: Request, res: Response) => {
    res.status(404).json({
      success: false,
      message: "API route not found",
    });
  });

  return app;
};