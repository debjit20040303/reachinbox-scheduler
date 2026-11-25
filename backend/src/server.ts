import dotenv from "dotenv";
dotenv.config();

import app from "./app";
import prisma from "./config/database";
import redisConnection from "./config/redis";
import "./workers/email.worker";
import "dotenv/config";

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await prisma.$connect();
    console.log("PostgreSQL connected successfully");

    await redisConnection.ping();
    console.log("Redis connected successfully");

    app.listen(PORT, () => {
      console.log(`PulseMail running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
}

startServer();