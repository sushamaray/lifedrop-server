
import express from "express";
import type { Application, Request, Response } from "express";
import cors from "cors";
import { toNodeHandler, fromNodeHeaders } from "better-auth/node";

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
  app.all("/api/auth/{*any}", toNodeHandler(auth));

  // JSON body parser
  app.use(express.json());

  // Health check
  app.get("/api/health", (_req: Request, res: Response) => {
    res.status(200).json({
      success: true,
      message: "LifeDrop API is running successfully!",
      timestamp: new Date().toISOString(),
    });
  });

  // Protected user profile endpoint
  app.get("/api/users/me", async (req: Request, res: Response) => {
    try {
      const session = await auth.api.getSession({
        headers: fromNodeHeaders(req.headers),
      });

      if (!session?.user) {
        return res.status(401).json({
          success: false,
          message: "Unauthorized. Please login first.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "User profile retrieved successfully",
        data: {
          id: session.user.id,
          name: session.user.name,
          email: session.user.email,
          image: session.user.image,
          role: session.user.role,
          status: session.user.status,
          bloodGroup: session.user.bloodGroup,
          district: session.user.district,
          upazila: session.user.upazila,
        },
      });
    } catch (error) {
      console.error("Get user profile error:", error);

      return res.status(500).json({
        success: false,
        message: "Internal server error",
      });
    }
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