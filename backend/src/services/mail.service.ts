
import { Resend } from "resend";

// Escape HTML to prevent HTML injection
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Send email using Resend API
export async function sendEmail(
  recipientEmail: string,
  subject: string,
  body: string
) {
  try {
    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.EMAIL_FROM || "onboarding@resend.dev";

    if (!apiKey) {
      throw new Error("RESEND_API_KEY is missing");
    }

    const resend = new Resend(apiKey);

    console.log("Sending email through Resend...");
    console.log("Recipient:", recipientEmail);

    const safeBody = escapeHtml(body);

    const { data, error } = await resend.emails.send({
      from,
      to: [recipientEmail],
      subject,
      text: body,
      html: `
        <div style="font-family:Arial,sans-serif; line-height:1.6;">
          <p>${safeBody.replace(/\n/g, "<br>")}</p>
        </div>
      `,
    });

    if (error) {
      console.error("Resend API Error:", error);
      throw new Error(error.message);
    }

    if (!data?.id) {
      throw new Error("Resend did not return an email ID");
    }

    console.log("EMAIL SENT SUCCESSFULLY");
    console.log("Resend Email ID:", data.id);

    return {
      messageId: data.id,
      previewUrl: null,
    };
  } catch (error) {
    console.error("RESEND SEND ERROR:", error);
    throw error;
  }
}
