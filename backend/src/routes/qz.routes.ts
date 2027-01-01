import { json, Router } from 'express';
import { createHash, createPrivateKey, sign, X509Certificate } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { authMiddleware, requirePermission } from '../middlewares/auth.middleware';

const router = Router();
const receiptHtml = z.object({
  format: z.literal('html'),
  flavor: z.literal('plain'),
  data: z.string().min(1),
});

const printRequest = z.object({
  call: z.literal('print'),
  timestamp: z.number().int(),
  params: z.strictObject({
    printer: z.strictObject({ name: z.string().trim().min(1) }),
    options: z.looseObject({
      forceRaw: z.literal(false).optional(),
      altPrinting: z.literal(false).optional(),
    }),
    data: z.union([
      z.tuple([receiptHtml.extend({ type: z.literal('pixel') })]),
      z.tuple([
        z.literal('\x1b@\x1ba\x01'),
        receiptHtml.extend({
          type: z.literal('raw'),
          options: z.object({ language: z.literal('ESCPOS') }),
        }),
        z.object({
          type: z.literal('raw'),
          format: z.literal('command'),
          flavor: z.literal('hex'),
          data: z.string().regex(/^1D5642[0-9A-F]{2}$/i),
        }),
      ]),
    ]),
  }),
});

const qzRequest = z.discriminatedUnion('call', [
  z.strictObject({
    call: z.literal('printers.getDefault'),
    params: z.null(),
    timestamp: z.number().int(),
  }),
  printRequest.strict(),
]);

function isAllowedRequest(request: unknown): request is string {
  if (typeof request !== 'string') return false;
  try {
    const parsed: unknown = JSON.parse(request);
    return JSON.stringify(parsed) === request && qzRequest.safeParse(parsed).success;
  } catch {
    return false;
  }
}

function readSigningPem(pemVariable: string, fileVariable: string) {
  const pem = process.env[pemVariable]?.trim();
  if (pem) return pem.replace(/\\n/g, '\n');

  const file = process.env[fileVariable];
  if (file) return readFileSync(file, 'utf8');
  throw new Error('QZ signing credentials are not configured');
}

function readCertificate() {
  const [leaf, intermediate, ...extra] = readSigningPem('QZ_SIGNING_CERT_PEM', 'QZ_SIGNING_CERT_FILE')
    .split('--START INTERMEDIATE CERT--');
  if (extra.length) throw new Error('Unexpected QZ certificate chain');
  const certificate = new X509Certificate(leaf);
  const now = Date.now();
  if (now < Date.parse(certificate.validFrom) || now > Date.parse(certificate.validTo)) {
    throw new Error('QZ signing certificate is outside its validity period');
  }
  const chain = intermediate
    ? `${certificate}--START INTERMEDIATE CERT--\n${new X509Certificate(intermediate)}`
    : certificate.toString();
  return { certificate, chain };
}

router.get('/certificate', (_req, res) => {
  try {
    res.set('Cache-Control', 'no-store').type('text/plain').send(readCertificate().chain);
  } catch {
    res.status(503).json({ message: 'QZ signing certificate unavailable' });
  }
});

router.post('/sign', authMiddleware, requirePermission('manage_sales'), json({ limit: '1mb' }), (req, res) => {
  const request: unknown = req.body?.request;
  if (!isAllowedRequest(request)) {
    res.status(400).json({ message: 'Unsupported QZ receipt request' });
    return;
  }

  try {
    const key = createPrivateKey(readSigningPem('QZ_SIGNING_KEY_PEM', 'QZ_SIGNING_KEY_FILE'));
    if (!readCertificate().certificate.checkPrivateKey(key)) {
      throw new Error('QZ signing key does not match the certificate');
    }

    const digest = createHash('sha256').update(request).digest('hex');
    const signature = sign('sha512', Buffer.from(digest, 'utf8'), key).toString('base64');
    res.set('Cache-Control', 'no-store').json({ digest, signature });
  } catch {
    console.error('[QZ] Signing credentials are unavailable or invalid.');
    res.status(503).json({ message: 'QZ signing unavailable' });
  }
});

export default router;
