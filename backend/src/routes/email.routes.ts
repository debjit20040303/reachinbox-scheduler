
import { Router, Request } from "express";
import { Prisma } from "@prisma/client";
import { emailQueue } from "../queues/email.queue";
import prisma from "../config/database";

const router = Router();

// ==========================================
// IDEMPOTENCY HELPERS
// ==========================================

function getIdempotencyKey(req: Request): string | null {
  const key = req.header("Idempotency-Key")?.trim();

  if (!key) return null;

  if (key.length > 255) {
    throw new Error("Idempotency-Key must not exceed 255 characters");
  }

  return key;
}

async function findExistingEmail(key: string | null) {
  if (!key) return null;

  return prisma.email.findUnique({
    where: { idempotencyKey: key },
  });
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

// ==========================================
// GET EMAIL STATISTICS
// ==========================================

router.get("/stats", async (_req, res) => {
  try {
    const groupedEmails = await prisma.email.groupBy({
      by: ["status"],
      _count: { id: true },
    });

    const stats = {
      totalEmails: 0,
      sentEmails: 0,
      scheduledEmails: 0,
      failedEmails: 0,
      queuedEmails: 0,
      cancelledEmails: 0,
    };

    for (const item of groupedEmails) {
      const count = item._count.id;
      stats.totalEmails += count;

      if (item.status === "sent") stats.sentEmails = count;
      else if (item.status === "scheduled") stats.scheduledEmails = count;
      else if (item.status === "failed") stats.failedEmails = count;
      else if (item.status === "queued") stats.queuedEmails = count;
      else if (item.status === "cancelled") stats.cancelledEmails = count;
    }

    return res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error) {
    console.error("Email stats error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch email statistics",
    });
  }
});

// ==========================================
// TEST QUEUE EMAIL
// ==========================================

router.post("/test-queue", async (req, res) => {
  try {
    const { recipientEmail, subject, body } = req.body;
    const idempotencyKey = getIdempotencyKey(req);

    if (!recipientEmail || !subject || !body) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    const existingEmail = await findExistingEmail(idempotencyKey);

    if (existingEmail) {
      return res.status(200).json({
        success: true,
        message: "Duplicate request detected. Existing email returned.",
        emailId: existingEmail.id,
        status: existingEmail.status,
        duplicate: true,
      });
    }

    const campaign = await prisma.campaign.create({
      data: {
        subject,
        body,
        startTime: new Date(),
        emails: {
          create: {
            recipientEmail,
            subject,
            body,
            scheduledAt: new Date(),
            status: "queued",
            idempotencyKey,
          },
        },
      },
      include: { emails: true },
    });

    const email = campaign.emails[0];

    if (!email) throw new Error("Email record was not created");

    try {
      const job = await emailQueue.add(
        "send-email",
        {
          emailId: email.id,
          recipientEmail,
          subject,
          body,
        },
        { jobId: email.id }
      );

      return res.status(201).json({
        success: true,
        message: "Email saved and added to queue",
        emailId: email.id,
        jobId: job.id,
        status: "queued",
        duplicate: false,
      });
    } catch (queueError) {
      await prisma.email.update({
        where: { id: email.id },
        data: {
          status: "failed",
          errorMessage: "Queue insertion failed",
        },
      });

      throw queueError;
    }
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      const key = req.header("Idempotency-Key")?.trim();

      if (key) {
        const existingEmail = await findExistingEmail(key);

        if (existingEmail) {
          return res.status(200).json({
            success: true,
            message: "Duplicate request detected.",
            emailId: existingEmail.id,
            status: existingEmail.status,
            duplicate: true,
          });
        }
      }
    }

    console.error("Email API error:", error);

    return res.status(500).json({
      success: false,
      message: error instanceof Error
        ? error.message
        : "Failed to create email",
    });
  }
});

// ==========================================
// SCHEDULE EMAIL
// ==========================================

