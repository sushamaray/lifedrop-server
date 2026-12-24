import express, { Router } from "express";

import { requireJWT } from "../../middlewares/jwt.middleware.js";

import { fundingController } from "./funding.controller.js";

export const createFundingRouter = (): Router => {
  const router = Router();

  const parseCallback = express.urlencoded({
    extended: false,
    limit: "32kb",
    parameterLimit: 100,
  });

  // Public payment gateway callbacks.
  // Successful payments require server-side
  // verification before being credited.

  router.post(
    "/success",
    parseCallback,
    fundingController.success
  );

  router.post(
    "/failure",
    parseCallback,
    fundingController.failure
  );

  router.post(
    "/cancel",
    parseCallback,
    fundingController.cancel
  );

  router.post(
    "/ipn",
    parseCallback,
    fundingController.ipn
  );

  // All remaining routes require an active
  // authenticated user.

  router.use(requireJWT);

  router.get(
    "/",
    fundingController.getAll
  );

  router.post(
    "/init",
    fundingController.initiate
  );

  router.get(
    "/status/:transactionId",
    fundingController.getStatus
  );

  return router;
};