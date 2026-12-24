import type {
  CreateFundingInput,
} from "./funding.types.js";

export const MIN_FUNDING_AMOUNT = 10;

export const MAX_FUNDING_AMOUNT = 100000;

export class FundingError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 400
  ) {
    super(message);
    this.name = "FundingError";
  }
}

export const toMinorUnits = (
  amount: number
): number => {
  if (
    typeof amount !== "number" ||
    !Number.isFinite(amount)
  ) {
    throw new FundingError(
      "Invalid funding amount."
    );
  }

  const scaledAmount = amount * 100;
  const amountMinor = Math.round(scaledAmount);

  if (
    !Number.isSafeInteger(amountMinor) ||
    Math.abs(scaledAmount - amountMinor) > 0.000001
  ) {
    throw new FundingError(
      "Amount must have at most two decimal places."
    );
  }

  return amountMinor;
};

export const validateFundingPhone = (
  value: unknown
): string => {
  if (
    typeof value !== "string" ||
    !value.trim()
  ) {
    throw new FundingError(
      "Phone number is required."
    );
  }

  if (value.length > 30) {
    throw new FundingError(
      "Invalid phone number."
    );
  }

  let phone = value
    .trim()
    .replace(/[\s-]/g, "");

  // Convert international Bangladesh format
  // into the local 11-digit format.
  if (phone.startsWith("+880")) {
    phone = `0${phone.slice(4)}`;
  } else if (phone.startsWith("880")) {
    phone = `0${phone.slice(3)}`;
  }

  if (!/^01[3-9]\d{8}$/.test(phone)) {
    throw new FundingError(
      "Please enter a valid Bangladeshi mobile number."
    );
  }

  return phone;
};

export const validateCreateFunding = (
  body: unknown
): CreateFundingInput => {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {
    throw new FundingError(
      "Invalid funding request."
    );
  }

  const input = body as Record<string, unknown>;

  const allowedFields = [
    "amount",
    "phone",
  ];

  const unknownFields = Object.keys(input).filter(
    (key) => !allowedFields.includes(key)
  );

  if (unknownFields.length > 0) {
    throw new FundingError(
      "Unexpected fields in funding request."
    );
  }

  const amount = input.amount;

  if (
    typeof amount !== "number" ||
    !Number.isFinite(amount)
  ) {
    throw new FundingError(
      "Funding amount must be a valid number."
    );
  }

  if (
    amount < MIN_FUNDING_AMOUNT ||
    amount > MAX_FUNDING_AMOUNT
  ) {
    throw new FundingError(
      `Funding amount must be between BDT ${MIN_FUNDING_AMOUNT} and BDT ${MAX_FUNDING_AMOUNT}.`
    );
  }

  toMinorUnits(amount);

  const phone = validateFundingPhone(
    input.phone
  );

  return {
    amount,
    phone,
  };
};

export const validateTransactionId = (
  value: unknown
): string => {
  if (
    typeof value !== "string" ||
    !/^LD-[a-f0-9]{24}$/.test(value)
  ) {
    throw new FundingError(
      "Invalid transaction ID."
    );
  }

  return value;
};

export const validateValidationId = (
  value: unknown
): string => {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value.length > 200 ||
    !/^[A-Za-z0-9_-]+$/.test(value)
  ) {
    throw new FundingError(
      "Invalid payment validation ID."
    );
  }

  return value;
};

export const parsePositiveInteger = (
  value: unknown,
  fallback: number,
  maximum: number
): number => {
  if (value === undefined) {
    return fallback;
  }

  if (
    typeof value !== "string" ||
    !/^\d+$/.test(value)
  ) {
    throw new FundingError(
      "Invalid pagination parameters."
    );
  }

  const parsed = Number(value);

  if (
    !Number.isSafeInteger(parsed) ||
    parsed < 1 ||
    parsed > maximum
  ) {
    throw new FundingError(
      "Pagination parameters are out of range."
    );
  }

  return parsed;
};