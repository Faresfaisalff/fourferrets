// Sending emails (password reset). Set these in .env to turn it on:
//   SMTP_HOST, SMTP_PORT (587 or 465), SMTP_USER, SMTP_PASS, MAIL_FROM ("Four Ferrets <info@fourferrets.net>")
//   SITE_URL (e.g. https://fourferrets.net) - used in the links inside emails.
const nodemailer = require('nodemailer');

let transporter = null;
const isConfigured = () => !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

function getTransport() {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT) || 587;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST, port, secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    });
  }
  return transporter;
}

async function sendMail({ to, subject, text, html }) {
  if (!isConfigured()) throw Object.assign(new Error('Email is not set up.'), { status: 503 });
  return getTransport().sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, text, html });
}

// The website's address for links in emails (never taken from the request, so links can't be faked).
const siteUrl = () => String(process.env.SITE_URL || 'http://localhost:3000').replace(/\/+$/, '');

module.exports = { isConfigured, sendMail, siteUrl };
