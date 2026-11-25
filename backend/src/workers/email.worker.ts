
import { Worker, Job, DelayedError } from "bullmq";
import redisConnection from "../config/redis";
import prisma from "../config/database";
import { sendEmail } from "../services/mail.service";
import { checkRateLimit } from "../services/rateLimiter.service";

interface EmailJobData {
  emailId: string;
  recipientEmail: string;
  subject: string;
  body: string;
}

function getSenderEmail(): string {
  const from = process.env.SMTP_FROM || "no-reply@pulsemail.dev";
  const match = from.match(/<(.+)>/);

  return (match?.[1] ?? from).trim().toLowerCase();
}

const emailWorker = new Worker<EmailJobData>(
  "email-queue",
  async (job: Job<EmailJobData>, token?: string) => {
    const { emailId, recipientEmail, subject, body } = job.data;

    // Step 1: Check hourly limit and minimum spacing
    const rateLimit = await checkRateLimit(getSenderEmail());

    // Debug logging
    console.log(
      `[RateLimiter] Job: ${emailId} | Allowed: ${rateLimit.allowed} | Reason: ${rateLimit.reason} | Retry: ${rateLimit.retryAfterMs}ms`
    );

    if (!rateLimit.allowed) {
      if (!token) {
        throw new Error("Missing BullMQ job lock token");
      }

      const retryAfterMs = Math.max(1000, rateLimit.retryAfterMs);
      const nextExecution = Date.now() + retryAfterMs;

      await prisma.email.update({
        where: { id: emailId },
        data: {
          status: "scheduled",
          errorMessage: null,
        },
      });

      if (rateLimit.reason === "hourly") {
        console.log(
          `Hourly rate limit reached. Delaying ${emailId} by ${retryAfterMs}ms`
        );
      } else if (rateLimit.reason === "spacing") {
        console.log(
          `Minimum spacing limit reached. Delaying ${emailId} by ${retryAfterMs}ms`
        );
      }

      await job.moveToDelayed(nextExecution, token);
      throw new DelayedError();
    }

    try {
      // Step 2: Mark email as processing
      await prisma.email.update({
        where: { id: emailId },
        data: {
          status: "processing",
        },
      });

      // Step 3: Send email
      const result = await sendEmail(
        recipientEmail,
        subject,
        body
      );

      // Step 4: Update database after successful sending
      await prisma.email.update({
        where: { id: emailId },
        data: {
          status: "sent",
          sentAt: new Date(),
          errorMessage: null,
        },
      });

      console.log("Email sent:", emailId);
      console.log("Preview URL:", result.previewUrl);

      return {
        success: true,
        messageId: result.messageId,
        previewUrl: result.previewUrl,
      };
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unknown email error";

      const isFinalAttempt =
        job.attemptsMade + 1 >= Number(job.opts.attempts || 1);

      await prisma.email.update({
        where: { id: emailId },
        data: {
          status: isFinalAttempt ? "failed" : "queued",
          errorMessage: message,
        },
      });

      throw error;
    }
  },
  {
    connection: redisConnection,
    concurrency: Number(process.env.WORKER_CONCURRENCY || 5),
  }
);

// Worker events
emailWorker.on("completed", (job) => {
  console.log(`Job ${job.id} completed`);
});

emailWorker.on("failed", (job, error) => {
  console.error(`Job ${job?.id} failed:`, error.message);
});

emailWorker.on("error", (error) => {
  console.error("Worker error:", error);
});

console.log("Email Worker initialized successfully");

export default emailWorker;
