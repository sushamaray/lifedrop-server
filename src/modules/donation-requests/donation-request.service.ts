
import { ObjectId } from "mongodb";

import {
  createDonationRequest,
  findDonationRequestById,
  findPublicDonationRequests,
  findDonationRequestsByRequester,
  findAllDonationRequests,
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

type CreateDonationResult =
  | {
      success: true;
      data: DonationRequestDocument;
    }
  | {
      success: false;
      errors: Record<string, string>;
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
// Avoid returning the complete MongoDB document.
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

// Donor: create a donation request.
export const createDonationRequestService = async (
  input: unknown,
  user: AuthenticatedDonationUser
): Promise<CreateDonationResult> => {
  // Only active donors can create requests.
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

    // Requester identity comes from verified JWT.
    requesterId: new ObjectId(user.id),
    requesterName: user.name,
    requesterEmail: user.email,

    // New requests always start as pending.
    status: "pending",

    // A donor is assigned later.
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
// Supports blood group, district and upazila filters.
// Return only public-safe fields.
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