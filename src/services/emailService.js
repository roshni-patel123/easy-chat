/**
 * Email Service
 * Sends transactional emails using nodemailer.
 * Falls back gracefully if SMTP is not configured.
 */
const nodemailer = require('nodemailer');

let transporter = null;

const canUseTestTransport = () => process.env.ALLOW_TEST_EMAIL_TRANSPORT === 'true';

const isProduction = () => process.env.NODE_ENV === 'production';

// Offline/on-screen OTP is testing-only. Production always sends real email.
const isOfflineAuthTesting = () => !isProduction() && process.env.REQUIRE_EMAIL_DELIVERY !== 'true';
const requireEmailDelivery = () => !isOfflineAuthTesting();

exports.isOfflineAuthTesting = isOfflineAuthTesting;
exports.requireEmailDelivery = requireEmailDelivery;

if (isOfflineAuthTesting()) {
  console.warn('[Auth] Offline testing mode is ON. Signup OTP and password reset will not send email. Set REQUIRE_EMAIL_DELIVERY=true before going live.');
}

const isPlaceholderValue = (value, placeholders) => {
  const normalized = String(value || '').trim().toLowerCase();
  return !normalized || placeholders.includes(normalized);
};

const getTransporter = async () => {
  if (transporter) return transporter;

  let { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, EMAIL_FROM } = process.env;
  SMTP_USER = String(SMTP_USER || '').trim();
  SMTP_PASS = String(SMTP_PASS || '').replace(/\s+/g, '');

  const isPlaceholderOrMissing =
    isPlaceholderValue(SMTP_HOST, ['smtp.example.com']) ||
    isPlaceholderValue(SMTP_USER, ['your_mailtrap_username', 'yourgmail@gmail.com']) ||
    isPlaceholderValue(SMTP_PASS, ['your_mailtrap_password', 'your_google_app_password', 'your_resend_api_key']) ||
    isPlaceholderValue(EMAIL_FROM, ['"chatapp" <yourgmail@gmail.com>', '"chatapp" <verify@your-verified-domain.com>']);

  if (isPlaceholderOrMissing && canUseTestTransport()) {
    console.log('[EmailService] SMTP not configured or using placeholders. Generating auto-test Ethereal account...');
    try {
      const testAccount = await nodemailer.createTestAccount();
      SMTP_HOST = testAccount.smtp.host;
      SMTP_PORT = testAccount.smtp.port;
      SMTP_USER = testAccount.user;
      SMTP_PASS = testAccount.pass;
      console.log('┌──────────────────────────────────────────────────────────────────────┐');
      console.log(`│ 📧 [EmailService] AUTO-GENERATED ETHEREAL SMTP TEST ACCOUNT          │`);
      console.log(`│ Host: ${SMTP_HOST.padEnd(62)} │`);
      console.log(`│ User: ${SMTP_USER.padEnd(62)} │`);
      console.log(`│ Pass: ${SMTP_PASS.padEnd(62)} │`);
      console.log(`│ Inbox: ${testAccount.web.padEnd(61)} │`);
      console.log('└──────────────────────────────────────────────────────────────────────┘');
    } catch (err) {
      console.error('[EmailService] Failed to generate Ethereal test account:', err.message);
      return null;
    }
  }

  if (isPlaceholderOrMissing) {
    return null;
  }

  const smtpPort = Number(SMTP_PORT) || 587;
  const isGmail = /gmail\.com$/i.test(SMTP_HOST) || /gmail\.com$/i.test(SMTP_USER);

  transporter = nodemailer.createTransport(
    isGmail
      ? {
          service: 'gmail',
          auth: { user: SMTP_USER, pass: SMTP_PASS }
        }
      : {
          host: SMTP_HOST,
          port: smtpPort,
          secure: smtpPort === 465,
          requireTLS: smtpPort !== 465,
          auth: { user: SMTP_USER, pass: SMTP_PASS },
          pool: true,
          maxConnections: 5,
          maxMessages: 100
        }
  );

  return transporter;
};

const SMTP_AUTH_HELP =
  'Gmail rejected the SMTP login. SMTP_PASS must be a 16-character Google App Password, not your normal Gmail password. Turn on 2-Step Verification, create an App Password at https://myaccount.google.com/apppasswords, paste it into .env as SMTP_PASS, then restart the server.';

