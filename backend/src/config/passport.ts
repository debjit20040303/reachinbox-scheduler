
import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import prisma from "./database";

const clientID = process.env.GOOGLE_CLIENT_ID;
const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
const callbackURL = process.env.GOOGLE_CALLBACK_URL;

if (!clientID || !clientSecret || !callbackURL) {
  throw new Error("Google OAuth environment variables are missing");
}

passport.use(
  new GoogleStrategy(
    {
      clientID,
      clientSecret,
      callbackURL,
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        const email = profile.emails?.[0]?.value;

        if (!email) {
          return done(new Error("Google account email not found"));
        }

        const user = await prisma.user.upsert({
          where: {
            googleId: profile.id,
          },
          update: {
            name: profile.displayName,
            email,
            picture: profile.photos?.[0]?.value ?? null,
          },
          create: {
            googleId: profile.id,
            name: profile.displayName,
            email,
            picture: profile.photos?.[0]?.value ?? null,
          },
        });

        return done(null, user);
      } catch (error) {
        return done(
          error instanceof Error ? error : new Error("Google authentication failed")
        );
      }
    }
  )
);

export default passport;
