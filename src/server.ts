import "dotenv/config";

import { createApp } from "./app.js";

import {
  connectDB,
  disconnectDB,
} from "./config/db.js";

import { createAuth } from "./modules/auth/auth.js";

import { fundingRepository } from "./modules/funding/funding.repository.js";

const PORT =
  Number(process.env.PORT) || 5000;

const startServer = async (): Promise<void> => {
  try {
    await connectDB();

    // Ensure funding transaction uniqueness
    // and efficient funding history queries.
    await fundingRepository.ensureIndexes();

    console.log(
      "Funding indexes initialized successfully!"
    );

    const auth = createAuth();

    const app = createApp(auth);

    const server = app.listen(PORT, () => {
      console.log(
        `LifeDrop API is running on port ${PORT}`
      );
    });

    const shutdown = (): void => {
      console.log(
        "Shutting down LifeDrop API..."
      );

      server.close(async () => {
        try {
          await disconnectDB();

          console.log(
            "MongoDB disconnected successfully!"
          );

          process.exit(0);
        } catch (error) {
          console.error(
            "Shutdown error:",
            error
          );

          process.exit(1);
        }
      });
    };

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
  } catch (error) {
    console.error(
      "Failed to start LifeDrop API:",
      error
    );

    process.exit(1);
  }
};

void startServer();