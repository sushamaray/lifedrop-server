
import { Router } from "express";

import { requireJWT } from "../../middlewares/jwt.middleware.js";
import { requireRole } from "../../middlewares/auth.middleware.js";

import {
  createDonationRequestController,
  getPublicDonationRequestsController,
  getPublicDonationRequestByIdController,
  getMyDonationRequestsController,
  getAllDonationRequestsController,
} from "./donation-request.controller.js";

export const createDonationRequestRouter = (): Router => {
  const router = Router();

  // Public: list pending donation requests
  router.get(
    "/",
    getPublicDonationRequestsController
  );

  // Donor: view own donation requests
  router.get(
    "/my",
    requireJWT,
    requireRole("donor"),
    getMyDonationRequestsController
  );

  // Admin and Volunteer: view all requests
  router.get(
    "/manage",
    requireJWT,
    requireRole("admin", "volunteer"),
    getAllDonationRequestsController
  );

  // Public: view pending request details
  router.get(
    "/:id",
    getPublicDonationRequestByIdController
  );

  // Donor: create a new donation request
  router.post(
    "/",
    requireJWT,
    requireRole("donor"),
    createDonationRequestController
  );

  return router;
};