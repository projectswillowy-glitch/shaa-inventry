import crypto from 'node:crypto';

const SECRET = process.env.NON_GST_BILLING_SECRET || 'shaaa_inventory_non_gst_secret_key_2026_xyz';
const PIN = process.env.NON_GST_BILLING_PIN || 'shaaa';
const TTL = 5 * 60 * 1000;

function sign(payload: string) {
  return crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
}

export function verifyNonGstAuthorization(token: string): boolean {
  try {
    const [payload, signature] = token.split('.');
    if (!payload || !signature) return false;

    const expected = sign(payload);
    const actualBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expected);

    if (
      actualBuffer.length !== expectedBuffer.length ||
      !crypto.timingSafeEqual(actualBuffer, expectedBuffer)
    ) {
      return false;
    }

    const data = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8'),
    );

    return (
      data?.type === 'NON_GST_BILLING' &&
      Number(data?.exp) > Date.now()
    );
  } catch {
    return false;
  }
}

export function issueNonGstAuthorization(pin: string) {
  if (pin !== PIN) throw new Error('Invalid authorization code');

  const payload = Buffer.from(
    JSON.stringify({
      type: 'NON_GST_BILLING',
      exp: Date.now() + TTL,
    }),
  ).toString('base64url');

    return `${payload}.${sign(payload)}`;
}
