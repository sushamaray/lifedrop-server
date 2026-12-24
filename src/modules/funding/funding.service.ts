import { randomBytes } from "node:crypto";

import { ObjectId } from "mongodb";

import SSLCommerzPayment from "sslcommerz-lts";

import { fundingRepository } from "./funding.repository.js";

import {
  FundingError,
  toMinorUnits,
  validateCreateFunding,
  validateTransactionId,
  validateValidationId,
  parsePositiveInteger,
} from "./funding.validation.js";

import type {
  FundingUser,
  FundingDocument,
  FundingInitResult,
  FundingListResult,
  FundingPaymentResult,
} from "./funding.types.js";

const getPaymentGateway = () => {
  const storeId =
    process.env.SSLCOMMERZ_STORE_ID?.trim();

  const storePassword =
    process.env.SSLCOMMERZ_STORE_PASS?.trim();

  const isLive =
    process.env.SSLCOMMERZ_STORE_IS_LIVE === "true";

  if (!storeId || !storePassword) {
    throw new FundingError(
      "Payment gateway is currently unavailable.",
      503
    );
  }

  return new SSLCommerzPayment(
    storeId,
    storePassword,
    isLive
  );
};

const getServerURL = (): string => {
  return (
    process.env.API_URL ||
    process.env.BETTER_AUTH_URL ||
    "http://localhost:5000"
  ).replace(/\/+$/, "");
};

const getClientURL = (): string => {
  return (
    process.env.CLIENT_URL ||
    "http://localhost:3000"
  ).replace(/\/+$/, "");
};

const generateTransactionId = (): string => {
  return `LD-${randomBytes(12).toString("hex")}`;
};

const validateGatewayURL = (
  value: unknown
): string => {
  if (typeof value !== "string" || !value) {
    throw new FundingError(
      "Payment gateway did not return a valid URL.",
      502
    );
  }

  let url: URL;

  try {
    url = new URL(value);
  } catch {
    throw new FundingError(
      "Invalid payment gateway URL.",
      502
    );
  }

  const hostname = url.hostname.toLowerCase();

  const allowedHost =
    hostname === "sslcommerz.com" ||
    hostname.endsWith(".sslcommerz.com");

  if (
    url.protocol !== "https:" ||
    !allowedHost ||
    url.username ||
    url.password
  ) {
    throw new FundingError(
      "Untrusted payment gateway URL.",
      502
    );
  }

  return url.toString();
};

const parseGatewayAmount = (
  value: unknown
): number => {
  if (
    typeof value !== "string" &&
    typeof value !== "number"
  ) {
    throw new FundingError(
      "Invalid verified payment amount.",
      400
    );
  }

  if (
    typeof value === "string" &&
    !/^\d+(\.\d{1,2})?$/.test(value)
  ) {
    throw new FundingError(
      "Invalid verified payment amount.",
      400
    );
  }

  const amountMinor = toMinorUnits(Number(value));

  if (amountMinor <= 0) {
    throw new FundingError(
      "Invalid verified payment amount.",
      400
    );
  }

  return amountMinor;
};

