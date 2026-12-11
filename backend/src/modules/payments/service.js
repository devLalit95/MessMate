import crypto from 'node:crypto';
import Decimal from 'decimal.js';
import mongoose from 'mongoose';
import AppError from '../../utils/AppError.js';
import Attendance from '../attendance/model.js';
import User from '../auth/model.js';
import GuestMeal from '../guest-meals/model.js';
import { notifyResident } from '../notifications/service.js';
import Bill from './bill.model.js';
import Payment from './payment.model.js';
import PaymentAllocation from './paymentAllocation.model.js';

function decimal(value) {
  return mongoose.Types.Decimal128.fromString(new Decimal(value).toFixed(2));
}

function decimalText(value) {
  return value ? new Decimal(value.toString()).toFixed(2) : '0.00';
}

function dateValue(value) {
  return new Date(`${value}T00:00:00.000Z`);
}

function periodBounds(periodMonth) {
  if (!/^\d{4}-\d{2}$/.test(periodMonth)) {
    throw new AppError('Period month must use YYYY-MM format', 400);
  }
  const [year, month] = periodMonth.split('-').map(Number);
  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
  if (start.getUTCMonth() !== month - 1) {
    throw new AppError('Invalid billing period', 400);
  }
  return { start, end };
}

function formatResidentName(resident) {
  return resident && typeof resident === 'object'
    ? resident.fullName
    : undefined;
}

function effectiveBillStatus(bill) {
  if (bill.status === 'DRAFT') {
    return 'DRAFT';
  }
  const balance = new Decimal(decimalText(bill.outstandingBalance));
  if (balance.eq(0)) {
    return 'PAID';
  }
  const dueDate = bill.dueDate instanceof Date
    ? bill.dueDate
    : new Date(bill.dueDate);
  if (dueDate < new Date()) {
    return 'OVERDUE';
  }
  if (new Decimal(decimalText(bill.amountPaid)).gt(0)) {
    return 'PARTIALLY_PAID';
  }
  return 'UNPAID';
}

function formatBill(bill) {
  const resident =
    bill.resident && typeof bill.resident === 'object'
      ? bill.resident
      : null;
  return {
    id: bill.id,
    residentId: resident?._id?.toString() || bill.resident?.toString(),
    residentName: resident?.fullName,
    periodMonth: bill.periodMonth,
    periodStart: bill.periodStart.toISOString().slice(0, 10),
    periodEnd: bill.periodEnd.toISOString().slice(0, 10),
    roomRent: decimalText(bill.roomRent),
    messCharges: decimalText(bill.messCharges),
    guestMealCharges: decimalText(bill.guestMealCharges),
    additionalCharges: (bill.additionalCharges || []).map((charge) => ({
      name: charge.name,
      amount: decimalText(charge.amount),
    })),
    additionalChargeTotal: decimalText(
      (bill.additionalCharges || []).reduce(
        (sum, charge) => sum.plus(charge.amount.toString()),
        new Decimal(0),
      ),
    ),
    discount: decimalText(bill.discount),
    totalPayable: decimalText(bill.totalPayable),
    amountPaid: decimalText(bill.amountPaid),
    outstandingBalance: decimalText(bill.outstandingBalance),
    percentPaid: new Decimal(decimalText(bill.totalPayable)).gt(0)
      ? Decimal.min(new Decimal(decimalText(bill.amountPaid)).div(decimalText(bill.totalPayable)).mul(100), 100).toDecimalPlaces(2).toNumber()
      : 0,
    dueDate: bill.dueDate.toISOString().slice(0, 10),
    status: effectiveBillStatus(bill),
  };
}

function formatPayment(payment) {
  const resident =
    payment.resident && typeof payment.resident === 'object'
      ? payment.resident
      : null;
  return {
    id: payment.id,
    transactionId: payment.transactionId,
    residentId: resident?._id?.toString() || payment.resident?.toString(),
    residentName: formatResidentName(resident),
    paymentDate: payment.paymentDate.toISOString().slice(0, 10),
    amount: decimalText(payment.amount),
    method: payment.method,
    externalReference: payment.externalReference,
    recordedBy: payment.recordedBy?.toString(),
    notes: payment.notes,
  };
}

