import { dashboardRepository } from "./dashboard.repository.js";

import { fundingRepository } from "../funding/funding.repository.js";

import type {
  DashboardStatistics,
  FundingStatistics,
} from "./dashboard.types.js";

export const dashboardService = {
  async getStatistics(): Promise<DashboardStatistics> {
    const [
      donors,
      donationRequests,
      totalFunding,
      donationTrend,
    ] = await Promise.all([
      dashboardRepository.getDonorStatistics(),

      dashboardRepository.getDonationRequestStatistics(),

      fundingRepository.getTotalFunding(),
      dashboardRepository.getDonationTrend(),
    ]);

    const funding: FundingStatistics = {
      totalFunding,
      isAvailable: true,
    };

    return {
      donors,
      donationRequests,
      funding,
      donationTrend,
    };
  },
};
