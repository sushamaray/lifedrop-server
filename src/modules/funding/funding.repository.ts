import { ObjectId } from "mongodb";

import { getDB } from "../../config/db.js";

import type {
  FundingDocument,
  FundingListResult,
  FundingStatus,
  VerifiedFundingPayment,
} from "./funding.types.js";

const getFundingCollection = () => {
  return getDB().collection<FundingDocument>(
    "fundings"
  );
};

export const fundingRepository = {
  async ensureIndexes(): Promise<void> {
    const collection = getFundingCollection();

    await collection.createIndexes([
      {
        key: { transactionId: 1 },
        unique: true,
        name: "funding_transaction_unique",
      },
      {
        key: { validationId: 1 },
        unique: true,
        partialFilterExpression: {
          validationId: { $type: "string" },
        },
        name: "funding_validation_unique",
      },
      {
        key: {
          status: 1,
          paidAt: -1,
          _id: -1,
        },
        name: "funding_paid_history",
      },
    ]);
  },

  async create(
    funding: FundingDocument
  ): Promise<FundingDocument> {
    const result = await getFundingCollection()
      .insertOne(funding);

    return {
      ...funding,
      _id: result.insertedId,
    };
  },

  async findByTransactionId(
    transactionId: string
  ): Promise<FundingDocument | null> {
    return getFundingCollection().findOne({
      transactionId,
    });
  },

  async findByTransactionAndUser(
    transactionId: string,
    userId: string
  ): Promise<FundingDocument | null> {
    if (!ObjectId.isValid(userId)) {
      return null;
    }

    return getFundingCollection().findOne({
      transactionId,
      userId: new ObjectId(userId),
    });
  },

  async saveGatewaySession(
    transactionId: string,
    sessionKey: string | null
  ): Promise<void> {
    await getFundingCollection().updateOne(
      {
        transactionId,
        status: "pending",
      },
      {
        $set: {
          gatewaySessionKey: sessionKey,
          updatedAt: new Date(),
        },
      }
    );
  },

  async markPaid(
    payment: VerifiedFundingPayment
  ): Promise<FundingDocument | null> {
    const now = new Date();

    return getFundingCollection()
      .findOneAndUpdate(
        {
          transactionId: payment.transactionId,

          amountMinor: payment.amountMinor,

          currency: payment.currency,

          status: {
            $in: [
              "pending",
              "failed",
              "canceled",
            ],
          },
        },
        {
          $set: {
            status: "paid",
            validationId: payment.validationId,
            bankTransactionId:
              payment.bankTransactionId,
            paidAt: now,
            updatedAt: now,
          },
        },
        {
          returnDocument: "after",
        }
      );
  },

  async updateUnpaidStatus(
    transactionId: string,
    status: Extract<
      FundingStatus,
      "failed" | "canceled"
    >
  ): Promise<void> {
    await getFundingCollection().updateOne(
      {
        transactionId,
        status: "pending",
      },
      {
        $set: {
          status,
          updatedAt: new Date(),
        },
      }
    );
  },

  async getPaidFundings(
    page: number,
    limit: number
  ): Promise<FundingListResult> {
    const collection = getFundingCollection();

    const filter = {
      status: "paid" as const,
    };

    const skip = (page - 1) * limit;

    const [fundings, total] = await Promise.all([
      collection
        .find(filter)
        .project<
          Pick<
            FundingDocument,
            | "userName"
            | "amountMinor"
            | "currency"
            | "paidAt"
          > & {
            _id: ObjectId;
          }
        >({
          _id: 1,
          userName: 1,
          amountMinor: 1,
          currency: 1,
          paidAt: 1,
        })
        .sort({
          paidAt: -1,
          _id: -1,
        })
        .skip(skip)
        .limit(limit)
        .toArray(),

      collection.countDocuments(filter),
    ]);

    return {
      data: fundings.map((funding) => ({
        id: funding._id.toString(),
        userName: funding.userName,
        amount: funding.amountMinor / 100,
        currency: funding.currency,
        fundingDate:
          funding.paidAt!.toISOString(),
      })),

      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  },

  async getTotalFunding(): Promise<number> {
    const [result] =
      await getFundingCollection()
        .aggregate<{
          totalMinor: number;
        }>([
          {
            $match: {
              status: "paid",
              currency: "BDT",
            },
          },
          {
            $group: {
              _id: null,
              totalMinor: {
                $sum: "$amountMinor",
              },
            },
          },
          {
            $project: {
              _id: 0,
              totalMinor: 1,
            },
          },
        ])
        .toArray();

    return (result?.totalMinor ?? 0) / 100;
  },
};