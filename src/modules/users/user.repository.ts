
import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";

export type UserRole = "donor" | "volunteer" | "admin";
export type UserStatus = "active" | "blocked";

export interface UserDocument {
  _id: ObjectId;
  name: string;
  email: string;
  image?: string | null;
  role: UserRole;
  status: UserStatus;
  bloodGroup?: string;
  district?: string;
  upazila?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface UserFilters {
  status?: UserStatus;
  role?: UserRole;
}

const getUserCollection = () => {
  return getDB().collection<UserDocument>("user");
};

const publicUserProjection = {
  name: 1,
  email: 1,
  image: 1,
  role: 1,
  status: 1,
  bloodGroup: 1,
  district: 1,
  upazila: 1,
  createdAt: 1,
  updatedAt: 1,
};

export const userRepository = {
  async findAll(
    filters: UserFilters = {},
    page = 1,
    limit = 10
  ) {
    const collection = getUserCollection();

    const safePage = Math.max(1, Math.floor(page));
    const safeLimit = Math.min(100, Math.max(1, Math.floor(limit)));

    const skip = (safePage - 1) * safeLimit;

    const query = {
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.role ? { role: filters.role } : {}),
    };

    const [users, total] = await Promise.all([
      collection
        .find(query)
        .project<UserDocument>(publicUserProjection)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(safeLimit)
        .toArray(),

      collection.countDocuments(query),
    ]);

    return {
      users,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.ceil(total / safeLimit),
      },
    };
  },

  async findById(id: string) {
    if (!ObjectId.isValid(id)) {
      return null;
    }

    return getUserCollection().findOne(
      { _id: new ObjectId(id) },
      { projection: publicUserProjection }
    );
  },

  async updateStatus(
    id: string,
    status: UserStatus
  ) {
    if (!ObjectId.isValid(id)) {
      return null;
    }

    return getUserCollection().updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          status,
          updatedAt: new Date(),
        },
      }
    );
  },

  async updateRole(
    id: string,
    role: UserRole
  ) {
    if (!ObjectId.isValid(id)) {
      return null;
    }

    return getUserCollection().updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          role,
          updatedAt: new Date(),
        },
      }
    );
  },
};