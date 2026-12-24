import { ObjectId } from "mongodb";

import {
  createDonationRequest,
  findDonationRequestById,
  findPublicDonationRequests,
  findDonationRequestsByRequester,
  findAllDonationRequests,
  updatePendingDonationRequest,
  deletePendingDonationRequest,
  acceptPendingDonationRequest,
  updateInProgressDonationStatusByOwner,
  updateInProgressDonationStatusByManager,
} from "./donation-request.repository.js";

import {
  validateCreateDonationRequest,
} from "./donation-request.validation.js";

import type {
  DonationRequestDocument,
  DonationRequestFilters,
} from "./donation-request.types.js";

// Authenticated user information comes from verified JWT.
export interface AuthenticatedDonationUser {
  id: string;
  name: string;
  email: string;
  role: "donor" | "volunteer" | "admin";
  status: "active" | "blocked";
}

// Result for creating a donation request.
type CreateDonationResult =
  | {
      success: true;
      data: DonationRequestDocument;
    }
  | {
      success: false;
      errors: Record<string, string>;
    };

// Result for operations returning a donation request.
type UpdateDonationResult =
  | {
      success: true;
      data: DonationRequestDocument;
    }
  | {
      success: false;
      statusCode: 400 | 403 | 404 | 409;
      message: string;
      errors?: Record<string, string>;
    };

// Result for deleting a donation request.
type DeleteDonationResult =
  | {
      success: true;
    }
  | {
      success: false;
      statusCode: 400 | 403 | 404;
      message: string;
    };

// Public donation request filtering options.
export interface PublicDonationFilters {
  bloodGroup?: DonationRequestDocument["bloodGroup"];
  district?: string;
  upazila?: string;
}

// Fields safe to expose through public APIs.
type PublicDonationRequest = Pick<
  DonationRequestDocument,
  | "_id"
  | "recipientName"
  | "recipientDistrict"
  | "recipientUpazila"
  | "hospitalName"
  | "fullAddress"
  | "bloodGroup"
  | "donationDate"
  | "donationTime"
  | "requestMessage"
  | "status"
  | "createdAt"
>;

// Explicitly select public fields.
const toPublicDonationRequest = (
  request: DonationRequestDocument
): PublicDonationRequest => {
  return {
    _id: request._id,
    recipientName: request.recipientName,
    recipientDistrict: request.recipientDistrict,
    recipientUpazila: request.recipientUpazila,
    hospitalName: request.hospitalName,
    fullAddress: request.fullAddress,
    bloodGroup: request.bloodGroup,
    donationDate: request.donationDate,
    donationTime: request.donationTime,
    requestMessage: request.requestMessage,
    status: request.status,
    createdAt: request.createdAt,
  };
};

// Check whether a verified user can manage donor requests.
const canManageOwnRequests = (
  user: AuthenticatedDonationUser
): boolean => {
  return (
    user.role === "donor" &&
    user.status === "active" &&
    ObjectId.isValid(user.id)
  );
};

// Check whether a user is an active manager.
const canManageAllRequests = (
  user: AuthenticatedDonationUser
): boolean => {
  return (
    (user.role === "admin" ||
      user.role === "volunteer") &&
    user.status === "active" &&
    ObjectId.isValid(user.id)
  );
};

// Donor: create a donation request.
export const createDonationRequestService = async (
  input: unknown,
  user: AuthenticatedDonationUser
): Promise<CreateDonationResult> => {
  if (
    user.role !== "donor" ||
    user.status !== "active"
  ) {
    return {
      success: false,
      errors: {
        authorization:
          "Only active donor accounts can create donation requests.",
      },
    };
  }

  const validation = validateCreateDonationRequest(input);

  if (!validation.success) {
    return validation;
  }

  if (!ObjectId.isValid(user.id)) {
    return {
      success: false,
      errors: {
        authorization: "Invalid authenticated user.",
      },
    };
  }

  const now = new Date();

  const donationRequest: DonationRequestDocument = {
    ...validation.data,

    requesterId: new ObjectId(user.id),
    requesterName: user.name,
    requesterEmail: user.email,

    status: "pending",

    donorId: null,
    donorName: null,
    donorEmail: null,

    createdAt: now,
    updatedAt: now,
  };

  const savedRequest = await createDonationRequest(
    donationRequest
  );

  return {
    success: true,
    data: savedRequest,
  };
};

