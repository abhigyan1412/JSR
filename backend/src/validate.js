export const INTERESTS = {
  'data-center': 'Data Center Infrastructure',
  'networking': 'Enterprise Networking',
  'cybersecurity': 'Cybersecurity Solutions',
  'compute': 'Servers & Compute Platforms',
  'storage': 'Enterprise Storage Solutions',
  'virtualization-cloud': 'Virtualization & Cloud Platforms',
  'backup-dr': 'Backup & Disaster Recovery',
  'wireless-mobility': 'Wireless & Mobility',
  'secure-access': 'Secure Access & Edge Solutions',
  'managed-services': 'Managed Services & AMC',
};

const LIMITS = { name: 100, company: 150, role: 100, email: 254, phone: 20, city: 100, message: 5000 };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9\s\-()]{10,20}$/;

const clean = v => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim() : '');

/** Returns { ok: true, data } or { ok: false, errors: {field: msg}, spam?: true } */
export function validateInquiry(body) {
  // Honeypot: real visitors never see or fill this field.
  if (clean(body.botcheck) !== '') return { ok: false, spam: true, errors: {} };

  const d = {};
  for (const f of Object.keys(LIMITS)) d[f] = clean(body[f]);
  d.interest = clean(body.interest);
  const consent = body.privacy_consent === true || ['Agreed', 'on', 'true', 'yes'].includes(clean(body.privacy_consent));

  const errors = {};
  for (const f of ['name', 'company', 'role', 'email', 'phone', 'city']) {
    if (!d[f]) errors[f] = 'This field is required.';
  }
  for (const [f, max] of Object.entries(LIMITS)) {
    if (d[f].length > max) errors[f] = `Must be ${max} characters or fewer.`;
  }
  if (d.email && !EMAIL_RE.test(d.email)) errors.email = 'Please enter a valid email address.';
  if (d.phone && !PHONE_RE.test(d.phone)) errors.phone = 'Please enter a valid phone number.';
  if (!INTERESTS[d.interest]) errors.interest = 'Please choose an interest area.';
  if (!consent) errors.privacy_consent = 'Please accept the Privacy Policy to continue.';

  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, data: d };
}
