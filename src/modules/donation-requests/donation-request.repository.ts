
import { ObjectId } from "mongodb";

import { getDB } from "../../config/db.js";

import type {
  DonationRequestDocument,
  DonationRequestFilters,
} from "./donation-request.types.js";

const COLLECTION_NAME = "donationRequests";

const getCollection = () =>
  getDB().collection<DonationRequestDocument>(
    COLLECTION_NAME
  );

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

// Get public pending donation requests
export const findPublicDonationRequests = async (
  filters: Pick<
    DonationRequestFilters,
    "page" | "limit"
  >
) => {
  const { page, limit } = filters;
  const skip = (page - 1) * limit;

  const query = {
    status: "pending" as const,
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