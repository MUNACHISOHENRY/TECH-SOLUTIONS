import React from 'react';
import { Subscription, Person } from '../types';
import { Trash2, Users, CreditCard, CalendarClock, Pencil } from 'lucide-react';
import { getNextDueDate } from '../services/notificationService';

interface SubscriptionListProps {
  subscriptions: Subscription[];
  people: Person[];
  onRemove: (id: string) => void;
  onEdit: (sub: Subscription) => void;
}

export const SubscriptionList: React.FC<SubscriptionListProps> = ({ subscriptions, people, onRemove, onEdit }) => {
  const getPersonName = (id: string) => people.find(p => p.id === id)?.name || 'Unknown';

  const formatDate = (date: Date | null) => {
    if (!date) return '';
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  if (subscriptions.length === 0) {
    return (
        <div className="text-center py-10 text-slate-500">
            No subscriptions added yet.
        </div>
    )
  }

  return (
    <div className="space-y-4">
      {subscriptions.map((sub) => {
        const nextDue = getNextDueDate(sub);
        const isDueSoon = nextDue && (nextDue.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24) <= 3;

        return (
          <div key={sub.id} className="bg-surface border border-slate-700 rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 transition-all hover:border-slate-600 hover:shadow-lg hover:shadow-primary/5 group">
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-lg text-slate-100 flex items-center gap-2">
                  {sub.name}
                  {isDueSoon && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-500 text-[10px] uppercase font-bold tracking-wider">
                      Due Soon
                    </span>
                  )}
                </h4>
                <span className="md:hidden font-bold text-emerald-400">
                  {sub.currency} {sub.cost.toFixed(2)}<span className="text-xs text-slate-500">/{sub.billingCycle === 'yearly' ? 'yr' : 'mo'}</span>
                </span>
              </div>
              
              <div className="flex flex-wrap gap-3 mt-2 text-sm text-slate-400">
                <div className="flex items-center gap-1">
                  <CreditCard className="w-4 h-4 text-primary" />
                  <span>Paid by <span className="text-slate-300 font-medium">{getPersonName(sub.payerId)}</span></span>
                </div>
                <div className="flex items-center gap-1">
                  <Users className="w-4 h-4 text-secondary" />
                  <span>Shared by {sub.sharedBy.length} people</span>
                </div>
                {nextDue && (
                   <div className="flex items-center gap-1" title="Next Payment Date">
                    <CalendarClock className={`w-4 h-4 ${isDueSoon ? 'text-amber-500' : 'text-slate-500'}`} />
                    <span className={isDueSoon ? 'text-amber-500 font-medium' : ''}>Next: {formatDate(nextDue)}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-6 w-full md:w-auto justify-between md:justify-end">
              <div className="hidden md:block text-right">
                <div className="font-bold text-xl text-emerald-400">
                   {sub.currency} {sub.cost.toFixed(2)}
                </div>
                <div className="text-xs text-slate-500 uppercase tracking-wide">
                  {sub.billingCycle}
                </div>
              </div>
              
              <div className="flex gap-2">
                 <button 
                  onClick={() => onEdit(sub)}
                  className="p-2 text-slate-500 hover:text-indigo-400 hover:bg-indigo-500/10 rounded-full transition-colors"
                  title="Edit Subscription"
                >
                  <Pencil className="w-5 h-5" />
                </button>
                <button 
                  onClick={() => onRemove(sub.id)}
                  className="p-2 text-slate-500 hover:text-red-500 hover:bg-red-500/10 rounded-full transition-colors"
                  title="Remove Subscription"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};