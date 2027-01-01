// src/services/journal.service.ts
import { PrismaClient, Prisma, JournalStatus } from '@prisma/client';

const prisma = new PrismaClient();

const JOURNAL_SELECT = {
  id:         true,
  voucherNo:  true,
  date:       true,
  narration:  true,
  status:     true,
  branchId:   true,
  createdAt:  true,
  updatedAt:  true,
  branch: { select: { id: true, name: true } },
  lines: {
    select: {
      id:          true,
      accountCode: true,
      accountName: true,
      debit:       true,
      credit:      true,
    },
  },
} satisfies Prisma.JournalVoucherSelect;

// ── Types ──────────────────────────────────────────────────────────────────────

export interface JournalLineInput {
  accountCode: string;
  accountName: string;
  debit:       number;
  credit:      number;
}

export interface CreateJournalData {
  narration: string;
  date:      string | Date;
  branchId:  string;
  lines:     JournalLineInput[];
}

export interface UpdateJournalData {
  narration?: string;
  date?:      string | Date;
  lines?:     JournalLineInput[];
}

export interface ListJournalParams {
  page?:     number;
  limit?:    number;
  branchId?: string;
  status?:   JournalStatus;
  from?:     string;
  to?:       string;
}

// ── Helpers ────────────────────────────────────────────────────────────────────

async function generateVoucherNo(): Promise<string> {
  const year  = new Date().getFullYear();
  const count = await prisma.journalVoucher.count();
  return `JV-${year}-${String(count + 1).padStart(3, '0')}`;
}

function validateBalance(lines: JournalLineInput[]) {
  if (!lines || lines.length < 2) {
    throw new Error('A journal voucher must have at least 2 lines');
  }

  const totalDebit  = lines.reduce((s, l) => s + (l.debit  ?? 0), 0);
  const totalCredit = lines.reduce((s, l) => s + (l.credit ?? 0), 0);

  if (Math.abs(totalDebit - totalCredit) > 0.01) {
    throw new Error(
      `Journal is unbalanced — debits (${totalDebit.toFixed(2)}) ≠ credits (${totalCredit.toFixed(2)})`
    );
  }

  if (totalDebit <= 0) {
    throw new Error('Total debit/credit must be greater than zero');
  }

  lines.forEach((l, i) => {
    if (!l.accountCode) throw new Error(`Line ${i + 1}: accountCode is required`);
    if (!l.accountName) throw new Error(`Line ${i + 1}: accountName is required`);
    if ((l.debit ?? 0) < 0 || (l.credit ?? 0) < 0) {
      throw new Error(`Line ${i + 1}: amounts cannot be negative`);
    }
    if ((l.debit ?? 0) > 0 && (l.credit ?? 0) > 0) {
      throw new Error(`Line ${i + 1}: a single line cannot have both debit and credit`);
    }
  });
}

// ── Create ─────────────────────────────────────────────────────────────────────

export async function createJournalVoucherService(data: CreateJournalData) {
  validateBalance(data.lines);

  const branch = await prisma.branch.findUnique({
    where:  { id: data.branchId },
    select: { id: true },
  });
  if (!branch) throw new Error('Branch not found');

  const voucherNo = await generateVoucherNo();

  return prisma.journalVoucher.create({
    data: {
      voucherNo,
      date:      new Date(data.date),
      narration: data.narration.trim(),
      status:    JournalStatus.DRAFT,
      branchId:  data.branchId,
      lines: {
        create: data.lines.map((l) => ({
          accountCode: l.accountCode,
          accountName: l.accountName,
          debit:       new Prisma.Decimal(l.debit  ?? 0),
          credit:      new Prisma.Decimal(l.credit ?? 0),
        })),
      },
    },
    select: JOURNAL_SELECT,
  });
}

// ── List ───────────────────────────────────────────────────────────────────────

export async function listJournalVouchersService(params: ListJournalParams) {
  const page  = params.page  ?? 1;
  const limit = params.limit ?? 10;
  const skip  = (page - 1) * limit;

  const where: Prisma.JournalVoucherWhereInput = {};
  if (params.branchId) where.branchId = params.branchId;
  if (params.status)   where.status   = params.status;
  if (params.from || params.to) {
    where.date = {
      ...(params.from ? { gte: new Date(params.from) } : {}),
      ...(params.to   ? { lte: new Date(params.to)   } : {}),
    };
  }

  const [vouchers, totalCount] = await Promise.all([
    prisma.journalVoucher.findMany({
      where,
      skip,
      take:    limit,
      orderBy: { date: 'desc' },
      select:  JOURNAL_SELECT,
    }),
    prisma.journalVoucher.count({ where }),
  ]);

  return {
    vouchers,
    metadata: {
      totalCount,
      totalPages:  Math.ceil(totalCount / limit),
      currentPage: page,
      hasNextPage: page < Math.ceil(totalCount / limit),
      hasPrevPage: page > 1,
    },
  };
}

