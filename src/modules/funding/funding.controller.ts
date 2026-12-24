import type {
  Request,
  Response,
} from "express";

import { fundingService } from "./funding.service.js";

import {
  FundingError,
  validateTransactionId,
} from "./funding.validation.js";

import type {
  FundingUser,
} from "./funding.types.js";

const handleError = (
  res: Response,
  error: unknown
): void => {
  if (error instanceof FundingError) {
    res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });

    return;
  }

  console.error(
    "Funding API error:",
    error instanceof Error
      ? error.name
      : "Unknown error"
  );

  res.status(500).json({
    success: false,
    message: "An unexpected funding error occurred.",
  });
};

export const fundingController = {
  async initiate(
    req: Request,
    res: Response
  ): Promise<void> {
    try {
      const user =
        res.locals.authUser as FundingUser;

      const data =
        await fundingService.initiateFunding(
          user,
          req.body
        );

      res.status(201).json({
        success: true,
        message:
          "Payment session created successfully.",
        data,
      });
    } catch (error) {
      handleError(res, error);
    }
  },

  async getAll(
    req: Request,
    res: Response
  ): Promise<void> {
    try {
      const result =
        await fundingService.getFundings(
          req.query.page,
          req.query.limit
        );

      res.status(200).json({
        success: true,
        message:
          "Funding history retrieved successfully.",
        data: result.data,
        pagination: result.pagination,
      });
    } catch (error) {
      handleError(res, error);
    }
  },

  async getStatus(
    req: Request,
    res: Response
  ): Promise<void> {
    try {
      const user =
        res.locals.authUser as FundingUser;

      const data =
        await fundingService.getPaymentStatus(
          user.id,
          req.params.transactionId
        );

      res.status(200).json({
        success: true,
        message:
          "Payment status retrieved successfully.",
        data,
      });
    } catch (error) {
      handleError(res, error);
    }
  },

  async success(
    req: Request,
    res: Response
  ): Promise<void> {
    let transactionId: string;

    try {
      transactionId = validateTransactionId(
        req.body?.tran_id
      );
    } catch (error) {
      handleError(res, error);
      return;
    }

    try {
      await fundingService.verifyPayment(
        transactionId,
        req.body?.val_id
      );

      res.redirect(
        303,
        fundingService.getResultURL(
          transactionId,
          "success"
        )
      );
    } catch (error) {
      console.error(
        "Payment verification unsuccessful:",
        error instanceof Error
          ? error.name
          : "Unknown error"
      );

      res.redirect(
        303,
        fundingService.getResultURL(
          transactionId,
          "unverified"
        )
      );
    }
  },

  async failure(
    req: Request,
    res: Response
  ): Promise<void> {
    try {
      const transactionId =
        validateTransactionId(
          req.body?.tran_id
        );

      // A browser callback alone is not proof
      // of the actual payment status.
      res.redirect(
        303,
        fundingService.getResultURL(
          transactionId,
          "failed"
        )
      );
    } catch (error) {
      handleError(res, error);
    }
  },

  async cancel(
    req: Request,
    res: Response
  ): Promise<void> {
    try {
      const transactionId =
        validateTransactionId(
          req.body?.tran_id
        );

      // Do not modify the stored payment
      // based on an unverified callback.
      res.redirect(
        303,
        fundingService.getResultURL(
          transactionId,
          "canceled"
        )
      );
    } catch (error) {
      handleError(res, error);
    }
  },

  async ipn(
    req: Request,
    res: Response
  ): Promise<void> {
    try {
      await fundingService.verifyPayment(
        req.body?.tran_id,
        req.body?.val_id
      );

      res.status(200).json({
        success: true,
        message:
          "Payment notification processed successfully.",
      });
    } catch (error) {
      handleError(res, error);
    }
  },
};