export const fundingService = {
  async initiateFunding(
    user: FundingUser,
    body: unknown
  ): Promise<FundingInitResult> {
    if (
      !user ||
      user.status !== "active" ||
      !ObjectId.isValid(user.id)
    ) {
      throw new FundingError(
        "An active account is required.",
        403
      );
    }

    const {
      amount,
      phone,
    } = validateCreateFunding(body);

    const amountMinor = toMinorUnits(amount);

    const gateway = getPaymentGateway();

    const transactionId = generateTransactionId();

    const serverURL = getServerURL();

    const now = new Date();

    const funding: FundingDocument = {
      transactionId,

      userId: new ObjectId(user.id),

      userName: user.name,

      userEmail: user.email,

      amountMinor,

      currency: "BDT",

      status: "pending",

      gatewaySessionKey: null,

      validationId: null,

      bankTransactionId: null,

      createdAt: now,

      updatedAt: now,

      paidAt: null,
    };

    // Create the local funding record before
    // requesting a gateway payment session.
    await fundingRepository.create(funding);

    try {
      const district =
        user.district?.trim() || "Bangladesh";

      const address =
        [user.upazila, user.district]
          .filter(Boolean)
          .join(", ") || "Bangladesh";

      const paymentData = {
        total_amount: (amountMinor / 100).toFixed(2),

        currency: "BDT",

        tran_id: transactionId,

        success_url:
          `${serverURL}/api/fundings/success`,

        fail_url:
          `${serverURL}/api/fundings/failure`,

        cancel_url:
          `${serverURL}/api/fundings/cancel`,

        ipn_url:
          `${serverURL}/api/fundings/ipn`,

        shipping_method: "NO",

        product_name: "LifeDrop Funding",

        product_category: "Donation",

        product_profile: "non-physical-goods",

        cus_name: user.name,

        cus_email: user.email,

        cus_add1: address,

        cus_add2: "",

        cus_city: district,

        cus_state: district,

        cus_postcode: "",

        cus_country: "Bangladesh",

        cus_phone: phone,

        cus_fax: "",
      };

      const response = await gateway.init(
        paymentData
      );

      if (
        response.status !== "SUCCESS" ||
        !response.GatewayPageURL
      ) {
        console.error(
          "SSLCommerz rejected payment initiation.",
          {
            transactionId,
            status: response.status === "FAILED"
              ? "FAILED"
              : "UNEXPECTED_RESPONSE",
          }
        );

        throw new FundingError(
          "Unable to initiate payment.",
          502
        );
      }

      const gatewayUrl = validateGatewayURL(
        response.GatewayPageURL
      );

      await fundingRepository.saveGatewaySession(
        transactionId,
        response.sessionkey || null
      );

      return {
        transactionId,
        gatewayUrl,
      };
    } catch (error) {
      await fundingRepository.updateUnpaidStatus(
        transactionId,
        "failed"
      );

      if (error instanceof FundingError) {
        throw error;
      }

      console.error(
        "Funding initiation failed:",
        error instanceof Error
          ? error.name
          : "Unknown error"
      );

      throw new FundingError(
        "Unable to connect to the payment gateway.",
        502
      );
    }
  },

  async verifyPayment(
    transactionValue: unknown,
    validationValue: unknown
  ): Promise<FundingPaymentResult> {
    const transactionId =
      validateTransactionId(transactionValue);

    const validationId =
      validateValidationId(validationValue);

    const funding =
      await fundingRepository.findByTransactionId(
        transactionId
      );

    if (!funding) {
      throw new FundingError(
        "Funding transaction not found.",
        404
      );
    }

    // Repeated notifications for an already
    // verified payment are handled idempotently.
    if (
      funding.status === "paid" &&
      funding.validationId === validationId
    ) {
      return {
        transactionId,
        status: "paid",
      };
    }

    const gateway = getPaymentGateway();

    let validation: Awaited<
      ReturnType<typeof gateway.validate>
    >;

    try {
      validation = await gateway.validate({
        val_id: validationId,
      });
    } catch {
      throw new FundingError(
        "Payment verification is temporarily unavailable.",
        502
      );
    }

    if (
      validation.status !== "VALID" &&
      validation.status !== "VALIDATED"
    ) {
      throw new FundingError(
        "Payment could not be verified.",
        400
      );
    }

    if (validation.tran_id !== transactionId) {
      throw new FundingError(
        "Payment transaction mismatch.",
        400
      );
    }

    if (validation.val_id !== validationId) {
      throw new FundingError(
        "Payment validation ID mismatch.",
        400
      );
    }

    if (validation.currency !== funding.currency) {
      throw new FundingError(
        "Payment currency mismatch.",
        400
      );
    }

    const verifiedAmountMinor =
      parseGatewayAmount(validation.amount);

    if (
      verifiedAmountMinor !== funding.amountMinor
    ) {
      throw new FundingError(
        "Payment amount mismatch.",
        400
      );
    }

    // Do not automatically credit risky payments.
    if (String(validation.risk_level) !== "0") {
      throw new FundingError(
        "Payment requires further review.",
        409
      );
    }

    if (funding.status === "paid") {
      throw new FundingError(
        "Payment has already been recorded.",
        409
      );
    }

    const bankTransactionId =
      typeof validation.bank_tran_id === "string"
        ? validation.bank_tran_id
        : null;

    const updated =
      await fundingRepository.markPaid({
        transactionId,
        validationId,
        bankTransactionId,
        amountMinor: verifiedAmountMinor,
        currency: "BDT",
      });

    if (!updated) {
      // Another callback may have completed
      // this payment at the same time.
      const current =
        await fundingRepository.findByTransactionId(
          transactionId
        );

      if (
        current?.status === "paid" &&
        current.validationId === validationId
      ) {
        return {
          transactionId,
          status: "paid",
        };
      }

      throw new FundingError(
        "Unable to finalize funding transaction.",
        409
      );
    }

    return {
      transactionId,
      status: "paid",
    };
  },

  async getFundings(
    pageValue: unknown,
    limitValue: unknown
  ): Promise<FundingListResult> {
    const page = parsePositiveInteger(
      pageValue,
      1,
      10000
    );

    const limit = parsePositiveInteger(
      limitValue,
      10,
      100
    );

    return fundingRepository.getPaidFundings(
      page,
      limit
    );
  },

  async getPaymentStatus(
    userId: string,
    transactionValue: unknown
  ): Promise<FundingPaymentResult> {
    const transactionId =
      validateTransactionId(transactionValue);

    const funding =
      await fundingRepository.findByTransactionAndUser(
        transactionId,
        userId
      );

    if (!funding) {
      throw new FundingError(
        "Funding transaction not found.",
        404
      );
    }

    return {
      transactionId,
      status: funding.status,
    };
  },

  getResultURL(
    transactionId: string,
    result:
      | "success"
      | "failed"
      | "canceled"
      | "unverified"
  ): string {
    const url = new URL(
      `${getClientURL()}/funding/result`
    );

    url.searchParams.set(
      "transactionId",
      transactionId
    );

    url.searchParams.set("result", result);

    return url.toString();
  },
};