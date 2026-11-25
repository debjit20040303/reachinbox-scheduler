
import express from "express";
import cors from "cors";
import emailRoutes from "./routes/email.routes";
import authRoutes from "./routes/auth.routes";
import leadRoutes from "./routes/lead.routes";
import queueDashboard from "./dashboard/queue.dashboard";
import passport from "./config/passport";

const app = express();

app.use(
  cors({
    origin:
      process.env.FRONTEND_URL || "http://localhost:5173",
    credentials: true,
  })
);

app.use(express.json());

app.use(passport.initialize());

// ==========================================
// HEALTH CHECK
// ==========================================

app.get("/", (_req, res) => {
  res.send("PulseMail API is running");
});

app.get("/health", (_req, res) => {
  res.json({
    success: true,
    message: "PulseMail server is healthy",
  });
});

// ==========================================
// API ROUTES
// ==========================================

app.use("/api/auth", authRoutes);
app.use("/api/emails", emailRoutes);
app.use("/api/leads", leadRoutes);

// ==========================================
// BULL BOARD DASHBOARD
// ==========================================

app.use("/admin/queues", queueDashboard);

export default app;
