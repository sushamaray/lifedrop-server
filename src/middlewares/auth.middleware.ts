
import type { RequestHandler } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { ObjectId } from "mongodb";

import type { createAuth } from "../modules/auth/auth.js";
import { getDB } from "../config/db.js";

type Auth = ReturnType<typeof createAuth>;

export type UserRole = "donor" | "volunteer" | "admin";
export type UserStatus = "active" | "blocked";

const validRoles: UserRole[] = [
  "donor",
  "volunteer",
  "admin",
];

type StoredUser = {
  role?: string;
  status?: string;
};

export const requireAuth = (auth: Auth): RequestHandler => {
  return async (req, res, next) => {
    try {
      const session = await auth.api.getSession({
        headers: fromNodeHeaders(req.headers),
      });

      if (!session?.user) {
        res.status(401).json({
          success: false,
          message: "Unauthorized. Please login first.",
        });
        return;
      }

      const userId = session.user.id;

      if (!ObjectId.isValid(userId)) {
        res.status(401).json({
          success: false,
          message: "Invalid user identity.",
        });
        return;
      }

      const db = getDB();

      const currentUser = await db
        .collection<StoredUser>("user")
        .findOne({
          _id: new ObjectId(userId),
        });

      if (!currentUser) {
        res.status(401).json({
          success: false,
          message: "User account not found.",
        });
        return;
      }

      const role = currentUser.role;
      const status = currentUser.status;

      if (status === "blocked") {
        res.status(403).json({
          success: false,
          message: "Your account has been blocked.",
        });
        return;
      }

      if (status !== "active") {
        res.status(403).json({
          success: false,
          message: "Your account is not active.",
        });
        return;
      }

      if (
        !role ||
        !validRoles.includes(role as UserRole)
      ) {
        res.status(403).json({
          success: false,
          message: "Invalid user role.",
        });
        return;
      }

      res.locals.authUser = {
        ...session.user,
        role: role as UserRole,
        status: status as UserStatus,
      };

      next();
    } catch (error) {
      console.error(
        "Authentication middleware error:",
        error
      );

      res.status(500).json({
        success: false,
        message: "Authentication verification failed.",
      });
    }
  };
};

export const requireRole = (
  ...allowedRoles: UserRole[]
): RequestHandler => {
  return (_req, res, next) => {
    const user = res.locals.authUser;

    if (!user) {
      res.status(401).json({
        success: false,
        message: "Unauthorized.",
      });
      return;
    }

    if (!allowedRoles.includes(user.role)) {
      res.status(403).json({
        success: false,
        message: "You do not have permission to access this resource.",
      });
      return;
    }

    next();
  };
};