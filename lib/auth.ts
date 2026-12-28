import crypto from 'crypto';

export function getAdminToken(): string {
  const password = process.env.ADMIN_PASSWORD || '';
  return crypto.createHash('sha256').update(`bowl-order:${password}`).digest('hex');
}