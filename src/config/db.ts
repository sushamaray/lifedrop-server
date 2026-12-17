
import { Db, MongoClient, ServerApiVersion } from "mongodb";

let client: MongoClient | null = null;
let database: Db | null = null;

export const connectDB = async (): Promise<Db> => {
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.DB_NAME || "lifedrop";

  if (!uri) {
    throw new Error("MONGODB_URI is missing from environment variables");
  }

  if (database) {
    return database;
  }

  client = new MongoClient(uri, {
    serverApi: {
      version: ServerApiVersion.v1,
      strict: true,
      deprecationErrors: true,
    },
  });

  try {
    await client.connect();

    const db = client.db(dbName);

    await db.command({ ping: 1 });

    database = db;

    console.log("MongoDB connected successfully!");
    console.log(`Database: ${dbName}`);

    return db;
  } catch (error) {
    await client.close();
    client = null;
    throw error;
  }
};

export const getDB = (): Db => {
  if (!database) {
    throw new Error("Database is not connected");
  }

  return database;
};

export const disconnectDB = async (): Promise<void> => {
  if (client) {
    await client.close();
    client = null;
    database = null;
  }
};