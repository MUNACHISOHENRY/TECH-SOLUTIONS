import React from 'react';
import { Settlement, Person } from '../types';
import { CheckCircle2, MessageCircle, Check } from 'lucide-react';

interface SettlementCardProps {
  settlements: Settlement[];
  people: Person[];
  onMarkPaid: (settlement: Settlement) => void;
}

export const SettlementCard: React.FC<SettlementCardProps> = ({ settlements, people, onMarkPaid }) => {
  const getPerson = (id: string) => people.find(p => p.id === id);

  const handleWhatsApp = (s: Settlement) => {
    const debtor = getPerson(s.fromId);
    const creditor = getPerson(s.toId);
    
    if (!debtor?.phoneNumber) {
      alert(`Please add a phone number for ${debtor?.name || 'this person'} to send a WhatsApp reminder.`);
      return;
    }

    // Clean phone number (remove non-digits)
    const cleanNumber = debtor.phoneNumber.replace(/\D/g, '');
    const text = `Hi ${debtor.name}, just a reminder that you owe ${creditor?.name} $${s.amount.toFixed(2)} for our shared subscriptions on SubSplit. Thanks!`;
    const url = `https://wa.me/${cleanNumber}?text=${encodeURIComponent(text)}`;
    
    window.open(url, '_blank');
  };

  if (settlements.length === 0) {
    return (
      <div className="bg-surface rounded-xl p-6 flex flex-col items-center justify-center text-center h-full border border-slate-700 min-h-[200px]">
        <CheckCircle2 className="w-12 h-12 text-emerald-500 mb-2" />
        <h3 className="text-lg font-semibold text-slate-200">All Settled Up!</h3>
        <p className="text-slate-400 text-sm">No pending debts found.</p>
      </div>
    );
  }

  return (
    <div className="bg-surface rounded-xl p-6 border border-slate-700 h-full flex flex-col">
      <h3 className="text-lg font-semibold text-slate-200 mb-4 flex items-center gap-2">
        <span className="relative flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
        </span>
        Pending Settlements
      </h3>
      <div className="space-y-3 overflow-y-auto pr-1 custom-scrollbar flex-1">
        {settlements.map((s, idx) => {
          const debtor = getPerson(s.fromId);
          const creditor = getPerson(s.toId);
          
          return (
            <div key={idx} className="bg-slate-800/50 p-4 rounded-lg border border-slate-700/50 hover:border-slate-600 transition-all group">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center space-x-2">
                  <span className="font-semibold text-red-400">{debtor?.name}</span>
                  <span className="text-slate-500 text-xs uppercase font-bold tracking-wider">owes</span>
                  <span className="font-semibold text-emerald-400">{creditor?.name}</span>
                </div>
                <div className="font-bold text-xl text-slate-100">
                  ${s.amount.toFixed(2)}
                </div>
              </div>
              
              <div className="flex gap-2 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity">
                <button 
                  onClick={() => handleWhatsApp(s)}
                  className="flex-1 flex items-center justify-center gap-2 px-3 py-1.5 bg-[#25D366]/10 text-[#25D366] hover:bg-[#25D366]/20 rounded-md text-xs font-medium transition-colors"
                  title="Send WhatsApp Reminder"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Remind
                </button>
                <button 
                  onClick={() => onMarkPaid(s)}
                  className="flex-1 flex items-center justify-center gap-2 px-3 py-1.5 bg-primary/10 text-primary hover:bg-primary/20 rounded-md text-xs font-medium transition-colors"
                  title="Mark as Paid"
                >
                  <Check className="w-3.5 h-3.5" />
                  Mark Paid
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};