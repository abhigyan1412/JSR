export const DEFAULT_INQUIRY_RECIPIENTS = [
  'vutreja@jsrnetsol.com',
  'toshi@jsrnetsol.com',
  'agupta@jsrnetsol.com',
];

function parseRecipients(raw) {
  if (!raw) return DEFAULT_INQUIRY_RECIPIENTS;
  const list = String(raw).split(',').map(s => s.trim()).filter(Boolean);
  return list.length ? list : DEFAULT_INQUIRY_RECIPIENTS;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function createMailer(env, transportOverride) {
  if (!transportOverride && (!env.SMTP_HOST || !env.SMTP_USER)) {
    console.warn('SMTP not configured: inquiries will be saved but not emailed.');
    return { notify: async () => { throw new Error('SMTP not configured'); } };
  }

  let transport = transportOverride || null;
  async function getTransport() {
    if (!transport) {
      const { default: nodemailer } = await import('nodemailer');
      transport = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: Number(env.SMTP_PORT || 587),
        secure: Number(env.SMTP_PORT) === 465,
        requireTLS: Number(env.SMTP_PORT || 587) === 587,
        auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
      });
    }
    return transport;
  }

  const inquiryRecipients = parseRecipients(env.MAIL_TO);

  return {
    async notify(i) {
      const smtp = await getTransport();
      const text = [
        `New website inquiry #${i.id}`,
        '',
        `Name:      ${i.name}`,
        `Company:   ${i.company}`,
        `Role:      ${i.role}`,
        `Email:     ${i.email}`,
        `Phone:     ${i.phone}`,
        `City:      ${i.city}`,
        `Interest:  ${i.interestLabel}`,
        '',
        'Message:',
        i.message || '(none)',
        '',
        `Received:  ${i.createdAt}`,
        `Consent:   Agreed to Privacy Policy version ${i.policyVersion}`,
      ].join('\n');

      await smtp.sendMail({
        from: env.MAIL_FROM,
        to: inquiryRecipients,
        replyTo: i.email,
        subject: `Website inquiry #${i.id}: ${i.company} (${i.interestLabel})`,
        text,
      });

      const ackText = [
        `Dear ${i.name},`,
        '',
        `Thank you for your interest in JSR NetSol and for reaching out to us regarding ${i.interestLabel}.`,
        '',
        `We have received your inquiry (Reference #${i.id}) and our team will reach out to you as soon as possible.`,
        '',
        'If your request is urgent, you can also reach us directly at +91-9810078410.',
        '',
        'Warm regards,',
        'JSR NetSol Private Limited',
        'M1-M2, Modi Towers, Nehru Place, New Delhi 110019',
        'https://jsrnetsol.com',
      ].join('\n');

      const ackHtml = [
        `<p>Dear ${escapeHtml(i.name)},</p>`,
        `<p>Thank you for your interest in JSR NetSol and for reaching out to us regarding <strong>${escapeHtml(i.interestLabel)}</strong>.</p>`,
        `<p>We have received your inquiry (Reference #${escapeHtml(i.id)}) and our team will reach out to you as soon as possible.</p>`,
        `<p>If your request is urgent, you can also reach us directly at <a href="tel:+919810078410">+91-9810078410</a>.</p>`,
        `<p>Warm regards,<br><strong>JSR NetSol Private Limited</strong><br>M1-M2, Modi Towers, Nehru Place, New Delhi 110019<br><a href="https://jsrnetsol.com">https://jsrnetsol.com</a></p>`,
      ].join('\n');

      try {
        await smtp.sendMail({
          from: env.MAIL_FROM,
          to: i.email,
          replyTo: inquiryRecipients,
          subject: `Thank you for contacting JSR NetSol (Ref #${i.id})`,
          text: ackText,
          html: ackHtml,
        });
      } catch (err) {
        console.error(`inquiry ${i.id}: confirmation email failed:`, err.message);
      }
    },
  };
}
