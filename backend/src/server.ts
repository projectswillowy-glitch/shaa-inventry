import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import authRoutes from './routes/auth.routes';
import userRoutes from './routes/user.routes';
import roleRoutes   from './routes/role.routes';
import branchRoutes from './routes/branch.routes';
import brandRoutes from './routes/brand.routes';
import productRoutes from './routes/product.routes';
import barcodeStickerSettingRoutes from './routes/barcode-sticker-setting.routes';
import categoryRoutes from './routes/category.routes';
import variationRoutes from './routes/variation.routes';
import variantRoutes   from './routes/variant.routes';
import stockRoutes from './routes/stock.routes';
import purchaseRoutes       from './routes/purchase.routes';
import purchaseReturnRoutes from './routes/purchase-return.routes';
import supplierRoutes from './routes/supplier.routes';
import balancePaymentRoutes from './routes/balance-payment.routes';
import saleRouter from './routes/sale.routes';
import nonGstBillingRouter from './routes/non-gst-billing.routes';
import salesReturnRoutes from './routes/sales-return.routes';
import customerRoutes from './routes/customer.routes'
import expenseRoutes         from './routes/expense.routes';
import expenseCategoryRoutes from './routes/expense-category.routes';
import reportRoutes from './routes/reports.routes'
import journalRoutes from './routes/journal.routes';
import coupenRoutes from './routes/coupon.routes'
import dashboardRouter from './routes/dashboard.routes'
import stockTransferRoutes from './routes/stock-transfer.routes';
import backupRoutes from './routes/backup.routes';
import qzRouter from './routes/qz.routes';

const app = express();

app.use(cors({
  origin:      process.env.FRONTEND_URL ?? 'http://localhost:3000',
  credentials: true,   // required for httpOnly cookies
}));
app.use(cookieParser());
app.use('/qz', qzRouter);
app.use(express.json());

// ── Routes ─────────────────────────────────────────────────────────────────────
app.use('/auth',  authRoutes);
app.use('/users', userRoutes);

app.use('/roles',    roleRoutes);
app.use('/branches', branchRoutes);

app.use('/brands', brandRoutes);
app.use('/products', productRoutes);
app.use('/barcode-sticker-settings', barcodeStickerSettingRoutes);
app.use('/categories', categoryRoutes);

app.use('/variations', variationRoutes);
app.use('/variants',   variantRoutes);
app.use('/stock', stockRoutes);
app.use('/stock-transfers', stockTransferRoutes);

app.use('/purchases',        purchaseRoutes);
app.use('/purchase-returns', purchaseReturnRoutes);
app.use('/suppliers', supplierRoutes);
app.use('/balance-payments', balancePaymentRoutes);

app.use('/sales/non-gst', nonGstBillingRouter);
app.use('/sales', saleRouter)
app.use('/sales-returns', salesReturnRoutes);

app.use('/customers',customerRoutes)

app.use('/expenses',            expenseRoutes);
app.use('/expense-categories',  expenseCategoryRoutes);

app.use('/reports',reportRoutes)
app.use('/journals',  journalRoutes);

app.use('/coupons',coupenRoutes)
app.use('/dashboard', dashboardRouter)
app.use('/backup', backupRoutes);


// ── Health check ──────────────────────────────────────────────────────────────
app.get('/', (_req, res) => res.json({ status: 'ok' }));
app.get('/health', (_req, res) => res.json({ status: 'ok' }));

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ success: false, message: 'Internal server error' });
});

const PORT = process.env.PORT ?? 4000;
app.listen(PORT, () => console.log(`server running on port ${PORT}`));

export default app;
