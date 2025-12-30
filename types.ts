export interface Person {
  id: string;
  name: string;
  avatar?: string;
  phoneNumber?: string; // For WhatsApp integration
}

export interface Subscription {
  id: string;
  name: string;
  cost: number;
  currency: string;
  billingCycle: 'monthly' | 'yearly';
  payerId: string;
  sharedBy: string[]; // List of Person IDs
  category?: string;
  startDate?: string; // ISO Date string (YYYY-MM-DD)
}

export interface Settlement {
  fromId: string;
  toId: string;
  amount: number;
}

export interface PaymentRecord {
  id: string;
  fromId: string;
  toId: string;
  amount: number;
  date: string;
}

export interface SummaryData {
  personId: string;
  totalPaid: number;
  fairShare: number;
  balance: number; // positive = owed money, negative = owes money
}

// For AI parsing
export interface ExtractedSubscription {
  name: string;
  cost: number;
  currency: string;
  billingCycle: 'monthly' | 'yearly';
  payerName: string; // AI tries to guess name, we map to ID later
  sharedByNames: string[];
  startDate?: string;
}
