import { getDB } from "../../config/db.js";

import type {
  DonorStatistics,
  DonationRequestStatistics,
} from "./dashboard.types.js";

export const dashboardRepository = {
  async getDonationTrend() {
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Dhaka",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    const currentDate = new Date(`${today}T00:00:00Z`);

    const weeklyStart = new Date(currentDate);
    weeklyStart.setUTCDate(weeklyStart.getUTCDate() - 6);

    const monthlyStart = new Date(currentDate);
    monthlyStart.setUTCDate(1);

    const start = new Date(
      Math.min(weeklyStart.getTime(), monthlyStart.getTime())
    ).toISOString().slice(0, 10);

    const points = await getDB()
      .collection("donationRequests")
      .aggregate<{ date: string; count: number }>([
        {
          $match: {
            status: "done",
            donationDate: {
              $gte: start,
              $lte: today,
            },
          },
        },
        {
          $group: {
            _id: "$donationDate",
            count: { $sum: 1 },
          },
        },
        {
          $project: {
            _id: 0,
            date: "$_id",
            count: 1,
          },
        },
        { $sort: { date: 1 } },
      ])
      .toArray();

    return { today, points };
  },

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
