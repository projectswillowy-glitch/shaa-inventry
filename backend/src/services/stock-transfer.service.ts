// src/services/stock-transfer.service.ts
import { PrismaClient, StockTransferStatus } from '@prisma/client';

const prisma = new PrismaClient();

// ── Types ──────────────────────────────────────────────────────────────────────

export interface CreateTransferData {
  fromBranchId: string;
  toBranchId:   string;
  note?:        string;
  items: {
    productId: string;
    quantity:  number;
  }[];
}

export interface ListTransfersParams {
  skip?:         number;
  take?:         number;
  branchId?:     string;   // filter by either from or to branch
  fromBranchId?: string;
  toBranchId?:   string;
  status?:       StockTransferStatus;
  search?:       string;   // matches transferNo
}

// ── Counter helper ─────────────────────────────────────────────────────────────

async function nextTransferNo(): Promise<string> {
  const year  = new Date().getFullYear();
  const count = await prisma.stockTransfer.count({
    where: { transferNo: { startsWith: `TRF-${year}-` } },
  });
  return `TRF-${year}-${String(count + 1).padStart(4, '0')}`;
}

// ── Select shape ───────────────────────────────────────────────────────────────

const TRANSFER_SELECT = {
  id:           true,
  transferNo:   true,
  transferDate: true,
  fromBranchId: true,
  toBranchId:   true,
  status:       true,
  note:         true,
  createdAt:    true,
  updatedAt:    true,
  fromBranch: { select: { id: true, name: true } },
  toBranch:   { select: { id: true, name: true } },
  items: {
    select: {
      id:        true,
      productId: true,
      quantity:  true,
      product: {
        select: { id: true, productName: true, sku: true, unit: true },
      },
    },
  },
} as const;

// ── Create ─────────────────────────────────────────────────────────────────────

export async function createStockTransferService(data: CreateTransferData) {
  const { fromBranchId, toBranchId, note, items } = data;

  if (fromBranchId === toBranchId) {
    throw new Error('Source and destination branches cannot be the same');
  }

  // Validate branches exist
  const [fromBranch, toBranch] = await Promise.all([
    prisma.branch.findUnique({ where: { id: fromBranchId } }),
    prisma.branch.findUnique({ where: { id: toBranchId } }),
  ]);
  if (!fromBranch) throw new Error('Source branch not found');
  if (!toBranch)   throw new Error('Destination branch not found');

  // Validate stock availability at source branch
  for (const item of items) {
    const product = await prisma.product.findFirst({
      where: { id: item.productId, branchId: fromBranchId },
    });
    if (!product) {
      throw new Error(`Product not found in source branch: ${item.productId}`);
    }
    if (product.stock < item.quantity) {
      throw new Error(
        `Insufficient stock for "${product.productName}". Available: ${product.stock}, Requested: ${item.quantity}`
      );
    }
  }

  const transferNo = await nextTransferNo();

  // Run everything in a transaction
  const transfer = await prisma.$transaction(async (tx) => {
    // Create the transfer record + items
    const created = await tx.stockTransfer.create({
      data: {
        transferNo,
        transferDate: new Date(),
        fromBranchId,
        toBranchId,
        status: 'COMPLETED',
        note,
        items: {
          create: items.map((i) => ({
            productId: i.productId,
            quantity:  i.quantity,
          })),
        },
      },
      select: TRANSFER_SELECT,
    });

    // Deduct from source
    for (const item of items) {
      await tx.product.updateMany({
        where: { id: item.productId, branchId: fromBranchId },
        data:  { stock: { decrement: item.quantity } },
      });
    }

    // Add to destination (only if the product exists there)
    for (const item of items) {
      await tx.product.updateMany({
        where: { id: item.productId, branchId: toBranchId },
        data:  { stock: { increment: item.quantity } },
      });
    }

    return created;
  });

  return transfer;
}

// ── List ───────────────────────────────────────────────────────────────────────

export async function listStockTransfersService(params: ListTransfersParams) {
  const where: any = {};

  if (params.fromBranchId) where.fromBranchId = params.fromBranchId;
  if (params.toBranchId)   where.toBranchId   = params.toBranchId;
  if (params.status)       where.status        = params.status;

  if (params.branchId) {
    where.OR = [
      { fromBranchId: params.branchId },
      { toBranchId:   params.branchId },
    ];
  }

  if (params.search) {
    where.transferNo = { contains: params.search, mode: 'insensitive' };
  }

  const [transfers, total] = await Promise.all([
    prisma.stockTransfer.findMany({
      where,
      skip:    params.skip ?? 0,
      take:    params.take ?? 10,
      orderBy: { transferDate: 'desc' },
      select:  TRANSFER_SELECT,
    }),
    prisma.stockTransfer.count({ where }),
  ]);

  return { transfers, total };
}

// ── Get single ─────────────────────────────────────────────────────────────────

export async function getStockTransferService(id: string) {
  const transfer = await prisma.stockTransfer.findUnique({
    where:  { id },
    select: TRANSFER_SELECT,
  });
  if (!transfer) throw new Error('Stock transfer not found');
  return transfer;
}

// ── Cancel ─────────────────────────────────────────────────────────────────────

export async function cancelStockTransferService(id: string) {
  const transfer = await prisma.stockTransfer.findUnique({
    where:  { id },
    include: { items: true },
  });
  if (!transfer)                    throw new Error('Stock transfer not found');
  if (transfer.status === 'CANCELLED') throw new Error('Transfer is already cancelled');

  const updated = await prisma.$transaction(async (tx) => {
    await tx.stockTransfer.update({
      where: { id },
      data:  { status: 'CANCELLED' },
    });

    // Only reverse stock if it was previously completed
    if (transfer.status === 'COMPLETED') {
      for (const item of transfer.items) {
        // Restore source stock
        await tx.product.updateMany({
          where: { id: item.productId, branchId: transfer.fromBranchId },
          data:  { stock: { increment: item.quantity } },
        });
        // Deduct destination stock
        await tx.product.updateMany({
          where: { id: item.productId, branchId: transfer.toBranchId },
          data:  { stock: { decrement: item.quantity } },
        });
      }
    }

    return tx.stockTransfer.findUnique({ where: { id }, select: TRANSFER_SELECT });
  });

  return updated;
}