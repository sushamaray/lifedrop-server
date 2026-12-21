
import {
  BLOOD_GROUPS,
  type CreateDonationRequestInput,
  type BloodGroup,
} from "./donation-request.types.js";

type ValidationResult =
  | {
      success: true;
      data: CreateDonationRequestInput;
    }
  | {
      success: false;
      errors: Record<string, string>;
    };

const REQUIRED_FIELDS = [
  "recipientName",
  "recipientDistrict",
  "recipientUpazila",
  "hospitalName",
  "fullAddress",
  "bloodGroup",
  "donationDate",
  "donationTime",
  "requestMessage",
] as const;

const FIELD_LIMITS: Record<string, number> = {
  recipientName: 100,
  recipientDistrict: 100,
  recipientUpazila: 100,
  hospitalName: 200,
  fullAddress: 500,
  bloodGroup: 3,
  donationDate: 10,
  donationTime: 5,
  requestMessage: 2000,
};

const BANGLADESH_TIMEZONE = "Asia/Dhaka";

const isRecord = (
  value: unknown
): value is Record<string, unknown> =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value);

// Get today's date in Bangladesh, regardless of server location.
const getBangladeshToday = (): string => {
  const dateParts = new Intl.DateTimeFormat("en-GB", {
    timeZone: BANGLADESH_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const getPart = (type: string): string => {
    return (
      dateParts.find((part) => part.type === type)?.value ?? ""
    );
  };

  return [
    getPart("year"),
    getPart("month"),
    getPart("day"),
  ].join("-");
};

// Check date format, calendar validity, and Bangladesh date.
const isValidDate = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);

  if (year < 1000 || year > 9999) {
    return false;
  }

  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return false;
  }

  // YYYY-MM-DD strings can be compared chronologically.
  return value >= getBangladeshToday();
};

const isValidTime = (value: string): boolean =>
  /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

export const validateCreateDonationRequest = (
  input: unknown
): ValidationResult => {
  if (!isRecord(input)) {
    return {
      success: false,
      errors: {
        body: "Request body must be a JSON object.",
      },
    };
  }

  const errors: Record<string, string> = {};
  const data: Record<string, string> = {};

  // Reject fields not allowed in the donation request form.
  for (const key of Object.keys(input)) {
    if (
      !REQUIRED_FIELDS.includes(
        key as (typeof REQUIRED_FIELDS)[number]
      )
    ) {
      errors[key] = "This field is not allowed.";
    }
  }

  // Validate required fields.
  for (const field of REQUIRED_FIELDS) {
    const value = input[field];

    if (
      typeof value !== "string" ||
      value.trim().length === 0
    ) {
      errors[field] = "This field is required.";
      continue;
    }

    const trimmed = value.trim();

    if (trimmed.length > FIELD_LIMITS[field]) {
      errors[field] =
        `Maximum ${FIELD_LIMITS[field]} characters allowed.`;
      continue;
    }

    data[field] = trimmed;
  }

  // Validate blood group.
  if (
    data.bloodGroup &&
    !BLOOD_GROUPS.includes(data.bloodGroup as BloodGroup)
  ) {
    errors.bloodGroup = "Invalid blood group.";
  }

  // Validate donation date in Bangladesh timezone.
  if (
    data.donationDate &&
    !isValidDate(data.donationDate)
  ) {
    errors.donationDate =
      "Enter a valid current or future date in Bangladesh (YYYY-MM-DD).";
  }

  // Validate donation time.
  if (
    data.donationTime &&
    !isValidTime(data.donationTime)
  ) {
    errors.donationTime =
      "Enter a valid time in HH:mm format.";
  }

  if (Object.keys(errors).length > 0) {
    return {
      success: false,
      errors,
    };
  }

  return {
    success: true,
    data: data as unknown as CreateDonationRequestInput,
  };
};