const isSmtpAuthError = (message = '') => (
  /535/.test(message)
  || /badcredentials/i.test(message)
  || /username and password not accepted/i.test(message)
  || /invalid login/i.test(message)
);

const toDeliveryError = (err) => {
  const message = err?.message || 'Unknown email error';
  if (isSmtpAuthError(message)) {
    transporter = null;
    return new Error(SMTP_AUTH_HELP);
  }
  return err instanceof Error ? err : new Error(message);
};

const FROM = () => process.env.EMAIL_FROM || '"ChatApp" <noreply@chatapp.com>';
const APP_NAME = process.env.APP_NAME || 'ChatApp';

/** Base HTML wrapper */
const baseTemplate = (content) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${APP_NAME}</title>
</head>
<body style="margin:0;padding:0;background:#0f0f23;font-family:'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0f0f23;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="520" cellpadding="0" cellspacing="0"
          style="background:#1a1a2e;border-radius:16px;overflow:hidden;box-shadow:0 25px 50px rgba(0,0,0,0.5);">
          <tr>
            <td style="background:linear-gradient(135deg,#7c3aed,#4f46e5);padding:32px;text-align:center;">
              <h1 style="color:#fff;margin:0;font-size:26px;letter-spacing:-0.5px;">${APP_NAME}</h1>
              <p style="color:rgba(255,255,255,0.7);margin:6px 0 0;font-size:14px;">Real-time Messaging</p>
            </td>
          </tr>
          <tr>
            <td style="padding:36px 40px;">
              ${content}
            </td>
          </tr>
          <tr>
            <td style="padding:20px 40px;border-top:1px solid rgba(255,255,255,0.06);text-align:center;">
              <p style="color:#64748b;font-size:12px;margin:0;">
                &copy; ${new Date().getFullYear()} ${APP_NAME}. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

/**
 * Send an email via nodemailer.
 * @param {object} opts - { to, subject, html }
 */
const logLocalFallback = (opts) => {
  console.log('\n┌──────────────────────────────────────────────────────────────────────┐');
  console.log(`│ 📧 [EmailService] EMAIL DELIVERY OFF — showing code/link locally     │`);
  console.log(`│ Recipient: ${String(opts.to || '').padEnd(57)} │`);
  console.log(`│ Subject:   ${String(opts.subject || '').padEnd(57)} │`);
  const otpMatch = String(opts.subject || '').match(/\b\d{6}\b/) || String(opts.html || '').match(/\b\d{6}\b/);
  if (otpMatch) {
    console.log(`│                                                                      │`);
    console.log(`│   VERIFICATION OTP CODE: ${otpMatch[0]}                                      │`);
    console.log(`│                                                                      │`);
  }
  const linkMatch = String(opts.html || '').match(/href="([^"]+)"/);
  if (linkMatch && linkMatch[1]) {
    console.log(`│   LINK: ${linkMatch[1].slice(0, 61).padEnd(61)} │`);
  }
  console.log('└──────────────────────────────────────────────────────────────────────┘\n');
};