router.post("/schedule", async (req, res) => {
  try {
    const { recipientEmail, subject, body, scheduledAt } = req.body;
    const idempotencyKey = getIdempotencyKey(req);

    if (!recipientEmail || !subject || !body || !scheduledAt) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    const existingEmail = await findExistingEmail(idempotencyKey);

    if (existingEmail) {
      return res.status(200).json({
        success: true,
        message: "Duplicate request detected. Existing email returned.",
        emailId: existingEmail.id,
        status: existingEmail.status,
        duplicate: true,
      });
    }

    const scheduleDate = new Date(scheduledAt);

    if (Number.isNaN(scheduleDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid scheduled date",
      });
    }

    const delay = scheduleDate.getTime() - Date.now();

    if (delay < 5000) {
      return res.status(400).json({
        success: false,
        message: "Schedule email at least 5 seconds in the future",
      });
    }

    const campaign = await prisma.campaign.create({
      data: {
        subject,
        body,
        startTime: scheduleDate,
        emails: {
          create: {
            recipientEmail,
            subject,
            body,
            scheduledAt: scheduleDate,
            status: "scheduled",
            idempotencyKey,
          },
        },
      },
      include: { emails: true },
    });

    const email = campaign.emails[0];

    if (!email) throw new Error("Email record was not created");

    try {
      const job = await emailQueue.add(
        "send-email",
        {
          emailId: email.id,
          recipientEmail,
          subject,
          body,
        },
        {
          jobId: email.id,
          delay,
        }
      );

      return res.status(201).json({
        success: true,
        message: "Email scheduled successfully",
        emailId: email.id,
        jobId: job.id,
        scheduledAt: scheduleDate.toISOString(),
        status: "scheduled",
        duplicate: false,
      });
    } catch (queueError) {
      await prisma.email.update({
        where: { id: email.id },
        data: {
          status: "failed",
          errorMessage: "Failed to add email to queue",
        },
      });

      throw queueError;
    }
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      const key = req.header("Idempotency-Key")?.trim();

      if (key) {
        const existingEmail = await findExistingEmail(key);

        if (existingEmail) {
          return res.status(200).json({
            success: true,
            message: "Duplicate request detected.",
            emailId: existingEmail.id,
            status: existingEmail.status,
            duplicate: true,
          });
        }
      }
    }

    console.error("Schedule email error:", error);

    return res.status(500).json({
      success: false,
      message: error instanceof Error
        ? error.message
        : "Failed to schedule email",
    });
  }
});

// ==========================================
// BULK EMAIL CAMPAIGN
// ==========================================

router.post("/campaigns/bulk", async (req, res) => {
  try {
    const { subject, body } = req.body;

    if (
      typeof subject !== "string" ||
      typeof body !== "string" ||
      !subject.trim() ||
      !body.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Subject and body are required",
      });
    }

    const leads = await prisma.lead.findMany({
      orderBy: { createdAt: "asc" },
      take: 1000,
      select: {
        id: true,
        email: true,
      },
    });

    if (leads.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No leads found. Upload a CSV file first.",
      });
    }

    const now = new Date();

    const campaign = await prisma.campaign.create({
      data: {
        subject: subject.trim(),
        body: body.trim(),
        startTime: now,
        status: "processing",
      },
    });

    const emailRecords = await prisma.email.createManyAndReturn({
      data: leads.map((lead) => ({
        campaignId: campaign.id,
        recipientEmail: lead.email,
        subject: subject.trim(),
        body: body.trim(),
        scheduledAt: now,
        status: "queued",
      })),
    });

    let queuedCount = 0;
    let failedCount = 0;

    for (const email of emailRecords) {
      try {
        await emailQueue.add(
          "send-email",
          {
            emailId: email.id,
            recipientEmail: email.recipientEmail,
            subject: email.subject,
            body: email.body,
          },
          { jobId: email.id }
        );

        queuedCount++;
      } catch (queueError) {
        console.error(`Failed to queue email ${email.id}:`, queueError);
        failedCount++;

        await prisma.email.update({
          where: { id: email.id },
          data: {
            status: "failed",
            errorMessage: "Failed to add email to queue",
          },
        });
      }
    }

    const campaignStatus =
      failedCount === emailRecords.length ? "failed" : "processing";

    await prisma.campaign.update({
      where: { id: campaign.id },
      data: { status: campaignStatus },
    });

    return res.status(201).json({
      success: true,
      message: "Bulk email campaign created",
      campaignId: campaign.id,
      totalLeads: leads.length,
      totalEmails: emailRecords.length,
      queuedCount,
      failedCount,
      status: campaignStatus,
    });
  } catch (error) {
    console.error("Bulk campaign error:", error);

    return res.status(500).json({
      success: false,
      message: error instanceof Error
        ? error.message
        : "Failed to create bulk campaign",
    });
  }
});

// ==========================================
// GET CAMPAIGN HISTORY
// ==========================================

