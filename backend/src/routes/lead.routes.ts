
import { Router, Request, Response, NextFunction } from "express";
import multer from "multer";
import { parse } from "csv-parse/sync";
import prisma from "../config/database";

const router = Router();

// ==========================================
// MULTER CONFIGURATION
// ==========================================

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
  },
});

// Handle CSV upload errors
const uploadCsv = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  upload.single("file")(req, res, (error) => {
    if (error) {
      if (error instanceof multer.MulterError) {
        return res.status(
          error.code === "LIMIT_FILE_SIZE" ? 413 : 400
        ).json({
          success: false,
          message: error.message,
        });
      }

      return res.status(400).json({
        success: false,
        message: "CSV upload failed",
      });
    }

    next();
  });
};

// ==========================================
// EMAIL VALIDATION
// ==========================================

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ==========================================
// POST /api/leads/upload
// ==========================================

router.post(
  "/upload",
  uploadCsv,
  async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: "Please upload a CSV file",
        });
      }

      if (
        !req.file.originalname
          .toLowerCase()
          .endsWith(".csv")
      ) {
        return res.status(400).json({
          success: false,
          message: "Only CSV files are allowed",
        });
      }

      const csvContent = req.file.buffer.toString("utf-8");

      const records = parse(csvContent, {
        columns: (headers: string[]) =>
          headers.map((header) =>
            header.trim().toLowerCase()
          ),
        skip_empty_lines: true,
        trim: true,
        bom: true,
        relax_column_count: false,
      });

      if (!records.length) {
        return res.status(400).json({
          success: false,
          message: "CSV file is empty",
        });
      }

      if (records.length > 1000) {
        return res.status(400).json({
          success: false,
          message: "Maximum 1000 rows are allowed",
        });
      }

      if (!Object.prototype.hasOwnProperty.call(records[0], "email")) {
        return res.status(400).json({
          success: false,
          message: "CSV must contain an email column",
        });
      }

      const validLeads: {
        name: string | null;
        email: string;
      }[] = [];

      const invalidRows: {
        row: number;
        email: string;
        reason: string;
      }[] = [];

      const seenEmails = new Set<string>();

      // ==========================================
      // VALIDATE CSV ROWS
      // ==========================================

      for (let i = 0; i < records.length; i++) {
        const row = records[i] as Record<string, unknown>;

        const email = String(row.email || "")
          .trim()
          .toLowerCase();

        const name = String(row.name || "").trim();

        if (!emailRegex.test(email)) {
          invalidRows.push({
            row: i + 2,
            email,
            reason: "Invalid email address",
          });

          continue;
        }

        if (seenEmails.has(email)) {
          invalidRows.push({
            row: i + 2,
            email,
            reason: "Duplicate email in CSV",
          });

          continue;
        }

        seenEmails.add(email);

        validLeads.push({
          name: name || null,
          email,
        });
      }

      if (validLeads.length === 0) {
        return res.status(400).json({
          success: false,
          message: "No valid leads found",
          totalRows: records.length,
          invalidRows,
        });
      }

      // ==========================================
      // SAVE LEADS TO DATABASE
      // ==========================================

      const result = await prisma.lead.createMany({
        data: validLeads,
        skipDuplicates: true,
      });

      const duplicateRows =
        validLeads.length - result.count;

      return res.status(201).json({
        success: true,
        message: "CSV leads uploaded successfully",
        totalRows: records.length,
        validRows: validLeads.length,
        insertedRows: result.count,
        duplicateRows,
        invalidRows: invalidRows.length,
        errors: invalidRows,
      });
    } catch (error) {
      console.error("CSV upload error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to process CSV file",
      });
    }
  }
);

// ==========================================
// GET /api/leads
// ==========================================

router.get("/", async (_req: Request, res: Response) => {
  try {
    const leads = await prisma.lead.findMany({
      orderBy: {
        createdAt: "desc",
      },
      take: 500,
    });

    return res.status(200).json({
      success: true,
      count: leads.length,
      data: leads,
    });
  } catch (error) {
    console.error("Fetch leads error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch leads",
    });
  }
});

export default router;
