import uploadRoutes from "./modules/uploads/upload.routes.js";
import { createChatRouter } from "./modules/chat/chat.routes.js";
import express from "express";
import type {
  Application,
  Request,
  Response,
} from "express";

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

import { createFundingRouter } from "./modules/funding/funding.routes.js";

export const createApp = (
  auth: ReturnType<typeof createAuth>
): Application => {
  const app = express();

  // Trust the Render reverse proxy in production.
  if (process.env.RENDER === "true") {
    app.set("trust proxy", 1);
  }

  // CORS configuration
  app.use(
    cors({
      origin:
        process.env.CLIENT_URL ||
        "http://localhost:3000",
      credentials: true,
    })
  );

  // Better Auth routes
  // Must be registered before express.json()
  app.all(
    "/api/auth/{*any}",
    toNodeHandler(auth)
  );

  // JSON body parser
  app.use(express.json());
  app.use("/api/uploads", uploadRoutes);

  app.use("/api/chat", createChatRouter());

  // Public health check
  app.get(
    "/api/health",
    (_req: Request, res: Response) => {
      res.status(200).json({
        success: true,
        message:
          "LifeDrop API is running successfully!",
        timestamp: new Date().toISOString(),
      });
    }
  );

  // Session-protected profile endpoint
  // Available to donor, volunteer and admin
  app.get(
    "/api/users/me",
    requireAuth(auth),
    (_req: Request, res: Response) => {
      const user = res.locals.authUser;

      res.status(200).json({
        success: true,
        message:
          "User profile retrieved successfully",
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

  // User Management and Donor Search APIs
  app.use(
    "/api/users",
    createUserRouter()
  );

  // Donation Request APIs
  app.use(
    "/api/donation-requests",
    createDonationRequestRouter()
  );

  // JWT-protected Dashboard Statistics API
  app.use(
    "/api/dashboard",
    createDashboardRouter()
  );

  // Funding and SSLCommerz Payment APIs
  app.use(
    "/api/fundings",
    createFundingRouter()
  );

  // Admin authorization test
  app.get(
    "/api/admin/test",
    requireAuth(auth),
    requireRole("admin"),
    (_req: Request, res: Response) => {
      res.status(200).json({
        success: true,
        message:
          "Admin access granted successfully!",
      });
    }
  );

  // JWT verification test
  app.get(
    "/api/jwt/test",
    requireJWT,
    (_req: Request, res: Response) => {
      const user = res.locals.authUser;

      res.status(200).json({
        success: true,
        message:
          "JWT verification successful!",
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

  // API route not found
  app.use(
    (_req: Request, res: Response) => {
      res.status(404).json({
        success: false,
        message: "API route not found",
      });
    }
  );

  return app;
};