async function buildBillPreviews(input) {
  const { start, end } = periodBounds(input.periodMonth);
  const [residents, guestMealSums] = await Promise.all([
    User.find({
      role: 'resident',
      status: 'ACTIVE',
    }).sort({ createdAt: 1 }),
    GuestMeal.aggregate([
      {
        $match: {
          status: 'APPROVED',
          date: { $gte: start, $lte: end },
        },
      },
      {
        $group: {
          _id: '$resident',
          total: { $sum: '$totalCharge' },
        },
      },
    ]),
  ]);

  const guestChargeMap = new Map(
    guestMealSums.map((entry) => [
      entry._id.toString(),
      new Decimal(entry.total ? entry.total.toString() : '0.00'),
    ]),
  );

  const preview = [];
  for (const resident of residents) {
    const roomRent = resident.residentProfile?.monthlyRent
      ? resident.residentProfile.monthlyRent.toString()
      : '0.00';
    let messCharges = new Decimal(input.fixedMessCharge || '0.00');
    if (input.messMode !== 'FIXED' && input.messRatePerMeal) {
      const presentCount = await Attendance.countDocuments({
        resident: resident._id,
        date: { $gte: start, $lte: end },
        status: 'PRESENT',
      });
      messCharges = new Decimal(input.messRatePerMeal || '0.00').mul(
        presentCount,
      );
    }
    const guestMealCharges = guestChargeMap.get(resident.id) || new Decimal(0);
    const additionalCharges = input.additionalCharges || [];
    const additionalTotal = additionalCharges.reduce(
      (sum, charge) => sum.plus(charge.amount),
      new Decimal(0),
    );
    const discount = new Decimal(input.discount || '0.00');
    const total = new Decimal(roomRent)
      .plus(messCharges)
      .plus(guestMealCharges)
      .plus(additionalTotal)
      .minus(discount);
    if (total.lt(0)) {
      throw new AppError(
        'Discount cannot make a bill total negative',
        400,
      );
    }
    preview.push({
      residentId: resident.id,
      residentName: resident.fullName,
      periodMonth: input.periodMonth,
      roomRent: new Decimal(roomRent).toFixed(2),
      messCharges: messCharges.toFixed(2),
      guestMealCharges: guestMealCharges.toFixed(2),
      additionalCharges: additionalTotal.toFixed(2),
      discount: discount.toFixed(2),
      totalPayable: total.toFixed(2),
    });
  }
  return preview;
}

export async function previewBills(input) {
  return buildBillPreviews(input);
}

export async function generateBills(input, adminId) {
  const { start, end } = periodBounds(input.periodMonth);
  const preview = await buildBillPreviews(input);
  const generated = [];

  for (const item of preview) {
    const resident = await User.findById(item.residentId);
    const additionalCharges = (input.additionalCharges || []).map((charge) => ({
      name: charge.name,
      amount: decimal(charge.amount),
    }));
    try {
      const bill = await Bill.create({
        resident: resident._id,
        periodMonth: item.periodMonth,
        periodStart: start,
        periodEnd: end,
        roomRent: decimal(item.roomRent),
        messCharges: decimal(item.messCharges),
        guestMealCharges: decimal(item.guestMealCharges),
        additionalCharges,
        discount: decimal(item.discount),
        totalPayable: decimal(item.totalPayable),
        amountPaid: decimal('0.00'),
        outstandingBalance: decimal(item.totalPayable),
        dueDate: dateValue(input.dueDate),
        status: 'UNPAID',
        generatedBy: adminId,
      });
      await notifyResident({
        recipientId: resident._id,
        type: 'PAYMENT_DUE',
        title: `Monthly bill generated (${item.periodMonth})`,
        message: `Your bill for ${item.periodMonth} is ₹${item.totalPayable}, due on ${input.dueDate}.`,
        referenceId: bill.id,
        referenceModel: 'Bill',
        createdBy: adminId,
      });
      generated.push(formatBill(bill));
    } catch (error) {
      if (error?.code === 11000) {
        throw new AppError(
          `A bill already exists for ${resident.fullName} in ${item.periodMonth}`,
          409,
        );
      }
      throw error;
    }
  }
  return generated;
}

