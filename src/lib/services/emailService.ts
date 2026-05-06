import { Resend } from "resend";
import { prisma } from "@/lib/prisma";

const resend = new Resend(process.env.RESEND_API_KEY);
const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev";
const APP_NAME = process.env.APP_NAME || "SalesAI";

// ═══════════════════════════════════
// BASIC EMAIL BHEJO
// ═══════════════════════════════════
export async function sendEmail(data: {
  to: string;
  subject: string;
  body: string;
  leadId?: string;
}): Promise<{ success: boolean; messageId?: string; error?: string }> {
  try {
    const result = await resend.emails.send({
      from: `${APP_NAME} <${FROM_EMAIL}>`,
      to: data.to,
      subject: data.subject,
      html: formatEmailHtml(data.body, data.subject),
    });

    // Log karo database mein
    if (data.leadId) {
      await prisma.emailLog.create({
        data: {
          to: data.to,
          subject: data.subject,
          body: data.body,
          status: "SENT",
          leadId: data.leadId,
        },
      });
    }

    return { success: true, messageId: result.data?.id };
  } catch (error: any) {
    console.error("Email send error:", error);
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════
// WELCOME EMAIL
// ═══════════════════════════════════
export async function sendWelcomeEmail(data: {
  to: string;
  name: string;
}): Promise<{ success: boolean }> {
  try {
    await resend.emails.send({
      from: `${APP_NAME} <${FROM_EMAIL}>`,
      to: data.to,
      subject: `Welcome to ${APP_NAME}! 🎉`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px; text-align: center; border-radius: 10px 10px 0 0;">
            <h1 style="color: white; margin: 0; font-size: 28px;">Welcome to ${APP_NAME}! 🚀</h1>
          </div>
          <div style="background: #ffffff; padding: 40px; border-radius: 0 0 10px 10px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
            <h2 style="color: #333;">Hi ${data.name}! 👋</h2>
            <p style="color: #666; font-size: 16px; line-height: 1.6;">
              Your account has been created successfully. 
              You can now manage your leads, track activities, 
              and use AI-powered features to close more deals!
            </p>
            <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <h3 style="color: #333; margin-top: 0;">🎯 Get Started:</h3>
              <ul style="color: #666; line-height: 2;">
                <li>Add your first lead</li>
                <li>Use AI to score leads</li>
                <li>Send AI-powered emails</li>
                <li>Track all activities</li>
              </ul>
            </div>
            <p style="color: #999; font-size: 14px; margin-top: 30px;">
              Happy Selling! 💪<br/>
              <strong>The ${APP_NAME} Team</strong>
            </p>
          </div>
        </div>
      `,
    });
    return { success: true };
  } catch (error) {
    console.error("Welcome email error:", error);
    return { success: false };
  }
}

// ═══════════════════════════════════
// FOLLOW UP REMINDER EMAIL
// ═══════════════════════════════════
export async function sendFollowUpReminder(data: {
  to: string;
  userName: string;
  leadName: string;
  leadCompany?: string;
  daysOverdue: number;
}): Promise<{ success: boolean }> {
  try {
    await resend.emails.send({
      from: `${APP_NAME} <${FROM_EMAIL}>`,
      to: data.to,
      subject: `⏰ Follow-up Reminder: ${data.leadName}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: #ff6b35; padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
            <h1 style="color: white; margin: 0; font-size: 24px;">⏰ Follow-up Reminder</h1>
          </div>
          <div style="background: #ffffff; padding: 40px; border-radius: 0 0 10px 10px;">
            <h2 style="color: #333;">Hi ${data.userName}!</h2>
            <p style="color: #666; font-size: 16px;">
              You have a pending follow-up with:
            </p>
            <div style="background: #fff3e0; border-left: 4px solid #ff6b35; padding: 15px; margin: 20px 0;">
              <h3 style="margin: 0; color: #333;">👤 ${data.leadName}</h3>
              ${data.leadCompany ? `<p style="margin: 5px 0; color: #666;">🏢 ${data.leadCompany}</p>` : ""}
              <p style="margin: 5px 0; color: #e53935;">⚠️ ${data.daysOverdue} days overdue</p>
            </div>
            <p style="color: #666;">
              Don't let this lead go cold! Log in to SalesAI and take action now.
            </p>
            <p style="color: #999; font-size: 14px; margin-top: 30px;">
              Keep Selling! 💪<br/>
              <strong>The ${APP_NAME} Team</strong>
            </p>
          </div>
        </div>
      `,
    });
    return { success: true };
  } catch (error) {
    console.error("Follow-up reminder error:", error);
    return { success: false };
  }
}

// ═══════════════════════════════════
// HTML FORMAT HELPER
// ═══════════════════════════════════
function formatEmailHtml(body: string, subject: string): string {
  const formattedBody = body.replace(/\n/g, "<br/>");
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 25px; text-align: center; border-radius: 10px 10px 0 0;">
        <h2 style="color: white; margin: 0;">${subject}</h2>
      </div>
      <div style="background: #ffffff; padding: 40px; border-radius: 0 0 10px 10px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
        <p style="color: #444; font-size: 15px; line-height: 1.8;">${formattedBody}</p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;"/>
        <p style="color: #999; font-size: 12px; text-align: center;">
          Sent via ${APP_NAME} — AI Powered Sales CRM
        </p>
      </div>
    </div>
  `;
}