import nodemailer from 'nodemailer'
import { config } from '../config'

// Transporter is created lazily and only when SMTP is configured
let _transporter: nodemailer.Transporter | null = null

function getTransporter(): nodemailer.Transporter | null {
  if (_transporter) return _transporter

  const host = process.env.SMTP_HOST
  const port = parseInt(process.env.SMTP_PORT ?? '587')
  const user = process.env.SMTP_USER
  const pass = process.env.SMTP_PASS

  if (!host || !user || !pass) return null

  _transporter = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } })
  return _transporter
}

export interface EmailOptions {
  to: string
  subject: string
  html: string
}

export async function sendEmail(opts: EmailOptions): Promise<boolean> {
  const transporter = getTransporter()
  if (!transporter) {
    // SMTP not configured — silently skip (log in dev)
    if (process.env.NODE_ENV === 'development') {
      console.log(`[email] SMTP not configured — skipped: ${opts.subject} → ${opts.to}`)
    }
    return false
  }
  try {
    await transporter.sendMail({ from: config.email.from, to: opts.to, subject: opts.subject, html: opts.html })
    return true
  } catch (err) {
    console.error('[email] send failed:', err)
    return false
  }
}

// ─── Email templates ───────────────────────────────────────────

function baseTemplate(title: string, body: string) {
  return `<!DOCTYPE html>
<html lang="bn">
<head><meta charset="UTF-8"><title>${title}</title>
<style>
  body { font-family: 'Hind Siliguri', Arial, sans-serif; background: #f5f5f5; margin: 0; padding: 20px; }
  .card { background: #fff; max-width: 520px; margin: 0 auto; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,.08); }
  .header { background: #0f2d5e; color: #fff; padding: 24px 32px; }
  .header h1 { margin: 0; font-size: 20px; }
  .header p { margin: 4px 0 0; font-size: 13px; opacity: .7; }
  .body { padding: 28px 32px; color: #333; font-size: 14px; line-height: 1.7; }
  .footer { background: #f9f9f9; padding: 16px 32px; text-align: center; font-size: 11px; color: #aaa; border-top: 1px solid #eee; }
  .btn { display: inline-block; margin-top: 16px; padding: 10px 24px; background: #0f2d5e; color: #fff; border-radius: 8px; text-decoration: none; font-size: 14px; }
  table.info { width: 100%; border-collapse: collapse; margin-top: 12px; }
  table.info td { padding: 8px 0; border-bottom: 1px solid #f0f0f0; font-size: 13px; }
  table.info td:first-child { color: #888; width: 40%; }
</style>
</head>
<body>
<div class="card">
  <div class="header"><h1>ইয়াকিন গ্রুপ</h1><p>${config.app.name}</p></div>
  <div class="body">${body}</div>
  <div class="footer">এই ইমেইলটি স্বয়ংক্রিয়ভাবে পাঠানো হয়েছে। উত্তর দেওয়ার প্রয়োজন নেই।</div>
</div>
</body></html>`
}

export function memberWelcomeEmail(name: string, memberNo: string, loginUrl: string) {
  return {
    subject: `স্বাগতম ${name} — ইয়াকিন গ্রুপ সদস্যপদ`,
    html: baseTemplate('স্বাগতম', `
      <p>প্রিয় <strong>${name}</strong>,</p>
      <p>ইয়াকিন গ্রুপে আপনাকে স্বাগতম! আপনার সদস্যপদ আবেদন সফলভাবে জমা হয়েছে।</p>
      <table class="info">
        <tr><td>সদস্য নং</td><td><strong>${memberNo}</strong></td></tr>
        <tr><td>স্ট্যাটাস</td><td>অনুমোদনের অপেক্ষায়</td></tr>
      </table>
      <a href="${loginUrl}" class="btn">পোর্টালে প্রবেশ করুন</a>
    `),
  }
}

export function approvalEmail(name: string, type: string, status: 'APPROVED' | 'REJECTED', note?: string) {
  const isApproved = status === 'APPROVED'
  return {
    subject: `আবেদন ${isApproved ? 'অনুমোদিত' : 'প্রত্যাখ্যাত'} — ইয়াকিন গ্রুপ`,
    html: baseTemplate(isApproved ? 'অনুমোদিত' : 'প্রত্যাখ্যাত', `
      <p>প্রিয় <strong>${name}</strong>,</p>
      <p>আপনার <strong>${type}</strong> আবেদনটি ${isApproved ? '<span style="color:#16a34a">অনুমোদিত</span>' : '<span style="color:#dc2626">প্রত্যাখ্যাত</span>'} হয়েছে।</p>
      ${note ? `<p style="background:#f9f9f9;padding:12px;border-radius:8px;font-size:13px;"><strong>মন্তব্য:</strong> ${note}</p>` : ''}
    `),
  }
}

export function payrollEmail(name: string, month: number, year: number, netSalary: number, referenceNo?: string) {
  const monthBn = ['', 'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর']
  return {
    subject: `${monthBn[month]} ${year} মাসের বেতন পরিশোধ — ইয়াকিন গ্রুপ`,
    html: baseTemplate('বেতন পরিশোধ', `
      <p>প্রিয় <strong>${name}</strong>,</p>
      <p>আপনার ${monthBn[month]} ${year} মাসের বেতন পরিশোধ হয়েছে।</p>
      <table class="info">
        <tr><td>মাস</td><td>${monthBn[month]} ${year}</td></tr>
        <tr><td>নিট বেতন</td><td><strong>৳${(netSalary / 100).toLocaleString('bn-BD')}</strong></td></tr>
        ${referenceNo ? `<tr><td>রেফারেন্স</td><td>${referenceNo}</td></tr>` : ''}
      </table>
    `),
  }
}