// ── Get Single ─────────────────────────────────────────────────────────────────

export async function getJournalVoucherService(id: string) {
  const voucher = await prisma.journalVoucher.findUnique({
    where:  { id },
    select: JOURNAL_SELECT,
  });
  if (!voucher) throw new Error('Journal voucher not found');
  return voucher;
}

// ── Post (DRAFT → POSTED) ──────────────────────────────────────────────────────

export async function postJournalVoucherService(id: string) {
  const existing = await prisma.journalVoucher.findUnique({
    where:  { id },
    select: { id: true, status: true },
  });
  if (!existing)                              throw new Error('Journal voucher not found');
  if (existing.status !== JournalStatus.DRAFT) throw new Error('Only DRAFT vouchers can be posted');

  return prisma.journalVoucher.update({
    where:  { id },
    data:   { status: JournalStatus.POSTED },
    select: JOURNAL_SELECT,
  });
}

// ── Reverse (POSTED → REVERSED) ────────────────────────────────────────────────

export async function reverseJournalVoucherService(id: string) {
  const existing = await prisma.journalVoucher.findUnique({
    where:  { id },
    select: { id: true, status: true, narration: true, date: true, branchId: true, lines: true },
  });
  if (!existing)                               throw new Error('Journal voucher not found');
  if (existing.status !== JournalStatus.POSTED) throw new Error('Only POSTED vouchers can be reversed');

  const voucherNo = await generateVoucherNo();

  // Mark original as reversed and create a mirror entry with swapped Dr/Cr
  return prisma.$transaction(async (tx) => {
    await tx.journalVoucher.update({
      where: { id },
      data:  { status: JournalStatus.REVERSED },
    });

    return tx.journalVoucher.create({
      data: {
        voucherNo,
        date:      new Date(),
        narration: `Reversal of ${existing.narration}`,
        status:    JournalStatus.POSTED,
        branchId:  existing.branchId,
        lines: {
          create: existing.lines.map((l) => ({
            accountCode: l.accountCode,
            accountName: l.accountName,
            debit:       l.credit,   // swap
            credit:      l.debit,    // swap
          })),
        },
      },
      select: JOURNAL_SELECT,
    });
  });
}

// ── Update (DRAFT only) ────────────────────────────────────────────────────────

export async function updateJournalVoucherService(id: string, data: UpdateJournalData) {
  const existing = await prisma.journalVoucher.findUnique({
    where:  { id },
    select: { id: true, status: true },
  });
  if (!existing)                               throw new Error('Journal voucher not found');
  if (existing.status !== JournalStatus.DRAFT)  throw new Error('Only DRAFT vouchers can be edited');

  if (data.lines) validateBalance(data.lines);

  return prisma.$transaction(async (tx) => {
    if (data.lines) {
      await tx.journalLine.deleteMany({ where: { voucherId: id } });
    }

    return tx.journalVoucher.update({
      where: { id },
      data: {
        ...(data.narration && { narration: data.narration.trim() }),
        ...(data.date      && { date:      new Date(data.date) }),
        ...(data.lines && {
          lines: {
            create: data.lines.map((l) => ({
              accountCode: l.accountCode,
              accountName: l.accountName,
              debit:       new Prisma.Decimal(l.debit  ?? 0),
              credit:      new Prisma.Decimal(l.credit ?? 0),
            })),
          },
        }),
      },
      select: JOURNAL_SELECT,
    });
  });
}

// ── Delete (DRAFT only) ────────────────────────────────────────────────────────

export async function deleteJournalVoucherService(id: string) {
  const existing = await prisma.journalVoucher.findUnique({
    where:  { id },
    select: { id: true, status: true },
  });
  if (!existing)                               throw new Error('Journal voucher not found');
  if (existing.status !== JournalStatus.DRAFT)  throw new Error('Only DRAFT vouchers can be deleted');

  return prisma.journalVoucher.delete({ where: { id }, select: JOURNAL_SELECT });
}