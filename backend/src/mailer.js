import nodemailer from 'nodemailer';

export function createMailer(env) {
  if (!env.SMTP_HOST || !env.SMTP_USER) {
    console.warn('SMTP not configured: inquiries will be saved but not emailed.');
    return { notify: async () => { throw new Error('SMTP not configured'); } };
  }
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: Number(env.SMTP_PORT || 587),
    secure: Number(env.SMTP_PORT) === 465,
    requireTLS: Number(env.SMTP_PORT || 587) === 587,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });

  return {
    async notify(i) {
      const to = i.interest === 'managed-services' ? env.MAIL_TO_SUPPORT : env.MAIL_TO_SALES;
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
      await transport.sendMail({
        from: env.MAIL_FROM,
        to,
        replyTo: i.email,
        subject: `Website inquiry #${i.id}: ${i.company} (${i.interestLabel})`,
        text,
      });
    },
  };
}