// Public: list pending donation requests.
export const getPublicDonationRequestsService = async (
  page: number,
  limit: number,
  filters: PublicDonationFilters = {}
) => {
  const result = await findPublicDonationRequests({
    page,
    limit,
    ...(filters.bloodGroup
      ? { bloodGroup: filters.bloodGroup }
      : {}),
    ...(filters.district
      ? { district: filters.district }
      : {}),
    ...(filters.upazila
      ? { upazila: filters.upazila }
      : {}),
  });

  return {
    ...result,
    requests: result.requests.map(
      toPublicDonationRequest
    ),
  };
};

// Public: get details for a pending request.
export const getPublicDonationRequestByIdService = async (
  id: string
): Promise<PublicDonationRequest | null> => {
  const request = await findDonationRequestById(id);

  if (!request || request.status !== "pending") {
    return null;
  }

  return toPublicDonationRequest(request);
};

// Donor: list own donation requests.
export const getMyDonationRequestsService = async (
  userId: string,
  filters: DonationRequestFilters
) => {
  if (!ObjectId.isValid(userId)) {
    return null;
  }

  return findDonationRequestsByRequester(
    userId,
    filters
  );
};

// Admin/Volunteer: list donation requests.
// Role authorization is enforced by the router.
export const getAllDonationRequestsService = async (
  filters: DonationRequestFilters
) => {
  return findAllDonationRequests(filters);
};

// Active donor owner or admin: edit a pending donation request.
export const updateDonationRequestService = async (
  requestId: string,
  input: unknown,
  user: AuthenticatedDonationUser
): Promise<UpdateDonationResult> => {
  const isAdmin = user.role === "admin" && canManageAllRequests(user);

  if (!canManageOwnRequests(user) && !isAdmin) {
    return {
      success: false,
      statusCode: 403,
      message:
        "You cannot edit donation requests.",
    };
  }

  if (!ObjectId.isValid(requestId)) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid donation request ID.",
    };
  }

  const validation = validateCreateDonationRequest(input);

  if (!validation.success) {
    return {
      success: false,
      statusCode: 400,
      message: "Donation request validation failed.",
      errors: validation.errors,
    };
  }

  const updatedRequest =
    await updatePendingDonationRequest(
      requestId,
      isAdmin ? null : user.id,
      validation.data
    );

  if (!updatedRequest) {
    return {
      success: false,
      statusCode: 404,
      message:
        "Pending donation request not found or not available for editing.",
    };
  }

  return {
    success: true,
    data: updatedRequest,
  };
};

// Active donor owner or admin: delete a pending donation request.
export const deleteDonationRequestService = async (
  requestId: string,
  user: AuthenticatedDonationUser
): Promise<DeleteDonationResult> => {
  const isAdmin = user.role === "admin" && canManageAllRequests(user);

  if (!canManageOwnRequests(user) && !isAdmin) {
    return {
      success: false,
      statusCode: 403,
      message:
        "You cannot delete donation requests.",
    };
  }

  if (!ObjectId.isValid(requestId)) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid donation request ID.",
    };
  }

  const deleted =
    await deletePendingDonationRequest(
      requestId,
      isAdmin ? null : user.id
    );

  if (!deleted) {
    return {
      success: false,
      statusCode: 404,
      message:
        "Pending donation request not found or not available for deletion.",
    };
  }

  return {
    success: true,
  };
};

// Donor: accept another user's pending donation request.
//
// Donor identity comes exclusively from verified JWT
// and the current MongoDB user record.
export const acceptDonationRequestService = async (
  requestId: string,
  user: AuthenticatedDonationUser
): Promise<UpdateDonationResult> => {
  if (!canManageOwnRequests(user)) {
    return {
      success: false,
      statusCode: 403,
      message:
        "Only active donors can accept donation requests.",
    };
  }

  if (!ObjectId.isValid(requestId)) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid donation request ID.",
    };
  }

  const request =
    await findDonationRequestById(requestId);

  if (!request) {
    return {
      success: false,
      statusCode: 404,
      message: "Donation request not found.",
    };
  }

  if (request.requesterId.equals(user.id)) {
    return {
      success: false,
      statusCode: 403,
      message:
        "You cannot accept your own donation request.",
    };
  }

  if (
    request.status !== "pending" ||
    request.donorId
  ) {
    return {
      success: false,
      statusCode: 409,
      message:
        "This donation request is no longer available.",
    };
  }

  const updatedRequest =
    await acceptPendingDonationRequest(
      requestId,
      {
        donorId: new ObjectId(user.id),
        donorName: user.name,
        donorEmail: user.email,
      }
    );

  // The atomic update can fail if another donor
  // accepts the request at the same time.
  if (!updatedRequest) {
    return {
      success: false,
      statusCode: 409,
      message:
        "This donation request is no longer available.",
    };
  }

  return {
    success: true,
    data: updatedRequest,
  };
};

