import React from 'react';
import { PaymentRecord, Person } from '../types';
import { History, RotateCcw } from 'lucide-react';

interface PaymentHistoryProps {
  payments: PaymentRecord[];
  people: Person[];
  onUndo: (id: string) => void;
}

export const PaymentHistory: React.FC<PaymentHistoryProps> = ({ payments, people, onUndo }) => {
  const getPersonName = (id: string) => people.find(p => p.id === id)?.name || 'Unknown';

  if (payments.length === 0) return null;

  return (
    <div className="mt-8 pt-8 border-t border-slate-800">
      <h3 className="text-lg font-semibold text-slate-300 mb-4 flex items-center gap-2">
        <History className="w-5 h-5 text-slate-500" />
        Recent Payments
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {payments.slice().reverse().map((payment) => (
          <div key={payment.id} className="bg-slate-800/30 border border-slate-700/50 rounded-lg p-3 flex flex-col gap-2">
            <div className="flex justify-between items-start">
                <div className="text-sm text-slate-400">
                    <span className="text-slate-200 font-medium">{getPersonName(payment.fromId)}</span> paid <span className="text-slate-200 font-medium">{getPersonName(payment.toId)}</span>
                </div>
                <button 
                    onClick={() => onUndo(payment.id)}
                    className="text-slate-600 hover:text-red-400 transition-colors"
                    title="Undo Payment"
                >
                    <RotateCcw className="w-3.5 h-3.5" />
                </button>
            </div>
            <div className="flex justify-between items-end">
                <span className="text-xs text-slate-500">{new Date(payment.date).toLocaleDateString()}</span>
                <span className="font-bold text-emerald-400">${payment.amount.toFixed(2)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};