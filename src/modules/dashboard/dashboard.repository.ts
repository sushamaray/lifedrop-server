import { getDB } from "../../config/db.js";

import type {
  DonorStatistics,
  DonationRequestStatistics,
} from "./dashboard.types.js";

export const dashboardRepository = {
  async getDonorStatistics(): Promise<DonorStatistics> {
    const [statistics] = await getDB()
      .collection("user")
      .aggregate<DonorStatistics>([
        {
          $match: {
            role: "donor",
          },
        },
        {
          $group: {
            _id: null,

            total: {
              $sum: 1,
            },

            active: {
              $sum: {
                $cond: [
                  { $eq: ["$status", "active"] },
                  1,
                  0,
                ],
              },
            },

            blocked: {
              $sum: {
                $cond: [
                  { $eq: ["$status", "blocked"] },
                  1,
                  0,
                ],
              },
            },
          },
        },
        {
          $project: {
            _id: 0,
            total: 1,
            active: 1,
            blocked: 1,
          },
        },
      ])
      .toArray();

    return (
      statistics ?? {
        total: 0,
        active: 0,
        blocked: 0,
      }
    );
  },

  async getDonationRequestStatistics(): Promise<DonationRequestStatistics> {
    const [statistics] = await getDB()
      .collection("donationRequests")
      .aggregate<DonationRequestStatistics>([
        {
          $group: {
            _id: null,

            total: {
              $sum: 1,
            },

            pending: {
              $sum: {
                $cond: [
                  { $eq: ["$status", "pending"] },
                  1,
                  0,
                ],
              },
            },

            inprogress: {
              $sum: {
                $cond: [
                  { $eq: ["$status", "inprogress"] },
                  1,
                  0,
                ],
              },
            },

            done: {
              $sum: {
                $cond: [
                  { $eq: ["$status", "done"] },
                  1,
                  0,
                ],
              },
            },

            canceled: {
              $sum: {
                $cond: [
                  { $eq: ["$status", "canceled"] },
                  1,
                  0,
                ],
              },
            },
          },
        },
        {
          $project: {
            _id: 0,
            total: 1,
            pending: 1,
            inprogress: 1,
            done: 1,
            canceled: 1,
          },
        },
      ])
      .toArray();

    return (
      statistics ?? {
        total: 0,
        pending: 0,
        inprogress: 0,
        done: 0,
        canceled: 0,
      }
    );
  },
};