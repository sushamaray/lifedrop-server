export interface DonorStatistics {
  total: number;
  active: number;
  blocked: number;
}

export interface DonationRequestStatistics {
  total: number;
  pending: number;
  inprogress: number;
  done: number;
  canceled: number;
}

export interface FundingStatistics {
  totalFunding: number | null;
  isAvailable: boolean;
}

export interface DonationTrendPoint {
  date: string;
  count: number;
}

export interface DashboardStatistics {
  donationTrend: {
    today: string;
    points: DonationTrendPoint[];
  };
  donors: DonorStatistics;
  donationRequests: DonationRequestStatistics;
  funding: FundingStatistics;
}

export interface DashboardStatisticsResponse {
  success: true;
  message: string;
  data: DashboardStatistics;
}
