
import { Router } from "express";

import type { createAuth } from "../auth/auth.js";
import {
  requireAuth,
  requireRole,
} from "../../middlewares/auth.middleware.js";
import { userController } from "./user.controller.js";

type Auth = ReturnType<typeof createAuth>;

export const createUserRouter = (auth: Auth): Router => {
  const router = Router();

  // All routes require an authenticated admin
  router.use(requireAuth(auth));
  router.use(requireRole("admin"));

  // List users with filtering and pagination
  router.get("/", userController.getAllUsers);

  // Get a specific user's information
  router.get("/:id", userController.getUserById);

  // Block or unblock a user
  router.patch("/:id/status", userController.updateUserStatus);

  // Promote a donor to volunteer/admin
  // or a volunteer to admin
  router.patch("/:id/role", userController.updateUserRole);

  return router;
};