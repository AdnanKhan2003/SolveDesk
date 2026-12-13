import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { createAuthMiddleware, APIError } from "better-auth/api";
import { admin } from "better-auth/plugins";
import nodemailer from "nodemailer";
import { db } from "@/db";
import * as schema from "@/db/schema";

export const auth = betterAuth({
  baseURL:
    process.env.BETTER_AUTH_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000"),
  trustedOrigins: [
    "http://localhost:3000",
    "https://solve-desk.vercel.app",
    "https://*.vercel.app",
    ...(process.env.NEXT_PUBLIC_APP_URL ? [process.env.NEXT_PUBLIC_APP_URL] : []),
    ...(process.env.BETTER_AUTH_URL ? [process.env.BETTER_AUTH_URL] : []),
    ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
    ...(process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? [`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`]
      : []),
  ],
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      // Edge case 1: Reset Password - New password cannot be the same as old password
      if (ctx.path === "/reset-password") {
        const body = ctx.body as { token?: string; newPassword?: string } | undefined;
        const query = ctx.query as { token?: string } | undefined;
        const token = body?.token || query?.token;
        const newPassword = body?.newPassword;

        if (token && newPassword) {
          const id = `reset-password:${token}`;
          const verification = await ctx.context.internalAdapter.findVerificationValue(id);
          if (verification && new Date(verification.expiresAt) >= new Date()) {
            const userId = verification.value;
            const credentialAccount = await ctx.context.internalAdapter.findCredentialAccount(userId);
            if (credentialAccount?.password) {
              const isSame = await ctx.context.password.verify({
                hash: credentialAccount.password,
                password: newPassword,
              });
              if (isSame) {
                throw new APIError("BAD_REQUEST", {
                  message: "New password cannot be the same as your old password",
                });
              }
            }
          }
        }
      }

      // Edge case 2: Change Password - New password cannot be the same as current password
      if (ctx.path === "/change-password") {
        const body = ctx.body as { currentPassword?: string; newPassword?: string } | undefined;
        if (body?.currentPassword && body?.newPassword && body.currentPassword === body.newPassword) {
          throw new APIError("BAD_REQUEST", {
            message: "New password cannot be the same as your current password",
          });
        }
      }
    }),
  },
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url, token }) => {
      console.log(`[Better Auth] Password reset requested for ${user.email}`);
      console.log(`[Better Auth] Reset Token: ${token}`);
      console.log(`[Better Auth] Reset URL: ${url}`);

      const smtpUser = process.env.SMTP_USER;
      const smtpPass = process.env.SMTP_PASS;

      if (smtpUser && smtpPass) {
        try {
          const transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST || "smtp.gmail.com",
            port: Number(process.env.SMTP_PORT) || 465,
            secure: Number(process.env.SMTP_PORT || 465) === 465,
            auth: {
              user: smtpUser,
              pass: smtpPass,
            },
          });

          await transporter.sendMail({
            from: `"SolveDesk" <${smtpUser}>`,
            to: user.email,
            subject: "Reset your SolveDesk password",
            html: `
              <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #eaeaea; border-radius: 12px; background: #ffffff;">
                <h2 style="font-size: 20px; font-weight: 700; color: #111; margin-bottom: 12px;">SolveDesk Password Recovery</h2>
                <p style="font-size: 14px; color: #555; line-height: 1.5; margin-bottom: 24px;">
                  Hello <strong>${user.name || "there"}</strong>,<br/>
                  We received a request to reset your password for your SolveDesk account. Click the button below to choose a new password:
                </p>
                <div style="text-align: center; margin-bottom: 24px;">
                  <a href="${url}" style="display: inline-block; padding: 12px 28px; background-color: #111; color: #fff; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 14px;">
                    Reset My Password
                  </a>
                </div>
                <p style="font-size: 12px; color: #888; line-height: 1.4;">
                  If the button does not work, copy and paste this link into your browser:<br/>
                  <a href="${url}" style="color: #0066cc; word-break: break-all;">${url}</a>
                </p>
                <hr style="border: none; border-top: 1px solid #eaeaea; margin: 24px 0;" />
                <p style="font-size: 11px; color: #aaa;">
                  If you did not request a password reset, you can safely ignore this email. This link will expire in 1 hour.
                </p>
              </div>
            `,
          });
          console.log(`[Better Auth] Reset email successfully sent to ${user.email}`);
        } catch (error) {
          console.error(`[Better Auth] Failed to send email via SMTP:`, error);
        }
      }
    },
  },
  user: {
    additionalFields: {
      targetExam: {
        type: "string",
        required: false,
        defaultValue: "GATE CSE 2025",
        input: true,
      },
      targetScore: {
        type: "string",
        required: false,
        defaultValue: "Top 100 Rank / 85+ Marks",
        input: true,
      },
      examDate: {
        type: "date",
        required: false,
        input: true,
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // 1 day
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60, // 5 minutes signed cookie cache (avoids DB roundtrip per request)
    },
  },
  plugins: [
    nextCookies(),
    admin({
      defaultRole: "user",
      adminRole: "admin",
    }),
  ],
});
