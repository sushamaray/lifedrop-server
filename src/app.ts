
import express from "express";
import type { Application, Request, Response } from "express";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";

import type { createAuth } from "./modules/auth/auth.js";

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
  // Express 5 catch-all route syntax
  app.all("/api/auth/{*any}", toNodeHandler(auth));

  // Body parser must come after Better Auth
  app.use(express.json());

  // Health check route
  app.get("/api/health", (_req: Request, res: Response) => {
    res.status(200).json({
      success: true,
      message: "LifeDrop API is running successfully!",
      timestamp: new Date().toISOString(),
    });
  });

  // 404 handler
  app.use((_req: Request, res: Response) => {
    res.status(404).json({
      success: false,
      message: "API route not found",
    });
  });

  return app;
};