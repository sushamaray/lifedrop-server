import {
  ObjectId,
  type Filter,
} from "mongodb";

import { getDB } from "../../config/db.js";

import type {
  CreateDonationRequestInput,
  DonationRequestDocument,
  DonationRequestFilters,
  DonationDonorDetails,
} from "./donation-request.types.js";

const COLLECTION_NAME = "donationRequests";

const getCollection = () =>
  getDB().collection<DonationRequestDocument>(
    COLLECTION_NAME
  );

// Public filtering options
interface PublicDonationRequestFilters {
  page: number;
  limit: number;
  bloodGroup?: DonationRequestDocument["bloodGroup"];
  district?: string;
  upazila?: string;
}

// Final statuses allowed after donation acceptance.
type FinalDonationStatus = "done" | "canceled";

// Create a new donation request
export const createDonationRequest = async (
  donationRequest: DonationRequestDocument
) => {
  const result = await getCollection().insertOne(
    donationRequest
  );

  return {
    ...donationRequest,
    _id: result.insertedId,
  };
};

// Find a donation request by ID
export const findDonationRequestById = async (
  id: string
) => {
  if (!ObjectId.isValid(id)) {
    return null;
  }

  return getCollection().findOne({
    _id: new ObjectId(id),
  });
};

// Get public pending donation requests with filters
export const findPublicDonationRequests = async (
  filters: PublicDonationRequestFilters
) => {
  const {
    page,
    limit,
    bloodGroup,
    district,
    upazila,
  } = filters;

  const skip = (page - 1) * limit;

  const query: Filter<DonationRequestDocument> = {
    status: "pending",
  };

  if (bloodGroup) {
    query.bloodGroup = bloodGroup;
  }

  if (district) {
    query.recipientDistrict = {
      $regex: `^${escapeRegex(district)}$`,
      $options: "i",
    };
  }

  if (upazila) {
    query.recipientUpazila = {
      $regex: `^${escapeRegex(upazila)}$`,
      $options: "i",
    };
  }

  const [requests, total] = await Promise.all([
    getCollection()
      .find(query)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .toArray(),

    getCollection().countDocuments(query),
  ]);

  return {
    requests,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
};

// Escape user-provided text before using it in a regex.
function escapeRegex(value: string): string {
  return value.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );
}

// Get donation requests created by a specific user
export const findDonationRequestsByRequester = async (
  requesterId: string,
  filters: DonationRequestFilters
) => {
  const { status, page, limit } = filters;
  const skip = (page - 1) * limit;

  const query = {
    requesterId: new ObjectId(requesterId),
    ...(status ? { status } : {}),
  };

  const [requests, total] = await Promise.all([
    getCollection()
      .find(query)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .toArray(),

    getCollection().countDocuments(query),
  ]);

  return {
    requests,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
};

// Get donation requests for admin and volunteer
export const findAllDonationRequests = async (
  filters: DonationRequestFilters
) => {
  const { status, page, limit } = filters;
  const skip = (page - 1) * limit;

  const query = status ? { status } : {};

  const [requests, total] = await Promise.all([
    getCollection()
      .find(query)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .toArray(),

    getCollection().countDocuments(query),
  ]);

  return {
    requests,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
};

// Update a pending request. A null requesterId is reserved for authorized admins.
export const updatePendingDonationRequest = async (
  requestId: string,
  requesterId: string | null,
  input: CreateDonationRequestInput
): Promise<DonationRequestDocument | null> => {
  if (
    !ObjectId.isValid(requestId) ||
    (requesterId !== null && !ObjectId.isValid(requesterId))
  ) {
    return null;
  }

  const filter: Filter<DonationRequestDocument> = {
    _id: new ObjectId(requestId),
    ...(requesterId !== null ? { requesterId: new ObjectId(requesterId) } : {}),
    status: "pending",
  };

  return getCollection().findOneAndUpdate(
    filter,
    {
      $set: {
        recipientName: input.recipientName,
        recipientDistrict: input.recipientDistrict,
        recipientUpazila: input.recipientUpazila,
        hospitalName: input.hospitalName,
        fullAddress: input.fullAddress,
        bloodGroup: input.bloodGroup,
        donationDate: input.donationDate,
        donationTime: input.donationTime,
        requestMessage: input.requestMessage,
        updatedAt: new Date(),
      },
    },
    {
      returnDocument: "after",
    }
  );
};

// Delete a pending request. A null requesterId is reserved for authorized admins.
export const deletePendingDonationRequest = async (
  requestId: string,
  requesterId: string | null
): Promise<boolean> => {
  if (
    !ObjectId.isValid(requestId) ||
    (requesterId !== null && !ObjectId.isValid(requesterId))
  ) {
    return false;
  }

  const filter: Filter<DonationRequestDocument> = {
    _id: new ObjectId(requestId),
    ...(requesterId !== null ? { requesterId: new ObjectId(requesterId) } : {}),
    status: "pending",
  };

  const result = await getCollection().deleteOne(filter);

  return result.deletedCount === 1;
};

// Accept a pending donation request.
//
// The request must still be pending and must not
// already have an assigned donor.
//
// A requester cannot accept their own request.
//
// All conditions are checked atomically to prevent
// multiple donors from accepting the same request.
export const acceptPendingDonationRequest = async (
  requestId: string,
  donor: DonationDonorDetails
): Promise<DonationRequestDocument | null> => {
  if (
    !ObjectId.isValid(requestId) ||
    !ObjectId.isValid(donor.donorId)
  ) {
    return null;
  }

  const filter: Filter<DonationRequestDocument> = {
    _id: new ObjectId(requestId),
    requesterId: {
      $ne: donor.donorId,
    },
    status: "pending",
    donorId: null,
  };

  return getCollection().findOneAndUpdate(
    filter,
    {
      $set: {
        status: "inprogress",
        donorId: donor.donorId,
        donorName: donor.donorName,
        donorEmail: donor.donorEmail,
        updatedAt: new Date(),
      },
    },
    {
      returnDocument: "after",
    }
  );
};

// Update an in-progress donation request
// belonging to the requester.
//
// Only done or canceled transitions are allowed.
// Ownership and current status are checked atomically.
export const updateInProgressDonationStatusByOwner = async (
  requestId: string,
  requesterId: string,
  status: FinalDonationStatus
): Promise<DonationRequestDocument | null> => {
  if (
    !ObjectId.isValid(requestId) ||
    !ObjectId.isValid(requesterId) ||
    (status !== "done" && status !== "canceled")
  ) {
    return null;
  }

  const filter: Filter<DonationRequestDocument> = {
    _id: new ObjectId(requestId),
    requesterId: new ObjectId(requesterId),
    status: "inprogress",
  };

  return getCollection().findOneAndUpdate(
    filter,
    {
      $set: {
        status,
        updatedAt: new Date(),
      },
    },
    {
      returnDocument: "after",
    }
  );
};

// Update an in-progress donation request
// for authorized administrators and volunteers.
//
// Role authorization must be enforced by the
// service and router before calling this function.
export const updateInProgressDonationStatusByManager = async (
  requestId: string,
  status: FinalDonationStatus
): Promise<DonationRequestDocument | null> => {
  if (
    !ObjectId.isValid(requestId) ||
    (status !== "done" && status !== "canceled")
  ) {
    return null;
  }

  const filter: Filter<DonationRequestDocument> = {
    _id: new ObjectId(requestId),
    status: "inprogress",
  };

  return getCollection().findOneAndUpdate(
    filter,
    {
      $set: {
        status,
        updatedAt: new Date(),
      },
    },
    {
      returnDocument: "after",
    }
  );
};