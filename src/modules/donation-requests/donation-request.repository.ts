
import {
  ObjectId,
  type Filter,
} from "mongodb";

import { getDB } from "../../config/db.js";

import type {
  CreateDonationRequestInput,
  DonationRequestDocument,
  DonationRequestFilters,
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

  // Only pending requests are publicly visible.
  const query: Filter<DonationRequestDocument> = {
    status: "pending",
  };

  // Exact blood group matching
  if (bloodGroup) {
    query.bloodGroup = bloodGroup;
  }

  // Case-insensitive district matching
  if (district) {
    query.recipientDistrict = {
      $regex: `^${escapeRegex(district)}$`,
      $options: "i",
    };
  }

  // Case-insensitive upazila matching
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

// Update a pending donation request belonging to the requester.
//
// Ownership and pending status are checked in the same
// atomic MongoDB operation.
//
// Only approved form fields and updatedAt are changed.
// Requester identity, status and donor details remain unchanged.
export const updatePendingDonationRequestByOwner = async (
  requestId: string,
  requesterId: string,
  input: CreateDonationRequestInput
): Promise<DonationRequestDocument | null> => {
  if (
    !ObjectId.isValid(requestId) ||
    !ObjectId.isValid(requesterId)
  ) {
    return null;
  }

  const filter: Filter<DonationRequestDocument> = {
    _id: new ObjectId(requestId),
    requesterId: new ObjectId(requesterId),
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

// Delete a pending donation request belonging to the requester.
//
// Ownership and pending status are checked atomically.
// Returns true only when a matching document was deleted.
export const deletePendingDonationRequestByOwner = async (
  requestId: string,
  requesterId: string
): Promise<boolean> => {
  if (
    !ObjectId.isValid(requestId) ||
    !ObjectId.isValid(requesterId)
  ) {
    return false;
  }

  const filter: Filter<DonationRequestDocument> = {
    _id: new ObjectId(requestId),
    requesterId: new ObjectId(requesterId),
    status: "pending",
  };

  const result = await getCollection().deleteOne(filter);

  return result.deletedCount === 1;
};