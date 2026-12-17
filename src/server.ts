
import "dotenv/config";
import app from "./app.js";
import { connectDB, disconnectDB } from "./config/db.js";

const PORT = Number(process.env.PORT) || 5000;

const startServer = async (): Promise<void> => {
  try {
    await connectDB();

    const server = app.listen(PORT, () => {
      console.log(
        `LifeDrop server running at http://localhost:${PORT}`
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