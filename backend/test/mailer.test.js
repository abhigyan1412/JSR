import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMailer, DEFAULT_INQUIRY_RECIPIENTS } from '../src/mailer.js';

const sampleInquiry = {
  id: 42,
  name: 'Asha <Rao>',
  company: 'Acme Ltd',
  role: 'CIO',
  email: 'asha@acme.in',
  phone: '+91 98100 00000',
  city: 'Pune',
  interest: 'managed-services',
  interestLabel: 'Managed Services & AMC',
  message: 'Need 24x7 AMC support',
  createdAt: '2026-12-07T05:00:00.000Z',
  policyVersion: '2026-12-02',
};

test('sends inquiry only to configured default team recipients and sends thank-you email to submitter', async () => {
  const sent = [];
  const transport = { sendMail: async msg => { sent.push(msg); } };
  // Even if legacy MAIL_TO_SALES / MAIL_TO_SUPPORT are present, they are ignored.
  const mailer = createMailer({
    MAIL_FROM: 'JSR NetSol Website <noreply@jsrnetsol.com>',
    MAIL_TO_SALES: 'sales@jsrnetsol.com',
    MAIL_TO_SUPPORT: 'support@jsrnetsol.com',
  }, transport);

  await mailer.notify(sampleInquiry);

  assert.equal(sent.length, 2);

  const [teamMail, userMail] = sent;
  assert.deepEqual(teamMail.to, [
    'vutreja@jsrnetsol.com',
    'toshi@jsrnetsol.com',
    'agupta@jsrnetsol.com',
  ]);
  assert.deepEqual(teamMail.to, DEFAULT_INQUIRY_RECIPIENTS);
  assert.equal(teamMail.replyTo, 'asha@acme.in');
  assert.match(teamMail.subject, /Website inquiry #42: Acme Ltd/);

  assert.equal(userMail.to, 'asha@acme.in');
  assert.equal(userMail.from, 'JSR NetSol Website <noreply@jsrnetsol.com>');
  assert.deepEqual(userMail.replyTo, DEFAULT_INQUIRY_RECIPIENTS);
  assert.match(userMail.subject, /Thank you for contacting JSR NetSol/);
  assert.match(userMail.text, /Thank you for your interest/i);
  assert.match(userMail.text, /reach out to you as soon as possible/i);
  assert.match(userMail.html, /Asha &lt;Rao&gt;/);
});

test('respects MAIL_TO override when provided', async () => {
  const sent = [];
  const transport = { sendMail: async msg => { sent.push(msg); } };
  const mailer = createMailer({
    MAIL_FROM: 'noreply@jsrnetsol.com',
    MAIL_TO: ' a@jsrnetsol.com , b@jsrnetsol.com ',
  }, transport);

  await mailer.notify(sampleInquiry);

  assert.deepEqual(sent[0].to, ['a@jsrnetsol.com', 'b@jsrnetsol.com']);
  assert.equal(sent[1].to, 'asha@acme.in');
});

test('confirmation email failure does not fail the inquiry notification', async () => {
  let calls = 0;
  const transport = {
    sendMail: async () => {
      calls += 1;
      if (calls === 2) throw new Error('recipient mailbox unavailable');
    },
  };
  const mailer = createMailer({ MAIL_FROM: 'noreply@jsrnetsol.com' }, transport);

  await assert.doesNotReject(() => mailer.notify(sampleInquiry));
  assert.equal(calls, 2);
});
