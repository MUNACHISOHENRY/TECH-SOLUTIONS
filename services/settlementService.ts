import { Person, Subscription, PaymentRecord, SummaryData, Settlement } from '../types';

export const calculateSettlements = (
  people: Person[],
  subscriptions: Subscription[],
  paymentRecords: PaymentRecord[]
): { summary: SummaryData[]; settlements: Settlement[] } => {
  const summary: Record<string, SummaryData> = {};
  
  // Initialize summary
  people.forEach(p => {
    summary[p.id] = { personId: p.id, totalPaid: 0, fairShare: 0, balance: 0 };
  });

  // 1. Calculate Base Balances from Subscriptions
  subscriptions.forEach(sub => {
    const cost = sub.billingCycle === 'yearly' ? sub.cost / 12 : sub.cost; // Normalize to monthly
    
    // Add to payer's total paid
    if (summary[sub.payerId]) {
      summary[sub.payerId].totalPaid += cost;
    }

    // Add to fair share for everyone involved
    // Avoid division by zero
    if (sub.sharedBy.length > 0) {
      const shareAmount = cost / sub.sharedBy.length;
      sub.sharedBy.forEach(personId => {
        if (summary[personId]) {
          summary[personId].fairShare += shareAmount;
        }
      });
    }
  });

  // 2. Initial Balance Calculation (Money Paid - Cost Incurred)
  Object.values(summary).forEach(s => {
    s.balance = s.totalPaid - s.fairShare;
  });

  // 3. Adjust for Payment Records (Direct transfers)
  paymentRecords.forEach(record => {
    if (summary[record.fromId]) summary[record.fromId].balance += record.amount;
    if (summary[record.toId]) summary[record.toId].balance -= record.amount;
  });

  // 4. Optimized Settlement Algorithm
  const settlements: Settlement[] = [];
  
  // Separate into debtors (owe money) and creditors (owed money)
  // Fix floating point precision issues by rounding to 2 decimals for comparison
  const round = (num: number) => Math.round(num * 100) / 100;

  let debtors = Object.values(summary)
    .filter(s => round(s.balance) < 0)
    .sort((a, b) => a.balance - b.balance); // Ascending (most negative first)
    
  let creditors = Object.values(summary)
    .filter(s => round(s.balance) > 0)
    .sort((a, b) => b.balance - a.balance); // Descending (most positive first)

  // Optimization Step: Look for exact matches first to minimize transaction splits
  // If Debtor A owes 10 and Creditor B is owed 10, match them directly.
  const usedDebtorIndices = new Set<number>();
  const usedCreditorIndices = new Set<number>();

  debtors.forEach((debtor, dIdx) => {
    if (usedDebtorIndices.has(dIdx)) return;
    
    // Find a creditor with exact matching amount
    const cIdx = creditors.findIndex((creditor, index) => 
      !usedCreditorIndices.has(index) && round(Math.abs(debtor.balance)) === round(creditor.balance)
    );

    if (cIdx !== -1) {
      const creditor = creditors[cIdx];
      settlements.push({
        fromId: debtor.personId,
        toId: creditor.personId,
        amount: round(Math.abs(debtor.balance))
      });
      
      debtor.balance = 0;
      creditor.balance = 0;
      usedDebtorIndices.add(dIdx);
      usedCreditorIndices.add(cIdx);
    }
  });

  // Re-filter lists to remove settled people
  debtors = debtors.filter(s => round(s.balance) < 0);
  creditors = creditors.filter(s => round(s.balance) > 0);

  // Standard Greedy Algorithm for remaining debts
  // Match largest debtor with largest creditor
  let i = 0; // debtor index
  let j = 0; // creditor index

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    
    const amount = Math.min(Math.abs(debtor.balance), creditor.balance);
    const roundedAmount = round(amount);
    
    if (roundedAmount > 0) {
      settlements.push({
        fromId: debtor.personId,
        toId: creditor.personId,
        amount: roundedAmount
      });
    }

    debtor.balance += amount;
    creditor.balance -= amount;

    // Check if settled (using small epsilon for float precision)
    if (Math.abs(debtor.balance) < 0.001) i++;
    if (Math.abs(creditor.balance) < 0.001) j++;
  }

  return {
    summary: Object.values(summary),
    settlements
  };
};