const send = async (opts) => {
  const isDev = process.env.NODE_ENV !== 'production';
  const requireDelivery = opts.requireDelivery === true && requireEmailDelivery();
  const mailOptions = { ...opts };
  delete mailOptions.requireDelivery;

  if (!requireEmailDelivery()) {
    logLocalFallback(opts);
    return { delivered: false };
  }

  let t = await getTransporter();

  if (!t) {
    if (requireDelivery) {
      throw new Error('Real SMTP delivery is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and EMAIL_FROM with real sender credentials.');
    }

    if (isDev) {
      console.log('\n┌──────────────────────────────────────────────────────────────────────┐');
      console.log(`│ 📧 [EmailService] SMTP NOT CONFIGURED (DEVELOPMENT MODE FALLBACK)    │`);
      console.log(`│ Recipient: ${opts.to.padEnd(57)} │`);
      console.log(`│ Subject:   ${opts.subject.padEnd(57)} │`);
      
      const otpMatch = opts.subject.match(/\b\d{6}\b/);
      if (otpMatch) {
        console.log(`│                                                                      │`);
        console.log(`│   🔥 VERIFICATION OTP CODE: ${otpMatch[0]}                                   │`);
        console.log(`│                                                                      │`);
      }
      
      const linkMatch = opts.html.match(/href="([^"]+)"/);
      if (linkMatch && linkMatch[1]) {
        console.log(`│   🔗 LINK: ${linkMatch[1].padEnd(58)} │`);
      }
      console.log('└──────────────────────────────────────────────────────────────────────┘\n');
    } else {
      console.log(`[EmailService] Skipped email to ${opts.to}: ${opts.subject}`);
    }
    return;
  }

  try {
    const info = await t.sendMail({ from: FROM(), ...mailOptions });
    if (isDev) {
      console.log('\n┌──────────────────────────────────────────────────────────────────────┐');
      console.log(`│ 📧 [EmailService] EMAIL SENT SUCCESSFULLY                            │`);
      console.log(`│ Recipient: ${opts.to.padEnd(57)} │`);
      console.log(`│ Subject:   ${opts.subject.padEnd(57)} │`);
      
      const testUrl = nodemailer.getTestMessageUrl(info);
      if (testUrl) {
        console.log(`│                                                                      │`);
        console.log(`│   🔗 ETHEREAL VIRTUAL INBOX LINK (CLICK TO VIEW FULL HTML EMAIL):    │`);
        console.log(`│   ${testUrl.padEnd(66)} │`);
      }
      console.log('└──────────────────────────────────────────────────────────────────────┘\n');
    } else {
      console.log(`[EmailService] Sent "${opts.subject}" to ${opts.to}`);
    }
  } catch (err) {
    console.error(`[EmailService] Failed to send to ${opts.to} with configured SMTP:`, err.message);

    // If SMTP credentials failed and we are in dev mode, let's dynamically fall back to a working Ethereal account
    if (isDev && canUseTestTransport() && !requireDelivery && (err.message.includes('535') || err.message.includes('auth') || err.message.includes('login') || err.message.includes('Credentials') || err.message.includes('credential'))) {
      console.log('[EmailService] Invalid SMTP credentials detected. Dynamically falling back to a free Ethereal test account...');
      try {
        const testAccount = await nodemailer.createTestAccount();
        const fallbackTransporter = nodemailer.createTransport({
          host: testAccount.smtp.host,
          port: testAccount.smtp.port,
          secure: testAccount.smtp.secure,
          auth: { user: testAccount.user, pass: testAccount.pass }
        });
        
        // Cache this fallback transporter for subsequent calls
        transporter = fallbackTransporter;

        console.log('┌──────────────────────────────────────────────────────────────────────┐');
        console.log(`│ 📧 [EmailService] AUTO-GENERATED ETHEREAL SMTP TEST ACCOUNT          │`);
        console.log(`│ Host: ${testAccount.smtp.host.padEnd(62)} │`);
        console.log(`│ User: ${testAccount.user.padEnd(62)} │`);
        console.log(`│ Pass: ${testAccount.pass.padEnd(62)} │`);
        console.log(`│ Inbox: ${testAccount.web.padEnd(61)} │`);
        console.log('└──────────────────────────────────────────────────────────────────────┘');

        const info = await fallbackTransporter.sendMail({ from: `"ChatApp Test" <${testAccount.user}>`, ...mailOptions });
        const testUrl = nodemailer.getTestMessageUrl(info);

        console.log('\n┌──────────────────────────────────────────────────────────────────────┐');
        console.log(`│ 📧 [EmailService] EMAIL SENT SUCCESSFULLY VIA FALLBACK ETHEREAL      │`);
        console.log(`│ Recipient: ${opts.to.padEnd(57)} │`);
        console.log(`│ Subject:   ${opts.subject.padEnd(57)} │`);
        if (testUrl) {
          console.log(`│                                                                      │`);
          console.log(`│   🔗 ETHEREAL VIRTUAL INBOX LINK (CLICK TO VIEW FULL HTML EMAIL):    │`);
          console.log(`│   ${testUrl.padEnd(66)} │`);
          console.log(`│                                                                      │`);
        }
        console.log('└──────────────────────────────────────────────────────────────────────┘\n');
      } catch (fallbackErr) {
        console.error('[EmailService] Ethereal fallback failed:', fallbackErr.message);
        throw fallbackErr;
      }
    } else {
      throw toDeliveryError(err);
    }
  }
};

/**
 * Send OTP verification email.
 * @param {string} email
 * @param {string} username
 * @param {string} otp - 6-digit code
 */
