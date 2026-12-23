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

export interface DashboardStatistics {
  donors: DonorStatistics;
  donationRequests: DonationRequestStatistics;
  funding: FundingStatistics;
}

export interface DashboardStatisticsResponse {
  success: true;
  message: string;
  data: DashboardStatistics;
}