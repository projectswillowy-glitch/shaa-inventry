import { Request, Response } from 'express';
import {
  createBalancePaymentService,
  listBalancePaymentsService,
  deleteBalancePaymentService,
} from '../services/balance-payment.service';

export async function createBalancePayment(req: Request, res: Response) {
  try {
    const payment = await createBalancePaymentService(req.body);
    res.status(201).json({ success: true, data: payment });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function listBalancePayments(req: Request, res: Response) {
  try {
    const { supplierId, customerId } = req.query;
    const payments = await listBalancePaymentsService({
      supplierId: supplierId as string | undefined,
      customerId: customerId as string | undefined,
    });
    res.json({ success: true, data: payments });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function deleteBalancePayment(req: Request, res: Response) {
  try {
    const result = await deleteBalancePaymentService(String(req.params.id));
    res.json({ success: true, data: result });
  } catch (err: any) {
    const status = err.message === 'Payment not found' ? 404 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}