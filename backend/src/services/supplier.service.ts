import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export interface CreateSupplierData {
  SupplierId:        string;
  name:              string;
  email?:            string | null;
  phone?:            string | null;
  address?:          string | null;
  openingBalance?:   number;
  branchId:          string;
  // banking
  accountHolderName?: string | null;
  bankName?:          string | null;
  bankBranchName?:    string | null;
  accountNumber?:     string | null;
  ifscCode?:          string | null;
  upiId?:             string | null;
  bankNotes?:         string | null;
}

export async function createSupplierService(data: CreateSupplierData) {
  return prisma.supplier.create({
    data: {
      SupplierId:        data.SupplierId,
      name:              data.name,
      email:             data.email          ?? null,
      phone:             data.phone          ?? null,
      address:           data.address        ?? null,
      openingBalance:    data.openingBalance  ?? 0,
      branchId:          data.branchId,
      accountHolderName: data.accountHolderName ?? null,
      bankName:          data.bankName          ?? null,
      bankBranchName:    data.bankBranchName    ?? null,
      accountNumber:     data.accountNumber     ?? null,
      ifscCode:          data.ifscCode          ?? null,
      upiId:             data.upiId             ?? null,
      bankNotes:         data.bankNotes         ?? null,
    },
  });
}

export async function updateSupplierService(
  id: string,
  data: Partial<CreateSupplierData>
) {
  return prisma.supplier.update({
    where: { id },
    data: {
      ...(data.SupplierId        !== undefined && { SupplierId:        data.SupplierId }),
      ...(data.name              !== undefined && { name:              data.name }),
      ...(data.email             !== undefined && { email:             data.email }),
      ...(data.phone             !== undefined && { phone:             data.phone }),
      ...(data.address           !== undefined && { address:           data.address }),
      ...(data.openingBalance    !== undefined && { openingBalance:    data.openingBalance }),
      ...(data.branchId          !== undefined && { branchId:          data.branchId }),
      ...(data.accountHolderName !== undefined && { accountHolderName: data.accountHolderName }),
      ...(data.bankName          !== undefined && { bankName:          data.bankName }),
      ...(data.bankBranchName    !== undefined && { bankBranchName:    data.bankBranchName }),
      ...(data.accountNumber     !== undefined && { accountNumber:     data.accountNumber }),
      ...(data.ifscCode          !== undefined && { ifscCode:          data.ifscCode }),
      ...(data.upiId             !== undefined && { upiId:             data.upiId }),
      ...(data.bankNotes         !== undefined && { bankNotes:         data.bankNotes }),
    },
  });
}

export async function listSuppliersService() {
  const suppliers = await prisma.supplier.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      purchases: { select: { paymentDue: true } },
      purchaseReturns: { select: { totalAmount: true } },
    },
  });

  const result = suppliers.map((s) => {
    const purchaseDue = s.purchases.reduce(
      (sum, p) => sum + Number(p.paymentDue), 0
    );
    const purchaseReturnDue = s.purchaseReturns.reduce(
      (sum, r) => sum + Number(r.totalAmount), 0
    );
    return {
      ...s,
      openingBalance:    Number(s.openingBalance),
      purchaseDue,
      purchaseReturnDue,
    };
  });

  const totals = result.reduce(
    (acc, s) => ({
      openingBalance:    acc.openingBalance    + s.openingBalance,
      purchaseDue:       acc.purchaseDue       + s.purchaseDue,
      purchaseReturnDue: acc.purchaseReturnDue + s.purchaseReturnDue,
    }),
    { openingBalance: 0, purchaseDue: 0, purchaseReturnDue: 0 }
  );

  return { suppliers: result, totals };
}

export async function getSupplierService(id: string) {
  const supplier = await prisma.supplier.findUnique({ where: { id } });
  if (!supplier) throw new Error('Supplier not found');
  return supplier;
}



export async function deleteSupplierService(id: string) {
  return prisma.supplier.delete({ where: { id } });
}

export async function listSuppliersForDropdownService() {
  const suppliers = await prisma.supplier.findMany({
    select: {
      id:             true,
      name:           true,
      openingBalance: true,
    },
    orderBy: { name: 'asc' },
  });
  return suppliers.map((s) => ({
    ...s,
    openingBalance: Number(s.openingBalance),
  }));
}