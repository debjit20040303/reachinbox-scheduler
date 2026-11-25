
import dotenv from "dotenv";
dotenv.config();

import app from "./app";
import prisma from "./config/database";
import redisConnection from "./config/redis";
import { verifySMTP } from "./services/mail.service";

import "./workers/email.worker";

const PORT = Number(process.env.PORT || 5000);

async function startServer() {
  try {
    // PostgreSQL
    await prisma.$connect();
    console.log("PostgreSQL connected successfully");

    // Redis
    await redisConnection.ping();
    console.log("Redis connected successfully");

    // SMTP
    await verifySMTP();

    // Express
    app.listen(PORT, () => {
      console.log(
        `PulseMail running on http://localhost:${PORT}`
      );
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
}

startServer();