exports.sendOtp = async (email, username, otp) => {
  const html = baseTemplate(`
    <h2 style="color:#e2e8f0;margin:0 0 8px;font-size:22px;">Verify your email</h2>
    <p style="color:#94a3b8;font-size:15px;line-height:1.6;margin:0 0 24px;">
      Hi <strong style="color:#e2e8f0;">${username}</strong>,
      use the code below to verify your email address. It expires in <strong style="color:#f43f5e;">5 minutes</strong>.
    </p>
    <div style="background:rgba(124,58,237,0.15);border:2px dashed rgba(124,58,237,0.5);
                border-radius:12px;padding:24px;text-align:center;margin:0 0 24px;">
      <span style="font-size:40px;font-weight:700;letter-spacing:12px;color:#7c3aed;
                   font-family:'Courier New',monospace;">${otp}</span>
    </div>
    <div style="background:rgba(244,63,94,0.1);border:1px solid rgba(244,63,94,0.3);
                border-radius:8px;padding:12px 16px;margin:0 0 24px;text-align:center;">
      <strong style="color:#f43f5e;font-size:14px;">⚠️ Security Warning: Do not share this code.</strong>
    </div>
    <p style="color:#64748b;font-size:13px;margin:0;">
      If you did not request this code, you can safely ignore this email.
    </p>
  `);

  return send({ to: email, subject: 'Your verification code', html, requireDelivery: requireEmailDelivery() });
};

/**
 * Send password reset email.
 * @param {string} email
 * @param {string} username
 * @param {string} token - raw reset token
 */
exports.sendPasswordReset = async (email, username, token, baseUrl) => {
  const APP_URL = String(baseUrl || process.env.APP_URL || 'http://localhost:7080').replace(/\/$/, '');
  const resetUrl = `${APP_URL}/reset-password?token=${encodeURIComponent(token)}`;

  const html = baseTemplate(`
    <h2 style="color:#e2e8f0;margin:0 0 8px;font-size:22px;">Reset your password</h2>
    <p style="color:#94a3b8;font-size:15px;line-height:1.6;margin:0 0 28px;">
      Hi <strong style="color:#e2e8f0;">${username}</strong>,
      we received a request to reset your password. Click the button below.
      This link expires in <strong>30 minutes</strong>.
    </p>
    <div style="text-align:center;margin:0 0 28px;">
      <a href="${resetUrl}"
         style="background:linear-gradient(135deg,#7c3aed,#4f46e5);color:#fff;
                text-decoration:none;padding:14px 32px;border-radius:10px;
                font-size:15px;font-weight:600;display:inline-block;">
        Reset Password
      </a>
    </div>
    <p style="color:#64748b;font-size:13px;margin:0 0 8px;">
      Or copy this link into your browser:
    </p>
    <p style="color:#7c3aed;font-size:12px;word-break:break-all;margin:0;">${resetUrl}</p>
    <p style="color:#64748b;font-size:13px;margin:16px 0 0;">
      If you did not request this, ignore this email — your account is safe.
    </p>
  `);

  return send({ to: email, subject: `Reset your ${APP_NAME} password`, html, requireDelivery: requireEmailDelivery() });
};

/**
 * Send welcome email after email verification.
 * @param {string} email
 * @param {string} username
 */
exports.sendWelcome = async (email, username) => {
  const html = baseTemplate(`
    <h2 style="color:#e2e8f0;margin:0 0 8px;font-size:22px;">Welcome to ${APP_NAME}! 🎉</h2>
    <p style="color:#94a3b8;font-size:15px;line-height:1.6;margin:0 0 20px;">
      Hi <strong style="color:#e2e8f0;">${username}</strong>,
      your email has been verified and your account is ready.
      Start chatting with friends right now!
    </p>
    <div style="text-align:center;margin:0 0 28px;">
      <a href="${process.env.APP_URL || 'http://localhost:7080'}"
         style="background:linear-gradient(135deg,#7c3aed,#4f46e5);color:#fff;
                text-decoration:none;padding:14px 32px;border-radius:10px;
                font-size:15px;font-weight:600;display:inline-block;">
        Open ${APP_NAME}
      </a>
    </div>
    <ul style="color:#94a3b8;font-size:14px;line-height:2;padding-left:20px;">
      <li>Send messages in real-time</li>
      <li>Create group chats</li>
      <li>Share images, files &amp; more</li>
    </ul>
  `);

  await send({ to: email, subject: `Welcome to ${APP_NAME}!`, html });
};
