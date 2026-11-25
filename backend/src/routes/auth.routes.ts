
import { Router } from "express";
import passport from "../config/passport";
import jwt from "jsonwebtoken";

const router = Router();

const frontendURL =
  process.env.FRONTEND_URL || "http://localhost:5173";

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET is missing");
  }

  return secret;
}

// Start Google Login
router.get(
  "/google",
  (req, res, next) => {
    console.log("[OAuth] Starting Google login");

    passport.authenticate("google", {
      scope: ["profile", "email"],
      session: false,
    })(req, res, next);
  }
);

// Google OAuth Callback
router.get("/google/callback", (req, res, next) => {
  console.log("[OAuth] Google callback reached");

  passport.authenticate(
    "google",
    { session: false },
    (err: any, user: any, info: any) => {
      if (err) {
        console.error("[Google OAuth Error]:", err);
        return res.redirect(
          `${frontendURL}/?error=google_auth_failed`
        );
      }

      if (!user) {
        console.error("[Google OAuth User Missing]:", info);
        return res.redirect(
          `${frontendURL}/?error=google_auth_failed`
        );
      }

      try {
        const token = jwt.sign(
          {
            sub: user.id,
            email: user.email,
          },
          getJwtSecret(),
          { expiresIn: "7d" }
        );

        console.log("[OAuth] Login successful:", user.email);

        return res.redirect(
          `${frontendURL}/auth/success#token=${encodeURIComponent(token)}`
        );
      } catch (error) {
        console.error("[JWT Error]:", error);

        return res.redirect(
          `${frontendURL}/?error=google_auth_failed`
        );
      }
    }
  )(req, res, next);
});

export default router;
