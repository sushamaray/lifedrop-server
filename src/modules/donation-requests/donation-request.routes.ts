import { Router } from "express";

import { requireJWT } from "../../middlewares/jwt.middleware.js";
import { requireRole } from "../../middlewares/auth.middleware.js";

import {
  createDonationRequestController,
  getPublicDonationRequestsController,
  getPublicDonationRequestByIdController,
  getMyDonationRequestsController,
  getAllDonationRequestsController,
  updateDonationRequestController,
  deleteDonationRequestController,
  acceptDonationRequestController,
  updateDonationRequestStatusController,
  getAuthorizedDonationRequestByIdController,
} from "./donation-request.controller.js";

export const createDonationRequestRouter = (): Router => {
  const router = Router();

  // Public: list pending donation requests.
  router.get(
    "/",
    getPublicDonationRequestsController
  );

  // Donor: view own donation requests.
  router.get(
    "/my",
    requireJWT,
    requireRole("donor"),
    getMyDonationRequestsController
  );

  // Admin and Volunteer: view all donation requests.
  router.get(
    "/manage",
    requireJWT,
    requireRole("admin", "volunteer"),
    getAllDonationRequestsController
  );

  // Protected: view authorized donation request details.
  //
  // Ownership, assigned donor and management
  // permissions are checked by the service.
  router.get(
    "/:id/details",
    requireJWT,
    requireRole("donor", "admin", "volunteer"),
    getAuthorizedDonationRequestByIdController
  );

  // Public: view pending donation request details.
  router.get(
    "/:id",
    getPublicDonationRequestByIdController
  );

  // Donor: create a new donation request.
  router.post(
    "/",
    requireJWT,
    requireRole("donor"),
    createDonationRequestController
  );

  // Donor: accept another user's pending request.
  //
  // Donor identity comes from verified JWT.
  router.patch(
    "/:id/donate",
    requireJWT,
    requireRole("donor"),
    acceptDonationRequestController
  );

  // Donor owner, Admin and Volunteer:
  // mark an in-progress request as done or canceled.
  //
  // Ownership and valid status transitions
  // are enforced by the service and repository.
  router.patch(
    "/:id/status",
    requireJWT,
    requireRole("donor", "admin", "volunteer"),
    updateDonationRequestStatusController
  );

  // Donor owner or Admin: edit pending donation request.
  router.put(
    "/:id",
    requireJWT,
    requireRole("donor", "admin"),
    updateDonationRequestController
  );

  // Donor owner or Admin: delete pending donation request.
  router.delete(
    "/:id",
    requireJWT,
    requireRole("donor", "admin"),
    deleteDonationRequestController
  );

  return router;
};