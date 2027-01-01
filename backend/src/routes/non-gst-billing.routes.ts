import { Router } from 'express';
import { authMiddleware, requirePermission } from '../middlewares/auth.middleware';
import { issueNonGstAuthorization } from '../utils/non-gst-authorization';

const router = Router();

// Only users who can manage sales can request the temporary non-GST token.
router.post(
  '/authorize',
  authMiddleware,
  requirePermission('manage_sales'),
  async (req, res) => {
    try {
      const pin = String(req.body?.pin ?? '').trim();
      const token = issueNonGstAuthorization(pin);

      return res.json({
        data: { token },
      });
    } catch (error) {
      return res.status(403).json({
        error: error instanceof Error ? error.message : 'Invalid authorization code.',
      });
    }
  },
);

export default router;
