
import type { RequestHandler } from "express";
import {
  userService,
  UserServiceError,
} from "./user.service.js";

import type {
  UserFilters,
  UserRole,
  UserStatus,
} from "./user.repository.js";

const roles: UserRole[] = [
  "donor",
  "volunteer",
  "admin",
];

const statuses: UserStatus[] = [
  "active",
  "blocked",
];

// Handle service errors consistently
const handleError = (
  error: unknown,
  res: Parameters<RequestHandler>[1]
): void => {
  if (error instanceof UserServiceError) {
    res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
    return;
  }

  console.error("User management error:", error);

  res.status(500).json({
    success: false,
    message: "Internal server error.",
  });
};

export const userController = {
  getAllUsers: (async (req, res) => {
    try {
      const status = req.query.status;
      const role = req.query.role;

      if (
        status !== undefined &&
        (typeof status !== "string" ||
          !statuses.includes(status as UserStatus))
      ) {
        res.status(400).json({
          success: false,
          message: "Invalid status filter.",
        });
        return;
      }

      if (
        role !== undefined &&
        (typeof role !== "string" ||
          !roles.includes(role as UserRole))
      ) {
        res.status(400).json({
          success: false,
          message: "Invalid role filter.",
        });
        return;
      }

      const parsePositiveInteger = (
        value: unknown,
        fallback: number
      ): number | null => {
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

        if (!Number.isSafeInteger(parsed) || parsed < 1) {
          return null;
        }

        return parsed;
      };

      const page = parsePositiveInteger(req.query.page, 1);
      const limit = parsePositiveInteger(req.query.limit, 10);

      if (page === null || limit === null || limit > 100) {
        res.status(400).json({
          success: false,
          message:
            "Page and limit must be positive integers. Maximum limit is 100.",
        });
        return;
      }

      const filters: UserFilters = {};

      if (typeof status === "string") {
        filters.status = status as UserStatus;
      }

      if (typeof role === "string") {
        filters.role = role as UserRole;
      }

      const result = await userService.getAllUsers(
        filters,
        page,
        limit
      );

      res.status(200).json({
        success: true,
        message: "Users retrieved successfully.",
        data: result.users.map((user) => ({
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          image: user.image,
          role: user.role,
          status: user.status,
          bloodGroup: user.bloodGroup,
          district: user.district,
          upazila: user.upazila,
          createdAt: user.createdAt,
        })),
        pagination: result.pagination,
      });
    } catch (error) {
      handleError(error, res);
    }
  }) satisfies RequestHandler,

  getUserById: (async (req, res) => {
    try {
      const id = req.params.id;

      if (typeof id !== "string") {
        res.status(400).json({
          success: false,
          message: "Invalid user ID.",
        });
        return;
      }

      const user = await userService.getUserById(id);

      res.status(200).json({
        success: true,
        data: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          image: user.image,
          role: user.role,
          status: user.status,
          bloodGroup: user.bloodGroup,
          district: user.district,
          upazila: user.upazila,
          createdAt: user.createdAt,
        },
      });
    } catch (error) {
      handleError(error, res);
    }
  }) satisfies RequestHandler,

  updateUserStatus: (async (req, res) => {
    try {
      const id = req.params.id;
      const status: unknown = req.body?.status;

      if (typeof id !== "string") {
        res.status(400).json({
          success: false,
          message: "Invalid user ID.",
        });
        return;
      }

      if (
        typeof status !== "string" ||
        !statuses.includes(status as UserStatus)
      ) {
        res.status(400).json({
          success: false,
          message: "Invalid user status.",
        });
        return;
      }

      const adminId = res.locals.authUser.id as string;

      const result = await userService.changeUserStatus(
        id,
        status as UserStatus,
        adminId
      );

      res.status(200).json({
        success: true,
        ...result,
      });
    } catch (error) {
      handleError(error, res);
    }
  }) satisfies RequestHandler,

  updateUserRole: (async (req, res) => {
    try {
      const id = req.params.id;
      const role: unknown = req.body?.role;

      if (typeof id !== "string") {
        res.status(400).json({
          success: false,
          message: "Invalid user ID.",
        });
        return;
      }

      if (
        typeof role !== "string" ||
        !roles.includes(role as UserRole)
      ) {
        res.status(400).json({
          success: false,
          message: "Invalid user role.",
        });
        return;
      }

      const adminId = res.locals.authUser.id as string;

      const result = await userService.changeUserRole(
        id,
        role as UserRole,
        adminId
      );

      res.status(200).json({
        success: true,
        ...result,
      });
    } catch (error) {
      handleError(error, res);
    }
  }) satisfies RequestHandler,
};