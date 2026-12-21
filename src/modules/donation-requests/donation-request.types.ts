
import type { ObjectId } from "mongodb";

// Allowed donation request statuses
export const DONATION_REQUEST_STATUSES = [
  "pending",
  "inprogress",
  "done",
  "canceled",
] as const;

export type DonationRequestStatus =
  (typeof DONATION_REQUEST_STATUSES)[number];

// Supported blood groups
export const BLOOD_GROUPS = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
] as const;

export type BloodGroup =
  (typeof BLOOD_GROUPS)[number];

// Fields accepted when creating a donation request.
// Requester and donor details are NOT accepted from clients.
export interface CreateDonationRequestInput {
  recipientName: string;
  recipientDistrict: string;
  recipientUpazila: string;
  hospitalName: string;
  fullAddress: string;
  bloodGroup: BloodGroup;
  donationDate: string;
  donationTime: string;
  requestMessage: string;
}

// Fields stored in MongoDB
export interface DonationRequestDocument
  extends CreateDonationRequestInput {
  _id?: ObjectId;

  requesterId: ObjectId;
  requesterName: string;
  requesterEmail: string;

  status: DonationRequestStatus;

  donorId: ObjectId | null;
  donorName: string | null;
  donorEmail: string | null;

  createdAt: Date;
  updatedAt: Date;
}

// Supported listing filters
export interface DonationRequestFilters {
  status?: DonationRequestStatus;
  page: number;
  limit: number;
}

// Information required when a donor accepts a request
export interface DonationDonorDetails {
  donorId: ObjectId;
  donorName: string;
  donorEmail: string;
}