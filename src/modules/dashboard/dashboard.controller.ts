import type { Request, Response } from "express";

import { dashboardService } from "./dashboard.service.js";

import type {
  DashboardStatisticsResponse,
} from "./dashboard.types.js";

export const dashboardController = {
  async getStatistics(
    _req: Request,
    res: Response
  ): Promise<void> {
    try {
      const statistics =
        await dashboardService.getStatistics();

      const response: DashboardStatisticsResponse = {
        success: true,
        message:
          "Dashboard statistics retrieved successfully.",
        data: statistics,
      };

      res.status(200).json(response);
    } catch (error) {
      console.error(
        "Dashboard statistics retrieval failed:",
        error
      );

      res.status(500).json({
        success: false,
        message:
          "Unable to retrieve dashboard statistics.",
      });
    }
  },
};