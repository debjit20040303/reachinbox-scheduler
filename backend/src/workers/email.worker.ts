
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

    console.log("----------------------------------");
    console.log("Processing email:", emailId);
    console.log("Recipient:", recipientEmail);
    console.log("Attempt:", job.attemptsMade + 1);
    console.log("----------------------------------");

    try {
      // 1. Check rate limit
      const rateLimit = await checkRateLimit(getSenderEmail());

      console.log("[RateLimiter]", {
        allowed: rateLimit.allowed,
        reason: rateLimit.reason,
        retryAfterMs: rateLimit.retryAfterMs,
      });

      if (!rateLimit.allowed) {
        if (!token) {
          throw new Error("Missing BullMQ job lock token");
        }

        const retryAfterMs = Math.max(
          1000,
          rateLimit.retryAfterMs
        );

        await prisma.email.update({
          where: { id: emailId },
          data: {
            status: "scheduled",
            errorMessage: null,
          },
        });

        await job.moveToDelayed(
          Date.now() + retryAfterMs,
          token
        );

        console.log(
          `Email delayed: ${emailId}, ${retryAfterMs}ms`
        );

        throw new DelayedError();
      }

      // 2. Mark as processing
      await prisma.email.update({
        where: { id: emailId },
        data: {
          status: "processing",
          errorMessage: null,
        },
      });

      // 3. Send email
      console.log("Sending email through SMTP...");

      const result = await sendEmail(
        recipientEmail,
        subject,
        body
      );

      // 4. Mark as sent
      await prisma.email.update({
        where: { id: emailId },
        data: {
          status: "sent",
          sentAt: new Date(),
          errorMessage: null,
        },
      });

      console.log("EMAIL SENT SUCCESSFULLY");
      console.log("Email ID:", emailId);
      console.log("Message ID:", result.messageId);
      console.log("Preview URL:", result.previewUrl);

      return {
        success: true,
        messageId: result.messageId,
        previewUrl: result.previewUrl,
      };
    } catch (error) {
      // BullMQ delayed jobs are not failed jobs
      if (error instanceof DelayedError) {
        throw error;
      }

      const message =
        error instanceof Error
          ? error.message
          : String(error);

      const maxAttempts = Number(job.opts.attempts || 1);
      const currentAttempt = job.attemptsMade + 1;
      const isFinalAttempt = currentAttempt >= maxAttempts;

      console.error("EMAIL PROCESSING ERROR");
      console.error("Email ID:", emailId);
      console.error("Recipient:", recipientEmail);
      console.error("Attempt:", currentAttempt, "/", maxAttempts);
      console.error("Error:", message);

      try {
        await prisma.email.update({
          where: { id: emailId },
          data: {
            status: isFinalAttempt ? "failed" : "queued",
            errorMessage: message,
          },
        });
      } catch (dbError) {
        console.error(
          "Failed to update email status in database:",
          dbError
        );
      }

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
  console.log(`Job ${job.id} completed successfully`);
});

emailWorker.on("failed", (job, error) => {
  console.error(
    `Job ${job?.id} failed:`,
    error.message
  );
});

emailWorker.on("error", (error) => {
  console.error("Worker error:", error);
});

console.log("Email Worker initialized successfully");

export default emailWorker;
