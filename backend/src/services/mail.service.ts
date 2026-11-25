
import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.ethereal.email",
  port: Number(process.env.SMTP_PORT || 587),
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export async function sendEmail(
  recipientEmail: string,
  subject: string,
  body: string
) {
  const info = await transporter.sendMail({
    from: process.env.SMTP_FROM || "PulseMail <no-reply@pulsemail.dev>",
    to: recipientEmail,
    subject,
    text: body,
    html: `<div style="font-family:Arial,sans-serif">
      <p>${body.replace(/\n/g, "<br>")}</p>
    </div>`,
  });

  const previewUrl = nodemailer.getTestMessageUrl(info);

  return {
    messageId: info.messageId,
    previewUrl,
  };
}
