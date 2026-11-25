
import nodemailer from "nodemailer";

const SMTP_HOST = process.env.SMTP_HOST || "smtp.ethereal.email";
const SMTP_PORT = Number(process.env.SMTP_PORT || 587);

const transporter = nodemailer.createTransport({
  host: SMTP_HOST,
  port: SMTP_PORT,
  secure: SMTP_PORT === 465,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
  connectionTimeout: 15000,
  greetingTimeout: 15000,
  socketTimeout: 30000,
});

// Verify SMTP connection and authentication
export async function verifySMTP(): Promise<boolean> {
  try {
    if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
      throw new Error("SMTP credentials are missing in .env");
    }

    await transporter.verify();

    console.log("SMTP connection verified successfully");

    return true;
  } catch (error) {
    console.error("SMTP verification failed:", error);
    throw error;
  }
}

// Send email
export async function sendEmail(
  recipientEmail: string,
  subject: string,
  body: string
) {
  try {
    if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
      throw new Error("SMTP credentials are missing");
    }

    console.log("Sending email to:", recipientEmail);

    const safeBody = body
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

    const info = await transporter.sendMail({
      from:
        process.env.SMTP_FROM ||
        "PulseMail <no-reply@pulsemail.dev>",
      to: recipientEmail,
      subject,
      text: body,
      html: `
        <div style="font-family:Arial,sans-serif">
          <p>${safeBody.replace(/\n/g, "<br>")}</p>
        </div>
      `,
    });

    const previewUrl = nodemailer.getTestMessageUrl(info);

    console.log("Email accepted by SMTP");
    console.log("Message ID:", info.messageId);
    console.log("Preview URL:", previewUrl);

    return {
      messageId: info.messageId,
      previewUrl,
    };
  } catch (error) {
    console.error("SMTP SEND ERROR:", error);
    throw error;
  }
}