export async function listBills(filters) {
  const query = {};
  if (filters.residentId) {
    if (!mongoose.isValidObjectId(filters.residentId)) {
      throw new AppError('Resident not found', 404);
    }
    query.resident = filters.residentId;
  }
  if (filters.periodMonth) {
    query.periodMonth = filters.periodMonth;
  }
  if (filters.status) {
    query.status = filters.status;
  }

  const skip = (filters.page - 1) * filters.limit;
  const [records, total] = await Promise.all([
    Bill.find(query)
      .populate('resident', 'fullName email')
      .sort({ dueDate: 1, periodMonth: 1 })
      .skip(skip)
      .limit(filters.limit),
    Bill.countDocuments(query),
  ]);
  return {
    bills: records.map(formatBill),
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      pages: Math.ceil(total / filters.limit),
    },
  };
}

export async function getOwnBalanceSummary(residentId) {
  if (!mongoose.isValidObjectId(residentId)) {
    throw new AppError('Resident not found', 404);
  }
  const [summary] = await Bill.aggregate([
    { $match: { resident: new mongoose.Types.ObjectId(residentId), status: { $ne: 'DRAFT' }, outstandingBalance: { $gt: mongoose.Types.Decimal128.fromString('0') } } },
    { $group: { _id: null, outstandingBalance: { $sum: '$outstandingBalance' }, billCount: { $sum: 1 } } },
  ]);
  return { outstandingBalance: decimalText(summary?.outstandingBalance), billCount: summary?.billCount || 0 };
}

export async function listOwnBills(residentId, filters) {
  if (!mongoose.isValidObjectId(residentId)) {
    throw new AppError('Resident not found', 404);
  }
  const query = { resident: residentId };
  if (filters.periodMonth) {
    query.periodMonth = filters.periodMonth;
  }
  if (filters.status) {
    query.status = filters.status;
  }
  const skip = (filters.page - 1) * filters.limit;
  const [records, total] = await Promise.all([
    Bill.find(query)
      .sort({ dueDate: 1, periodMonth: 1 })
      .skip(skip)
      .limit(filters.limit),
    Bill.countDocuments(query),
  ]);
  return {
    bills: records.map(formatBill),
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      pages: Math.ceil(total / filters.limit),
    },
  };
}

async function updateBillBalance(bill, paymentAmount) {
  const paid = new Decimal(decimalText(bill.amountPaid)).plus(paymentAmount);
  const total = new Decimal(decimalText(bill.totalPayable));
  const balance = Decimal.max(total.minus(paid), 0);
  bill.amountPaid = decimal(paid);
  bill.outstandingBalance = decimal(balance);
  if (balance.eq(0)) {
    bill.status = 'PAID';
  } else if (paid.gt(0)) {
    bill.status = bill.dueDate < new Date() ? 'OVERDUE' : 'PARTIALLY_PAID';
  } else {
    bill.status = 'UNPAID';
  }
  await bill.save();
}

