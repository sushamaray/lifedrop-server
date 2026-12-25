
import { betterAuth } from "better-auth";
import { jwt } from "better-auth/plugins";
import { mongodbAdapter } from "@better-auth/mongo-adapter";

import { getDB, getMongoClient } from "../../config/db.js";

export const createAuth = () => {
  const db = getDB();
  const client = getMongoClient();

  return betterAuth({
    database: mongodbAdapter(db, {
      client,
    }),

    baseURL:
      process.env.BETTER_AUTH_URL ||
      "http://localhost:5000",

    basePath: "/api/auth",

    advanced: {
      useSecureCookies: process.env.NODE_ENV === "production",

      defaultCookieAttributes: {
        sameSite:
          process.env.NODE_ENV === "production"
            ? "none"
            : "lax",

        secure: process.env.NODE_ENV === "production",
        httpOnly: true,
      },
    },

    trustedOrigins: [
      process.env.CLIENT_URL || "http://localhost:3000",
    ],

    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      minPasswordLength: 8,
    },

    user: {
      additionalFields: {
        role: {
          type: "string",
          required: false,
          defaultValue: "donor",
          input: false,
        },

        status: {
          type: "string",
          required: false,
          defaultValue: "active",
          input: false,
        },

        bloodGroup: {
          type: "string",
          required: true,
          input: true,
        },

        district: {
          type: "string",
          required: true,
          input: true,
        },

        upazila: {
          type: "string",
          required: true,
          input: true,
        },
      },
    },

    plugins: [
      jwt(),
    ],
  });
};