router.get("/campaigns", async (_req, res) => {
  try {
    const campaigns = await prisma.campaign.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        emails: {
          select: {
            status: true,
          },
        },
      },
    });

    const data = campaigns.map((campaign) => {
      const totalEmails = campaign.emails.length;

      const sentCount = campaign.emails.filter(
        (email) => email.status === "sent"
      ).length;

      const failedCount = campaign.emails.filter(
        (email) => email.status === "failed"
      ).length;

      const queuedCount = campaign.emails.filter(
        (email) => email.status === "queued"
      ).length;

      const scheduledCount = campaign.emails.filter(
        (email) => email.status === "scheduled"
      ).length;

      const cancelledCount = campaign.emails.filter(
        (email) => email.status === "cancelled"
      ).length;

      let status = "processing";

      if (totalEmails === 0) {
        status = "failed";
      } else if (sentCount === totalEmails) {
        status = "completed";
      } else if (failedCount + cancelledCount === totalEmails) {
        status = "failed";
      } else if (
        queuedCount === 0 &&
        scheduledCount === 0 &&
        failedCount > 0
      ) {
        status = "partially_failed";
      } else if (
        queuedCount === 0 &&
        sentCount === 0 &&
        scheduledCount > 0
      ) {
        status = "scheduled";
      }

      return {
        id: campaign.id,
        subject: campaign.subject,
        createdAt: campaign.createdAt,
        totalEmails,
        sentCount,
        failedCount,
        queuedCount,
        scheduledCount,
        cancelledCount,
        status,
      };
    });

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("Campaign history error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch campaigns",
    });
  }
});



// ==========================================
// GET ALL EMAILS
// ==========================================

router.get("/", async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);

    const limit = Math.min(
      100,
      Math.max(1, Number(req.query.limit) || 10)
    );

    const status =
      typeof req.query.status === "string"
        ? req.query.status
        : undefined;

    const where = status ? { status } : {};

    const [emails, total] = await Promise.all([
      prisma.email.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          recipientEmail: true,
          subject: true,
          scheduledAt: true,
          sentAt: true,
          status: true,
          errorMessage: true,
          createdAt: true,
          campaignId: true,
        },
      }),
      prisma.email.count({ where }),
    ]);

    return res.status(200).json({
      success: true,
      data: emails,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Fetch emails error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch emails",
    });
  }
});

// ==========================================
// CANCEL SCHEDULED EMAIL
// ==========================================

router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const email = await prisma.email.findUnique({
      where: { id },
    });

    if (!email) {
      return res.status(404).json({
        success: false,
        message: "Email not found",
      });
    }

    if (email.status !== "scheduled") {
      return res.status(400).json({
        success: false,
        message: "Only scheduled emails can be cancelled",
      });
    }

    const job = await emailQueue.getJob(id);

    if (job) {
      const state = await job.getState();

      if (state === "active") {
        return res.status(409).json({
          success: false,
          message: "Email is already being processed",
        });
      }

      if (!["delayed", "waiting", "paused"].includes(state)) {
        return res.status(409).json({
          success: false,
          message: `Email cannot be cancelled in ${state} state`,
        });
      }

      await job.remove();
    }

    await prisma.email.update({
      where: { id },
      data: { status: "cancelled" },
    });

    return res.json({
      success: true,
      message: "Scheduled email cancelled successfully",
      emailId: id,
      status: "cancelled",
    });
  } catch (error) {
    console.error("Cancel email error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to cancel email",
    });
  }
});

// ==========================================
// RESCHEDULE EMAIL
// ==========================================

router.patch("/:id/reschedule", async (req, res) => {
  try {
    const { id } = req.params;
    const { scheduledAt } = req.body;

    if (!scheduledAt) {
      return res.status(400).json({
        success: false,
        message: "scheduledAt is required",
      });
    }

    const newDate = new Date(scheduledAt);

    if (Number.isNaN(newDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid scheduled date",
      });
    }

    const delay = newDate.getTime() - Date.now();

    if (delay < 5000) {
      return res.status(400).json({
        success: false,
        message: "Schedule at least 5 seconds in the future",
      });
    }

    const email = await prisma.email.findUnique({
      where: { id },
    });

    if (!email) {
      return res.status(404).json({
        success: false,
        message: "Email not found",
      });
    }

    if (email.status !== "scheduled") {
      return res.status(400).json({
        success: false,
        message: "Only scheduled emails can be rescheduled",
      });
    }

    const job = await emailQueue.getJob(id);

    if (job) {
      const state = await job.getState();

      if (state === "active") {
        return res.status(409).json({
          success: false,
          message: "Email is already being processed",
        });
      }

      if (!["delayed", "waiting", "paused"].includes(state)) {
        return res.status(409).json({
          success: false,
          message: `Email cannot be rescheduled in ${state} state`,
        });
      }

      await job.remove();
    }

    await prisma.email.update({
      where: { id },
      data: { scheduledAt: newDate },
    });

    const updatedJob = await emailQueue.add(
      "send-email",
      {
        emailId: email.id,
        recipientEmail: email.recipientEmail,
        subject: email.subject,
        body: email.body,
      },
      {
        jobId: email.id,
        delay,
      }
    );

    return res.json({
      success: true,
      message: "Email rescheduled successfully",
      emailId: id,
      jobId: updatedJob.id,
      scheduledAt: newDate.toISOString(),
      status: "scheduled",
    });
  } catch (error) {
    console.error("Reschedule email error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to reschedule email",
    });
  }
});

export default router;
