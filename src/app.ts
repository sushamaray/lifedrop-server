import express from "express";
import type { Application, Request, Response } from "express";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";

import type { createAuth } from "./modules/auth/auth.js";

import {
  requireAuth,
  requireRole,
} from "./middlewares/auth.middleware.js";

import { requireJWT } from "./middlewares/jwt.middleware.js";

import { createUserRouter } from "./modules/users/user.routes.js";

import { createDonationRequestRouter } from "./modules/donation-requests/donation-request.routes.js";

import { createDashboardRouter } from "./modules/dashboard/dashboard.routes.js";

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
  // Must be registered before express.json()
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

  // Session-protected profile endpoint
  // Available to donor, volunteer and admin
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

  // JWT-protected Admin User Management API
  app.use("/api/users", createUserRouter());

  // Donation Request APIs
  // Public listing/details and JWT-protected management routes
  app.use(
    "/api/donation-requests",
    createDonationRequestRouter()
  );

  // JWT-protected Dashboard Statistics API
  // Available only to active admins and volunteers
  app.use(
    "/api/dashboard",
    createDashboardRouter()
  );

  // Temporary session-based Admin authorization test
  app.get(
    "/api/admin/test",
    requireAuth(auth),
    requireRole("admin"),
    (_req: Request, res: Response) => {
      res.status(200).json({
        success: true,
        message: "Admin access granted successfully!",
      });
    }
  );

  // JWT-protected test endpoint
  app.get(
    "/api/jwt/test",
    requireJWT,
    (_req: Request, res: Response) => {
      const user = res.locals.authUser;

      res.status(200).json({
        success: true,
        message: "JWT verification successful!",
        data: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          status: user.status,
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