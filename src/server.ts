
import "dotenv/config";

import { createApp } from "./app.js";
import { connectDB, disconnectDB } from "./config/db.js";
import { createAuth } from "./modules/auth/auth.js";

const PORT = Number(process.env.PORT) || 5000;

const startServer = async (): Promise<void> => {
  try {
    // Connect MongoDB first
    await connectDB();

    // Initialize Better Auth
    const auth = createAuth();

    // Create Express application
    const app = createApp(auth);

    // Start HTTP server
    const server = app.listen(PORT, () => {
      console.log(
        `LifeDrop server running at http://localhost:${PORT}`
      );
      console.log(
        `Better Auth ready at http://localhost:${PORT}/api/auth`
      );
    });

    const shutdown = async () => {
      console.log("Shutting down LifeDrop server...");

      server.close(async () => {
        await disconnectDB();
        process.exit(0);
      });
    };

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
  } catch (error) {
    console.error("Failed to start LifeDrop server:", error);
    process.exit(1);
  }
};

startServer();
