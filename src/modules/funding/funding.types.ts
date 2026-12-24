import type { ObjectId } from "mongodb";

export type FundingStatus =
  | "pending"
  | "paid"
  | "failed"
  | "canceled";

export interface FundingUser {
  id: string;
  name: string;
  email: string;
  district?: string;
  upazila?: string;
  role: "donor" | "volunteer" | "admin";
  status: "active" | "blocked";
}

export interface CreateFundingInput {
  amount: number;
  phone: string;
}

export interface FundingDocument {
  _id?: ObjectId;

  transactionId: string;

  userId: ObjectId;
  userName: string;
  userEmail: string;

  amountMinor: number;
  currency: "BDT";

  status: FundingStatus;

  gatewaySessionKey: string | null;
  validationId: string | null;
  bankTransactionId: string | null;

  createdAt: Date;
  updatedAt: Date;
  paidAt: Date | null;
}

export interface FundingListItem {
  id: string;
  userName: string;
  amount: number;
  currency: "BDT";
  fundingDate: string;
}

export interface FundingPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface FundingListResult {
  data: FundingListItem[];
  pagination: FundingPagination;
}

export interface FundingInitResult {
  transactionId: string;
  gatewayUrl: string;
}

export interface VerifiedFundingPayment {
  transactionId: string;
  validationId: string;
  bankTransactionId: string | null;
  amountMinor: number;
  currency: "BDT";
}

export interface FundingPaymentResult {
  transactionId: string;
  status: FundingStatus;
}