// Update an in-progress donation request.
//
// Donors can update their own requests.
// Admins and volunteers can update all requests.
//
// Only done and canceled are accepted.
export const updateDonationRequestStatusService = async (
  requestId: string,
  input: unknown,
  user: AuthenticatedDonationUser
): Promise<UpdateDonationResult> => {
  const isDonor = canManageOwnRequests(user);
  const isManager = canManageAllRequests(user);

  if (!isDonor && !isManager) {
    return {
      success: false,
      statusCode: 403,
      message:
        "You cannot update donation request statuses.",
    };
  }

  if (!ObjectId.isValid(requestId)) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid donation request ID.",
    };
  }

  if (
    typeof input !== "object" ||
    input === null ||
    Array.isArray(input)
  ) {
    return {
      success: false,
      statusCode: 400,
      message:
        "Request body must be a JSON object.",
    };
  }

  const body = input as Record<string, unknown>;

  // Prevent unexpected or unauthorized fields.
  if (
    Object.keys(body).some(
      (key) => key !== "status"
    )
  ) {
    return {
      success: false,
      statusCode: 400,
      message:
        "Only the status field is allowed.",
    };
  }

  const status = body.status;

  if (
    status !== "done" &&
    status !== "canceled"
  ) {
    return {
      success: false,
      statusCode: 400,
      message:
        "Status must be either done or canceled.",
    };
  }

  const request =
    await findDonationRequestById(requestId);

  if (!request) {
    return {
      success: false,
      statusCode: 404,
      message: "Donation request not found.",
    };
  }

  if (
    isDonor &&
    !request.requesterId.equals(user.id)
  ) {
    return {
      success: false,
      statusCode: 403,
      message:
        "You can only update your own donation requests.",
    };
  }

  if (request.status !== "inprogress") {
    return {
      success: false,
      statusCode: 409,
      message:
        "Only in-progress donation requests can be marked as done or canceled.",
    };
  }

  const updatedRequest = isManager
    ? await updateInProgressDonationStatusByManager(
        requestId,
        status
      )
    : await updateInProgressDonationStatusByOwner(
        requestId,
        user.id,
        status
      );

  if (!updatedRequest) {
    return {
      success: false,
      statusCode: 409,
      message:
        "The donation request status has changed. Please refresh and try again.",
    };
  }

  return {
    success: true,
    data: updatedRequest,
  };
};

// Get private donation request details.
//
// Access is limited to:
// - Request owner
// - Assigned donor
// - Active administrators
// - Active volunteers
export const getAuthorizedDonationRequestByIdService = async (
  requestId: string,
  user: AuthenticatedDonationUser
): Promise<UpdateDonationResult> => {
  if (
    !canManageOwnRequests(user) &&
    !canManageAllRequests(user)
  ) {
    return {
      success: false,
      statusCode: 403,
      message:
        "You cannot access donation request details.",
    };
  }

  if (!ObjectId.isValid(requestId)) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid donation request ID.",
    };
  }

  const request =
    await findDonationRequestById(requestId);

  if (!request) {
    return {
      success: false,
      statusCode: 404,
      message: "Donation request not found.",
    };
  }

  const isOwner =
    request.requesterId.equals(user.id);

  const isAssignedDonor =
    request.donorId?.equals(user.id) === true;

  const isManager =
    canManageAllRequests(user);

  if (
    !isOwner &&
    !isAssignedDonor &&
    !isManager
  ) {
    return {
      success: false,
      statusCode: 403,
      message:
        "You do not have permission to view this donation request.",
    };
  }

  return {
    success: true,
    data: request,
  };
};