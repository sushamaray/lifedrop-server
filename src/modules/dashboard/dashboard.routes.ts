import { Router } from "express";

import { requireJWT } from "../../middlewares/jwt.middleware.js";
import { requireRole } from "../../middlewares/auth.middleware.js";

import { dashboardController } from "./dashboard.controller.js";

export const createDashboardRouter = (): Router => {
  const router = Router();

  // Require a valid JWT and an active account.
  router.use(requireJWT);

  // Dashboard statistics are available
  // only to administrators and volunteers.
  router.use(requireRole("admin", "volunteer"));

  router.get(
    "/statistics",
    dashboardController.getStatistics
  );

  return router;
};