export async function recordPayment(input, adminId) {
  if (!mongoose.isValidObjectId(input.residentId)) {
    throw new AppError('Resident not found', 404);
  }
  const resident = await User.findOne({
    _id: input.residentId,
    role: 'resident',
  });
  if (!resident) {
    throw new AppError('Resident not found', 404);
  }

  const amount = new Decimal(input.amount);
  let targetBills;
  let allocationType = 'OLDEST_DUE_FIRST';

  if (input.allocations) {
    allocationType = 'MANUAL';
    const allocatedTotal = input.allocations.reduce(
      (sum, allocation) => sum.plus(allocation.amount),
      new Decimal(0),
    );
    if (!allocatedTotal.eq(amount)) {
      throw new AppError(
        'Manual allocation amounts must equal the payment amount',
        400,
      );
    }
    const billIds = input.allocations.map((allocation) => allocation.billId);
    const bills = await Bill.find({
      _id: { $in: billIds },
      resident: resident._id,
    });
    if (bills.length !== billIds.length) {
      throw new AppError('A bill does not belong to this resident', 400);
    }
    targetBills = input.allocations.map((allocation) => ({
      bill: bills.find((bill) => bill.id === allocation.billId),
      amount: new Decimal(allocation.amount),
    }));
  } else {
    targetBills = await Bill.find({
      resident: resident._id,
      outstandingBalance: { $gt: 0 },
    }).sort({ dueDate: 1, periodMonth: 1 });
  }

  if (targetBills.length === 0) {
    throw new AppError('Resident has no outstanding bills', 400);
  }

  const allocations = [];
  let remaining = amount;
  for (const target of targetBills) {
    const bill = target.bill || target;
    if (remaining.lte(0)) {
      break;
    }
    const requested = target.amount || remaining;
    const balance = new Decimal(decimalText(bill.outstandingBalance));
    const allocatedAmount = Decimal.min(requested, balance);
    if (allocatedAmount.gt(0)) {
      if (target.amount && allocatedAmount.lt(target.amount)) {
        throw new AppError('Allocation exceeds the bill outstanding balance', 400);
      }
      allocations.push({
        bill,
        amount: allocatedAmount,
      });
      remaining = remaining.minus(allocatedAmount);
    }
  }
  if (remaining.gt(0)) {
    throw new AppError('Payment exceeds the resident outstanding balance', 400);
  }

  const payment = await Payment.create({
    transactionId: `PAY-${crypto.randomUUID()}`,
    resident: resident._id,
    paymentDate: dateValue(input.paymentDate),
    amount: decimal(amount),
    method: input.method,
    externalReference: input.externalReference,
    recordedBy: adminId,
    notes: input.notes,
  });

  const allocationRecords = [];
  for (const allocation of allocations) {
    await PaymentAllocation.create({
      payment: payment._id,
      bill: allocation.bill._id,
      resident: resident._id,
      amount: decimal(allocation.amount),
      allocationType,
    });
    await updateBillBalance(
      allocation.bill,
      allocation.amount,
    );
    allocationRecords.push({
      billId: allocation.bill.id,
      amount: allocation.amount.toFixed(2),
    });
  }

  return {
    payment: formatPayment(payment),
    allocations: allocationRecords,
  };
}

export async function listPayments(filters) {
  const query = {};
  if (filters.residentId) {
    if (!mongoose.isValidObjectId(filters.residentId)) {
      throw new AppError('Resident not found', 404);
    }
    query.resident = filters.residentId;
  }
  if (filters.method) {
    query.method = filters.method;
  }
  const skip = (filters.page - 1) * filters.limit;
  const [records, total] = await Promise.all([
    Payment.find(query)
      .populate('resident', 'fullName email')
      .sort({ paymentDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(filters.limit),
    Payment.countDocuments(query),
  ]);
  return {
    payments: records.map(formatPayment),
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      pages: Math.ceil(total / filters.limit),
    },
  };
}

export async function getReceipt(paymentId, user) {
  if (!mongoose.isValidObjectId(paymentId)) throw new AppError('Payment not found', 404);
  const query = { _id: paymentId };
  if (user.role === 'resident') query.resident = user.id;
  const payment = await Payment.findOne(query).populate('resident', 'fullName');
  if (!payment) throw new AppError('Payment not found', 404);
  const allocations = await PaymentAllocation.find({ payment: payment._id }).populate('bill', 'periodMonth').sort({ createdAt: 1 });
  return { payment: formatPayment(payment), allocations: allocations.map((allocation) => ({ periodMonth: allocation.bill?.periodMonth || 'Unknown period', amount: decimalText(allocation.amount) })) };
}
