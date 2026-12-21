
import {
  userRepository,
  type UserFilters,
  type UserRole,
  type UserStatus,
} from "./user.repository.js";

export class UserServiceError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = "UserServiceError";
  }
}

export const userService = {
  async getAllUsers(
    filters: UserFilters = {},
    page = 1,
    limit = 10
  ) {
    return userRepository.findAll(filters, page, limit);
  },

  async getUserById(id: string) {
    const user = await userRepository.findById(id);

    if (!user) {
      throw new UserServiceError(
        404,
        "User not found."
      );
    }

    return user;
  },

  async changeUserStatus(
    targetUserId: string,
    status: UserStatus,
    adminId: string
  ) {
    if (targetUserId === adminId) {
      throw new UserServiceError(
        403,
        "You cannot change your own account status."
      );
    }

    if (!["active", "blocked"].includes(status)) {
      throw new UserServiceError(
        400,
        "Invalid user status."
      );
    }

    const targetUser = await userRepository.findById(
      targetUserId
    );

    if (!targetUser) {
      throw new UserServiceError(
        404,
        "User not found."
      );
    }

    if (targetUser.role === "admin") {
      throw new UserServiceError(
        403,
        "Another admin account cannot be blocked or unblocked."
      );
    }

    if (targetUser.status === status) {
      throw new UserServiceError(
        400,
        `User is already ${status}.`
      );
    }

    const result = await userRepository.updateStatus(
      targetUserId,
      status
    );

    if (!result?.matchedCount) {
      throw new UserServiceError(
        404,
        "User not found."
      );
    }

    return {
      message:
        status === "blocked"
          ? "User blocked successfully."
          : "User unblocked successfully.",
      userId: targetUserId,
      status,
    };
  },

  async changeUserRole(
    targetUserId: string,
    role: UserRole,
    adminId: string
  ) {
    if (targetUserId === adminId) {
      throw new UserServiceError(
        403,
        "You cannot change your own role."
      );
    }

    if (!["donor", "volunteer", "admin"].includes(role)) {
      throw new UserServiceError(
        400,
        "Invalid user role."
      );
    }

    const targetUser = await userRepository.findById(
      targetUserId
    );

    if (!targetUser) {
      throw new UserServiceError(
        404,
        "User not found."
      );
    }

    if (targetUser.role === "admin") {
      throw new UserServiceError(
        403,
        "Another admin's role cannot be changed."
      );
    }

    const allowedTransition =
      (targetUser.role === "donor" &&
        (role === "volunteer" || role === "admin")) ||
      (targetUser.role === "volunteer" &&
        role === "admin");

    if (!allowedTransition) {
      throw new UserServiceError(
        400,
        "This role change is not allowed."
      );
    }

    const result = await userRepository.updateRole(
      targetUserId,
      role
    );

    if (!result?.matchedCount) {
      throw new UserServiceError(
        404,
        "User not found."
      );
    }

    return {
      message: "User role updated successfully.",
      userId: targetUserId,
      role,
    };
  },
};
