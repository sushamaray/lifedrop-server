import type { RequestHandler } from "express";
import { getDB } from "../../config/db.js";

const BLOOD_GROUPS = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
] as const;

function isValidLocation(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.trim().length <= 100
  );
}

function parsePositiveInteger(
  value: unknown,
  fallback: number,
  maximum: number
): number | null {
  if (value === undefined) {
    return fallback;
  }

  if (
    typeof value !== "string" ||
    !/^[0-9]+$/.test(value)
  ) {
    return null;
  }

  const parsed = Number(value);

  if (
    !Number.isSafeInteger(parsed) ||
    parsed < 1 ||
    parsed > maximum
  ) {
    return null;
  }

  return parsed;
}

export const searchDonors: RequestHandler = async (
  req,
  res
) => {
  try {
    const {
      bloodGroup,
      district,
      upazila,
    } = req.query;

    if (
      typeof bloodGroup !== "string" ||
      !BLOOD_GROUPS.some(
        (group) => group === bloodGroup
      )
    ) {
      res.status(400).json({
        success: false,
        message: "Please select a valid blood group.",
      });
      return;
    }

    if (
      !isValidLocation(district) ||
      !isValidLocation(upazila)
    ) {
      res.status(400).json({
        success: false,
        message: "District and upazila are required.",
      });
      return;
    }

    const page = parsePositiveInteger(
      req.query.page,
      1,
      10000
    );

    const limit = parsePositiveInteger(
      req.query.limit,
      12,
      50
    );

    if (page === null || limit === null) {
      res.status(400).json({
        success: false,
        message: "Invalid pagination parameters.",
      });
      return;
    }

    const collection = getDB().collection("user");

    const query = {
      role: "donor",
      status: "active",
      bloodGroup,
      district: district.trim(),
      upazila: upazila.trim(),
    };

    const collation = {
      locale: "en",
      strength: 2,
    };

    const projection = {
      _id: 1,
      name: 1,
      image: 1,
      bloodGroup: 1,
      district: 1,
      upazila: 1,
    };

    const [donors, total] = await Promise.all([
      collection
        .find(query, { collation })
        .project(projection)
        .sort({ name: 1, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),

      collection.countDocuments(query, {
        collation,
      }),
    ]);

    res.status(200).json({
      success: true,
      message:
        total > 0
          ? "Matching donors found."
          : "No matching donors found.",

      data: donors.map((donor) => ({
        id: donor._id.toString(),
        name: donor.name,
        image: donor.image ?? null,
        bloodGroup: donor.bloodGroup,
        district: donor.district,
        upazila: donor.upazila,
      })),

      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Donor search error:", error);

    res.status(500).json({
      success: false,
      message:
        "Unable to search donors. Please try again.",
    });
  }
};