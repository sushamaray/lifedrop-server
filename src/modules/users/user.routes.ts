import { Router } from "express";

import { requireJWT } from "../../middlewares/jwt.middleware.js";
import { requireRole } from "../../middlewares/auth.middleware.js";

import { userController } from "./user.controller.js";
import { searchDonors } from "./donor-search.controller.js";

export const createUserRouter = (): Router => {
  const router = Router();

  // Public donor search endpoint
  // Must be registered before JWT middleware
  // and the dynamic /:id route
  router.get("/search", searchDonors);

  // All user management routes require a valid JWT
  router.use(requireJWT);

  // Only admins can manage users
  router.use(requireRole("admin"));

  // Get all users with filtering and pagination
  router.get("/", userController.getAllUsers);

  // Get a specific user
  router.get("/:id", userController.getUserById);

  // Block or unblock a user
  router.patch(
    "/:id/status",
    userController.updateUserStatus
  );

  // Promote donor to volunteer or admin
  // Promote volunteer to admin
  router.patch(
    "/:id/role",
    userController.updateUserRole
  );

  return router;
};