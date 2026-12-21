
import type { RequestHandler } from "express";
import { ObjectId } from "mongodb";

import {
  createDonationRequestService,
  getPublicDonationRequestsService,
  getPublicDonationRequestByIdService,
  getMyDonationRequestsService,
  getAllDonationRequestsService,
  type AuthenticatedDonationUser,
} from "./donation-request.service.js";

import {
  DONATION_REQUEST_STATUSES,
  type DonationRequestFilters,
  type DonationRequestStatus,
} from "./donation-request.types.js";

// Validate pagination values.
const parsePositiveInteger = (
  value: unknown,
  fallback: number,
  maximum: number
): number | null => {
  if (value === undefined) {
    return fallback;
  }

  if (
    typeof value !== "string" ||
    !/^[1-9]\d*$/.test(value)
  ) {
    return null;
  }

  const parsed = Number(value);

  if (
    !Number.isSafeInteger(parsed) ||
    parsed > maximum
  ) {
    return null;
  }

  return parsed;
};

// Read and validate listing filters.
const parseFilters = (
  query: Record<string, unknown>,
  allowStatus: boolean
):
  | { success: true; data: DonationRequestFilters }
  | { success: false; message: string } => {
  const page = parsePositiveInteger(
    query.page,
    1,
    1_000_000
  );

  const limit = parsePositiveInteger(
    query.limit,
    10,
    100
  );

  if (page === null || limit === null) {
    return {
      success: false,
      message:
        "Page must be a positive integer and limit must be between 1 and 100.",
    };
  }

  let status: DonationRequestStatus | undefined;

  if (query.status !== undefined) {
    if (!allowStatus) {
      return {
        success: false,
        message:
          "Status filtering is not available for public requests.",
      };
    }

    if (
      typeof query.status !== "string" ||
      !DONATION_REQUEST_STATUSES.includes(
        query.status as DonationRequestStatus
      )
    ) {
      return {
        success: false,
        message: "Invalid donation request status.",
      };
    }

    status = query.status as DonationRequestStatus;
  }

  return {
    success: true,
    data: {
      page,
      limit,
      ...(status ? { status } : {}),
    },
  };
};

// POST /api/donation-requests
// Requires an active donor JWT.
export const createDonationRequestController: RequestHandler =
  async (req, res) => {
    try {
      const user = res.locals
        .authUser as AuthenticatedDonationUser;

      const result = await createDonationRequestService(
        req.body,
        user
      );

      if (!result.success) {
        const isAuthorizationError =
          Boolean(result.errors.authorization);

        res.status(
          isAuthorizationError ? 403 : 400
        ).json({
          success: false,
          message: isAuthorizationError
            ? "You cannot create a donation request."
            : "Donation request validation failed.",
          errors: result.errors,
        });

        return;
      }

      res.status(201).json({
        success: true,
        message: "Donation request created successfully.",
        data: result.data,
      });
    } catch (error) {
      console.error(
        "Create donation request failed:",
        error
      );

      res.status(500).json({
        success: false,
        message: "Failed to create donation request.",
      });
    }
  };

// GET /api/donation-requests
// Public: pending requests only.
export const getPublicDonationRequestsController: RequestHandler =
  async (req, res) => {
    try {
      const filters = parseFilters(req.query, false);

      if (!filters.success) {
        res.status(400).json({
          success: false,
          message: filters.message,
        });
        return;
      }

      const result =
        await getPublicDonationRequestsService(
          filters.data.page,
          filters.data.limit
        );

      res.status(200).json({
        success: true,
        message: "Donation requests retrieved successfully.",
        data: result.requests,
        pagination: {
          total: result.total,
          page: result.page,
          limit: result.limit,
          totalPages: result.totalPages,
        },
      });
    } catch (error) {
      console.error(
        "Get public donation requests failed:",
        error
      );

      res.status(500).json({
        success: false,
        message: "Failed to retrieve donation requests.",
      });
    }
  };

// GET /api/donation-requests/:id
// Public: pending request details only.
export const getPublicDonationRequestByIdController: RequestHandler =
  async (req, res) => {
    try {
      const id = req.params.id;

      if (
        typeof id !== "string" ||
        !ObjectId.isValid(id)
      ) {
        res.status(400).json({
          success: false,
          message: "Invalid donation request ID.",
        });
        return;
      }

      const request =
        await getPublicDonationRequestByIdService(id);

      if (!request) {
        res.status(404).json({
          success: false,
          message: "Donation request not found.",
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: "Donation request retrieved successfully.",
        data: request,
      });
    } catch (error) {
      console.error(
        "Get donation request details failed:",
        error
      );

      res.status(500).json({
        success: false,
        message: "Failed to retrieve donation request.",
      });
    }
  };

// GET /api/donation-requests/my
// Requires authenticated donor.
export const getMyDonationRequestsController: RequestHandler =
  async (req, res) => {
    try {
      const user = res.locals
        .authUser as AuthenticatedDonationUser;

      const filters = parseFilters(req.query, true);

      if (!filters.success) {
        res.status(400).json({
          success: false,
          message: filters.message,
        });
        return;
      }

      const result =
        await getMyDonationRequestsService(
          user.id,
          filters.data
        );

      if (!result) {
        res.status(400).json({
          success: false,
          message: "Invalid authenticated user.",
        });
        return;
      }

      res.status(200).json({
        success: true,
        message:
          "Your donation requests retrieved successfully.",
        data: result.requests,
        pagination: {
          total: result.total,
          page: result.page,
          limit: result.limit,
          totalPages: result.totalPages,
        },
      });
    } catch (error) {
      console.error(
        "Get my donation requests failed:",
        error
      );

      res.status(500).json({
        success: false,
        message:
          "Failed to retrieve your donation requests.",
      });
    }
  };

// GET /api/donation-requests/manage
// Requires admin or volunteer authorization.
export const getAllDonationRequestsController: RequestHandler =
  async (req, res) => {
    try {
      const filters = parseFilters(req.query, true);

      if (!filters.success) {
        res.status(400).json({
          success: false,
          message: filters.message,
        });
        return;
      }

      const result =
        await getAllDonationRequestsService(
          filters.data
        );

      res.status(200).json({
        success: true,
        message:
          "All donation requests retrieved successfully.",
        data: result.requests,
        pagination: {
          total: result.total,
          page: result.page,
          limit: result.limit,
          totalPages: result.totalPages,
        },
      });
    } catch (error) {
      console.error(
        "Get all donation requests failed:",
        error
      );

      res.status(500).json({
        success: false,
        message: "Failed to retrieve donation requests.",
      });
    }
  };