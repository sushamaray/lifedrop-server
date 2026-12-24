import type { RequestHandler } from "express";
import { ObjectId } from "mongodb";

import {
  createDonationRequestService,
  getPublicDonationRequestsService,
  getPublicDonationRequestByIdService,
  getMyDonationRequestsService,
  getAllDonationRequestsService,
  updateDonationRequestService,
  deleteDonationRequestService,
  acceptDonationRequestService,
  updateDonationRequestStatusService,
  getAuthorizedDonationRequestByIdService,
  type AuthenticatedDonationUser,
  type PublicDonationFilters,
} from "./donation-request.service.js";

import {
  BLOOD_GROUPS,
  DONATION_REQUEST_STATUSES,
  type DonationRequestFilters,
  type DonationRequestStatus,
  type DonationRequestDocument,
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

// Read and validate pagination and status filters.
// Used by public, donor and management listings.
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

// Validate a location filter.
const parseLocationFilter = (
  value: unknown
):
  | { success: true; value?: string }
  | { success: false } => {
  if (value === undefined) {
    return {
      success: true,
    };
  }

  if (typeof value !== "string") {
    return {
      success: false,
    };
  }

  const trimmed = value.trim();

  if (
    trimmed.length === 0 ||
    trimmed.length > 100
  ) {
    return {
      success: false,
    };
  }

  return {
    success: true,
    value: trimmed,
  };
};

// Validate public donation request filters.
const parsePublicFilters = (
  query: Record<string, unknown>
):
  | { success: true; data: PublicDonationFilters }
  | { success: false; message: string } => {
  const filters: PublicDonationFilters = {};

  if (query.bloodGroup !== undefined) {
    if (
      typeof query.bloodGroup !== "string" ||
      !BLOOD_GROUPS.includes(
        query.bloodGroup as DonationRequestDocument["bloodGroup"]
      )
    ) {
      return {
        success: false,
        message: "Invalid blood group filter.",
      };
    }

    filters.bloodGroup =
      query.bloodGroup as DonationRequestDocument["bloodGroup"];
  }

  const district = parseLocationFilter(
    query.district
  );

  if (!district.success) {
    return {
      success: false,
      message:
        "District must be a non-empty string with at most 100 characters.",
    };
  }

  if (district.value) {
    filters.district = district.value;
  }

  const upazila = parseLocationFilter(
    query.upazila
  );

  if (!upazila.success) {
    return {
      success: false,
      message:
        "Upazila must be a non-empty string with at most 100 characters.",
    };
  }

  if (upazila.value) {
    filters.upazila = upazila.value;
  }

  return {
    success: true,
    data: filters,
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
      const pagination = parseFilters(
        req.query,
        false
      );

      if (!pagination.success) {
        res.status(400).json({
          success: false,
          message: pagination.message,
        });
        return;
      }

      const publicFilters = parsePublicFilters(
        req.query
      );

      if (!publicFilters.success) {
        res.status(400).json({
          success: false,
          message: publicFilters.message,
        });
        return;
      }

      const result =
        await getPublicDonationRequestsService(
          pagination.data.page,
          pagination.data.limit,
          publicFilters.data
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

// PUT /api/donation-requests/:id
// Donor owner or Admin: edit pending donation request.
export const updateDonationRequestController: RequestHandler =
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

      const user = res.locals
        .authUser as AuthenticatedDonationUser;

      const result = await updateDonationRequestService(
        id,
        req.body,
        user
      );

      if (!result.success) {
        res.status(result.statusCode).json({
          success: false,
          message: result.message,
          ...(result.errors
            ? { errors: result.errors }
            : {}),
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: "Donation request updated successfully.",
        data: result.data,
      });
    } catch (error) {
      console.error(
        "Update donation request failed:",
        error
      );

      res.status(500).json({
        success: false,
        message: "Failed to update donation request.",
      });
    }
  };

// DELETE /api/donation-requests/:id
// Donor owner or Admin: delete pending donation request.
export const deleteDonationRequestController: RequestHandler =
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

      const user = res.locals
        .authUser as AuthenticatedDonationUser;

      const result = await deleteDonationRequestService(
        id,
        user
      );

      if (!result.success) {
        res.status(result.statusCode).json({
          success: false,
          message: result.message,
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: "Donation request deleted successfully.",
      });
    } catch (error) {
      console.error(
        "Delete donation request failed:",
        error
      );

      res.status(500).json({
        success: false,
        message: "Failed to delete donation request.",
      });
    }
  };

// PATCH /api/donation-requests/:id/donate
// Active donor: accept another user's pending request.
export const acceptDonationRequestController: RequestHandler =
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

      const user = res.locals
        .authUser as AuthenticatedDonationUser;

      // Donor identity must come from verified JWT.
      // The client does not need to submit any fields.
      if (
        req.body !== undefined &&
        (
          typeof req.body !== "object" ||
          req.body === null ||
          Array.isArray(req.body) ||
          Object.keys(req.body).length > 0
        )
      ) {
        res.status(400).json({
          success: false,
          message:
            "Donation acceptance does not accept request body fields.",
        });
        return;
      }

      const result =
        await acceptDonationRequestService(
          id,
          user
        );

      if (!result.success) {
        res.status(result.statusCode).json({
          success: false,
          message: result.message,
        });
        return;
      }

      res.status(200).json({
        success: true,
        message:
          "Donation request accepted successfully.",
        data: result.data,
      });
    } catch (error) {
      console.error(
        "Accept donation request failed:",
        error
      );

      res.status(500).json({
        success: false,
        message:
          "Failed to accept donation request.",
      });
    }
  };

// PATCH /api/donation-requests/:id/status
// Donor owner, admin or volunteer:
// mark an in-progress request as done or canceled.
export const updateDonationRequestStatusController: RequestHandler =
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

      const user = res.locals
        .authUser as AuthenticatedDonationUser;

      const result =
        await updateDonationRequestStatusService(
          id,
          req.body,
          user
        );

      if (!result.success) {
        res.status(result.statusCode).json({
          success: false,
          message: result.message,
          ...(result.errors
            ? { errors: result.errors }
            : {}),
        });
        return;
      }

      res.status(200).json({
        success: true,
        message:
          "Donation request status updated successfully.",
        data: result.data,
      });
    } catch (error) {
      console.error(
        "Update donation request status failed:",
        error
      );

      res.status(500).json({
        success: false,
        message:
          "Failed to update donation request status.",
      });
    }
  };

// GET /api/donation-requests/:id/details
// Protected details for authorized users.
export const getAuthorizedDonationRequestByIdController: RequestHandler =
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

      const user = res.locals
        .authUser as AuthenticatedDonationUser;

      const result =
        await getAuthorizedDonationRequestByIdService(
          id,
          user
        );

      if (!result.success) {
        res.status(result.statusCode).json({
          success: false,
          message: result.message,
        });
        return;
      }

      res.status(200).json({
        success: true,
        message:
          "Donation request details retrieved successfully.",
        data: result.data,
      });
    } catch (error) {
      console.error(
        "Get authorized donation request details failed:",
        error
      );

      res.status(500).json({
        success: false,
        message:
          "Failed to retrieve donation request details.",
      });
    }
  };