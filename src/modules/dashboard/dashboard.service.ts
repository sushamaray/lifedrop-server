import { dashboardRepository } from "./dashboard.repository.js";

import type {
  DashboardStatistics,
  FundingStatistics,
} from "./dashboard.types.js";

export const dashboardService = {
  async getStatistics(): Promise<DashboardStatistics> {
    const [donors, donationRequests] = await Promise.all([
      dashboardRepository.getDonorStatistics(),
      dashboardRepository.getDonationRequestStatistics(),
    ]);

    // Funding statistics will be integrated
    // when the funding module is implemented.
    const funding: FundingStatistics = {
      totalFunding: null,
      isAvailable: false,
    };

    return {
      donors,
      donationRequests,
      funding,
    };
  },
};