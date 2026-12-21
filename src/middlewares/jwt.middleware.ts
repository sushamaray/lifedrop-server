
import type { RequestHandler } from "express";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { ObjectId } from "mongodb";

import { getDB } from "../config/db.js";

type UserRole = "donor" | "volunteer" | "admin";

type UserStatus = "active" | "blocked";

interface StoredUser {
  name: string;
  email: string;
  image?: string | null;
  role?: UserRole;
  status?: UserStatus;
  bloodGroup?: string;
  district?: string;
  upazila?: string;
}

const authURL =
  process.env.BETTER_AUTH_URL || "http://localhost:5000";

const normalizedAuthURL = authURL.replace(/\/$/, "");

const JWKS = createRemoteJWKSet(
  new URL(`${normalizedAuthURL}/api/auth/jwks`)
);

export const requireJWT: RequestHandler = async (
  req,
  res,
  next
) => {
  const authorization = req.headers.authorization;

  // Step 1: Require a Bearer token
  if (!authorization?.startsWith("Bearer ")) {
    res.status(401).json({
      success: false,
      message: "Bearer token is required.",
    });
    return;
  }

  const token = authorization.slice(7).trim();

  if (!token || token.split(".").length !== 3) {
    res.status(401).json({
      success: false,
      message: "Invalid JWT format.",
    });
    return;
  }

  try {
    // Step 2: Verify signature, issuer,
    // audience and token expiration
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: normalizedAuthURL,
      audience: normalizedAuthURL,
      algorithms: ["EdDSA"],
      requiredClaims: ["sub", "iat", "exp"],
    });

    const userId = payload.sub;

    if (!userId || !ObjectId.isValid(userId)) {
      res.status(401).json({
        success: false,
        message: "Invalid JWT subject.",
      });
      return;
    }

    // Step 3: Check current user in MongoDB
    const user = await getDB()
      .collection<StoredUser>("user")
      .findOne(
        { _id: new ObjectId(userId) },
        {
          projection: {
            name: 1,
            email: 1,
            image: 1,
            role: 1,
            status: 1,
            bloodGroup: 1,
            district: 1,
            upazila: 1,
          },
        }
      );

    if (!user) {
      res.status(401).json({
        success: false,
        message: "User account not found.",
      });
      return;
    }

    // Step 4: Enforce account status
    if (user.status !== "active") {
      res.status(403).json({
        success: false,
        message:
          user.status === "blocked"
            ? "Your account has been blocked."
            : "Your account is not active.",
      });
      return;
    }

    // Step 5: Validate current role
    if (
      user.role !== "donor" &&
      user.role !== "volunteer" &&
      user.role !== "admin"
    ) {
      res.status(403).json({
        success: false,
        message: "Invalid user role.",
      });
      return;
    }

    // Step 6: Attach verified user
    res.locals.authUser = {
      id: userId,
      name: user.name,
      email: user.email,
      image: user.image,
      role: user.role,
      status: user.status,
      bloodGroup: user.bloodGroup,
      district: user.district,
      upazila: user.upazila,
    };

    next();
  } catch (error) {
    console.error(
      "JWT verification failed:",
      error instanceof Error ? error.name : "Unknown error"
    );

    res.status(401).json({
      success: false,
      message: "Invalid or expired JWT.",
    });
  }
};