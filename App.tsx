import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Sparkles, UserPlus, X, Wallet, Receipt, Phone, Bell, BellOff, Save, Pencil, Trash2, Users } from 'lucide-react';
import { Subscription, Person, SummaryData, Settlement, PaymentRecord } from './types';
import { parseSubscriptionText, suggestOptimizations } from './services/geminiService';
import { requestNotificationPermission, checkAndSendNotifications } from './services/notificationService';
import { calculateSettlements } from './services/settlementService';
import { SummaryChart } from './components/SummaryChart';
import { SettlementCard } from './components/SettlementCard';
import { SubscriptionList } from './components/SubscriptionList';
import { PaymentHistory } from './components/PaymentHistory';

// Initial Mock Data
const INITIAL_PEOPLE: Person[] = [
  { id: 'p1', name: 'Me' },
  { id: 'p2', name: 'Alice' },
  { id: 'p3', name: 'Bob' },
];

export default function App() {
  const [people, setPeople] = useState<Person[]>(INITIAL_PEOPLE);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [paymentRecords, setPaymentRecords] = useState<PaymentRecord[]>([]);
  
  // UI State
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [isAddPersonOpen, setIsAddPersonOpen] = useState(false);
  const [aiInputText, setAiInputText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [showAddSub, setShowAddSub] = useState(false);
  const [suggestion, setSuggestion] = useState<string>("");
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  
  // Edit Modal State
  const [editingSubscription, setEditingSubscription] = useState<Subscription | null>(null);

  // Manual Add Subscription State
  const [newSubName, setNewSubName] = useState('');
  const [newSubCost, setNewSubCost] = useState('');
  const [newSubPayer, setNewSubPayer] = useState('p1');
  const [newSubSharedBy, setNewSubSharedBy] = useState<string[]>(['p1']);
  const [newSubStartDate, setNewSubStartDate] = useState(new Date().toISOString().split('T')[0]);

  // Edit Subscription Form State (separate to avoid conflicts with add form)
  const [editSubName, setEditSubName] = useState('');
  const [editSubCost, setEditSubCost] = useState('');
  const [editSubPayer, setEditSubPayer] = useState('');
  const [editSubSharedBy, setEditSubSharedBy] = useState<string[]>([]);
  const [editSubStartDate, setEditSubStartDate] = useState('');

  // Add Person State
  const [newPersonName, setNewPersonName] = useState('');
  const [newPersonPhone, setNewPersonPhone] = useState('');

  // --- Effects ---

  useEffect(() => {
    // Check notification permission status on load
    if ("Notification" in window && Notification.permission === "granted") {
      setNotificationsEnabled(true);
    }
  }, []);

  // Check for notifications when subscriptions or settlements change
  useEffect(() => {
    if (notificationsEnabled) {
       // Debounce slightly to ensure state is settled or run only once per session/day ideally.
       // For this demo, we run it when data changes but wrapped in a timeout to simulate a "check".
       const timer = setTimeout(() => {
           const { settlements } = calculateData;
           checkAndSendNotifications(subscriptions, settlements, people);
       }, 2000);
       return () => clearTimeout(timer);
    }
  }, [subscriptions, paymentRecords, notificationsEnabled]);

  useEffect(() => {
    if (subscriptions.length > 0 && Math.random() > 0.7) { // Only fetch occasionally
         suggestOptimizations(subscriptions).then(setSuggestion);
    }
  }, [subscriptions.length]); 

  // --- Calculations ---

  const calculateData = useMemo(() => {
    return calculateSettlements(people, subscriptions, paymentRecords);
  }, [subscriptions, people, paymentRecords]);

  // --- Handlers ---

  const handleToggleNotifications = async () => {
    if (!notificationsEnabled) {
        const granted = await requestNotificationPermission();
        if (granted) {
            setNotificationsEnabled(true);
            new Notification("Notifications Enabled", { body: "You will now receive reminders for bills and settlements." });
        }
    } else {
        setNotificationsEnabled(false);
        // We can't actually revoke permission via API, but we stop sending them.
    }
  };

  const handleMarkAsPaid = (settlement: Settlement) => {
    const newPayment: PaymentRecord = {
      id: Date.now().toString(),
      fromId: settlement.fromId,
      toId: settlement.toId,
      amount: settlement.amount,
      date: new Date().toISOString()
    };
    setPaymentRecords([...paymentRecords, newPayment]);
  };

  const handleUndoPayment = (id: string) => {
    setPaymentRecords(paymentRecords.filter(p => p.id !== id));
  };

  const handleAiParse = async () => {
    if (!aiInputText.trim()) return;
    setIsProcessing(true);
    try {
      const extracted = await parseSubscriptionText(aiInputText, people.map(p => p.name));
      
      let updatedPeople = [...people];
      
      const newSubs: Subscription[] = extracted.map((ex, idx) => {
        // Helper to find or create person
        const getPersonId = (name: string): string => {
             // Handle "Me" or "I" specifically to point to p1 (User) if p1 is 'Me' or just the first person
             if (name.toLowerCase() === 'me' || name.toLowerCase() === 'i') {
                 return people[0].id;
             }

             const normalizedName = name.trim();
             // Check against current list including newly added ones
             let person = updatedPeople.find(p => p.name.toLowerCase() === normalizedName.toLowerCase());
             
             if (!person) {
                 const newId = `p${Date.now()}_${Math.floor(Math.random() * 1000)}`;
                 person = { id: newId, name: normalizedName };
                 updatedPeople.push(person);
             }
             return person.id;
        };

        const payerId = getPersonId(ex.payerName);
        
        // Process sharers
        let sharedIds = ex.sharedByNames.map(name => getPersonId(name));
        
        // Deduplicate
        sharedIds = Array.from(new Set(sharedIds));

        // Fallback: if list is empty, payer shares it alone
        if (sharedIds.length === 0) sharedIds = [payerId];

        return {
          id: `${Date.now()}_${idx}`,
          name: ex.name,
          cost: ex.cost,
          currency: ex.currency,
          billingCycle: ex.billingCycle,
          payerId: payerId,
          sharedBy: sharedIds,
          startDate: ex.startDate || new Date().toISOString().split('T')[0] 
        };
      });

      setPeople(updatedPeople);
      setSubscriptions(prev => [...prev, ...newSubs]);
      setAiInputText('');
      setIsAiModalOpen(false);
      
      const newPeopleCount = updatedPeople.length - people.length;
      if (newPeopleCount > 0 && notificationsEnabled) {
          new Notification("New People Added", { body: `AI detected and added ${newPeopleCount} new people to your group.` });
      }

    } catch (err: any) {
      alert(err.message || "Failed to parse. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubName || !newSubCost) return;

    const newSub: Subscription = {
      id: Date.now().toString(),
      name: newSubName,
      cost: parseFloat(newSubCost),
      currency: 'USD',
      billingCycle: 'monthly',
      payerId: newSubPayer,
      sharedBy: newSubSharedBy,
      startDate: newSubStartDate
    };

    setSubscriptions([...subscriptions, newSub]);
    setShowAddSub(false);
    setNewSubName('');
    setNewSubCost('');
    setNewSubSharedBy(['p1']);
    setNewSubStartDate(new Date().toISOString().split('T')[0]);
  };

  const toggleSharePerson = (personId: string, isEditMode: boolean = false) => {
    if (isEditMode) {
      if (editSubSharedBy.includes(personId)) {
        if (editSubSharedBy.length > 1) { 
          setEditSubSharedBy(editSubSharedBy.filter(id => id !== personId));
        }
      } else {
        setEditSubSharedBy([...editSubSharedBy, personId]);
      }
    } else {
      // Add mode
      if (newSubSharedBy.includes(personId)) {
        if (newSubSharedBy.length > 1) { 
          setNewSubSharedBy(newSubSharedBy.filter(id => id !== personId));
        }
      } else {
        setNewSubSharedBy([...newSubSharedBy, personId]);
      }
    }
  };

  const removeSubscription = (id: string) => {
    setSubscriptions(subscriptions.filter(s => s.id !== id));
  };

  const handleRemovePerson = (id: string) => {
    if (id === 'p1') {
      alert("You cannot remove yourself!");
      return;
    }

    // Check if they are the payer for any subscription
    const payingFor = subscriptions.find(s => s.payerId === id);
    if (payingFor) {
      alert(`Cannot remove ${people.find(p => p.id === id)?.name} because they pay for '${payingFor.name}'. Please reassign the payer first.`);
      return;
    }

    if (confirm(`Are you sure you want to remove ${people.find(p => p.id === id)?.name}?`)) {
      setPeople(prev => prev.filter(p => p.id !== id));
      
      // Remove from shared lists in subscriptions
      setSubscriptions(prev => prev.map(sub => ({
        ...sub,
        sharedBy: sub.sharedBy.filter(sharedId => sharedId !== id)
      })));

      // Clean up local form states if they were selected
      setNewSubSharedBy(prev => prev.filter(pid => pid !== id));
      setEditSubSharedBy(prev => prev.filter(pid => pid !== id));
      
      if (newSubPayer === id) setNewSubPayer('p1');
      if (editSubPayer === id) setEditSubPayer('p1');
    }
  };

  const handleEditSubscription = (sub: Subscription) => {
    setEditingSubscription(sub);
    setEditSubName(sub.name);
    setEditSubCost(sub.cost.toString());
    setEditSubPayer(sub.payerId);
    setEditSubSharedBy(sub.sharedBy);
    setEditSubStartDate(sub.startDate || new Date().toISOString().split('T')[0]);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSubscription || !editSubName || !editSubCost) return;

    setSubscriptions(prev => prev.map(sub => {
      if (sub.id === editingSubscription.id) {
        return {
          ...sub,
          name: editSubName,
          cost: parseFloat(editSubCost),
          payerId: editSubPayer,
          sharedBy: editSubSharedBy,
          startDate: editSubStartDate
        };
      }
      return sub;
    }));

    setEditingSubscription(null);
  };

  const handleAddPersonSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPersonName.trim()) return;
    
    setPeople([...people, { 
      id: `p${Date.now()}`, 
      name: newPersonName,
      phoneNumber: newPersonPhone 
    }]);
    setNewPersonName('');
    setNewPersonPhone('');
    setIsAddPersonOpen(false);
  };
  
  return (
    <div className="min-h-screen bg-background text-slate-100 p-4 pb-20 md:p-8 font-sans">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              SubSplit
            </h1>
            <p className="text-slate-400">Manage shared expenses effortlessly.</p>
          </div>
          <div className="flex gap-3 flex-wrap">
            <button 
              type="button"
              onClick={handleToggleNotifications}
              className={`p-2 rounded-lg transition-colors border ${notificationsEnabled ? 'bg-primary/20 border-primary text-primary' : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'}`}
              title={notificationsEnabled ? "Notifications Enabled" : "Enable Notifications"}
            >
                {notificationsEnabled ? <Bell className="w-5 h-5" /> : <BellOff className="w-5 h-5" />}
            </button>
            <button 
              type="button"
              onClick={() => setIsAddPersonOpen(true)}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg flex items-center gap-2 text-sm font-medium transition-colors border border-slate-700"
            >
              <Users className="w-4 h-4" />
              Manage People
            </button>
            <button 
              type="button"
              onClick={() => {
                setIsAiModalOpen(true);
              }}
              className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white rounded-lg flex items-center gap-2 text-sm font-bold shadow-lg shadow-indigo-500/20 transition-all transform hover:scale-105"
            >
              <Sparkles className="w-4 h-4" />
              AI Smart Add
            </button>
          </div>
        </header>

        {/* AI Suggestion Banner */}
        {suggestion && (
            <div className="bg-indigo-900/30 border border-indigo-500/30 p-4 rounded-lg flex items-start gap-3">
                <Sparkles className="w-5 h-5 text-indigo-400 mt-0.5 flex-shrink-0" />
                <div>
                    <h4 className="font-semibold text-indigo-300 text-sm">Smart Suggestion</h4>
                    <p className="text-indigo-100 text-sm">{suggestion}</p>
                </div>
                <button onClick={() => setSuggestion("")} className="ml-auto text-indigo-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
        )}

        {/* Top Grid: Overview & Settlements */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Chart Card */}
          <div className="md:col-span-2 bg-surface rounded-xl p-6 border border-slate-700">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Wallet className="w-5 h-5 text-primary" />
              Monthly Cost Distribution
            </h3>
            <SummaryChart data={calculateData.summary} people={people} />
          </div>

          {/* Settlements Card */}
          <div className="md:col-span-1 h-full">
            <SettlementCard 
              settlements={calculateData.settlements} 
              people={people} 
              onMarkPaid={handleMarkAsPaid}
            />
          </div>
        </div>

        {/* Subscriptions Section */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Receipt className="w-5 h-5 text-secondary" />
              Active Subscriptions
            </h2>
            <button 
              type="button"
              onClick={() => setShowAddSub(!showAddSub)}
              className="text-sm text-primary hover:text-primary/80 font-medium flex items-center gap-1"
            >
              <Plus className="w-4 h-4" />
              Manual Add
            </button>
          </div>

          {/* Manual Add Form */}
          {showAddSub && (
            <form onSubmit={handleManualAdd} className="bg-surface border border-slate-700 p-6 rounded-xl mb-6 animate-in fade-in slide-in-from-top-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
                <div className="col-span-1 md:col-span-2">
                  <label className="block text-xs text-slate-400 mb-1">Service Name</label>
                  <input 
                    type="text" 
                    placeholder="e.g. Netflix Premium"
                    value={newSubName}
                    onChange={e => setNewSubName(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary focus:border-transparent outline-none text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Cost (Monthly)</label>
                  <input 
                    type="number" 
                    placeholder="0.00"
                    step="0.01"
                    value={newSubCost}
                    onChange={e => setNewSubCost(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary focus:border-transparent outline-none text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Start Date</label>
                  <input 
                    type="date"
                    value={newSubStartDate}
                    onChange={e => setNewSubStartDate(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary focus:border-transparent outline-none text-white"
                  />
                </div>
              </div>

              <div className="mb-4">
                <label className="block text-xs text-slate-400 mb-1">Payer</label>
                <select 
                  value={newSubPayer}
                  onChange={e => setNewSubPayer(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary focus:border-transparent outline-none text-white"
                >
                  {people.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              <div className="mb-6">
                <div className="flex items-center justify-between mb-2">
                   <label className="block text-xs text-slate-400">Split Between</label>
                   <button
                     type="button"
                     onClick={() => setIsAddPersonOpen(true)}
                     className="text-xs text-primary hover:underline flex items-center gap-1"
                   >
                     <UserPlus className="w-3 h-3" /> Manage People
                   </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {people.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggleSharePerson(p.id, false)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                        newSubSharedBy.includes(p.id) 
                          ? 'bg-primary/20 border-primary text-primary' 
                          : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-600'
                      }`}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
              
              <div className="flex justify-end gap-3">
                <button 
                  type="button" 
                  onClick={() => setShowAddSub(false)}
                  className="px-4 py-2 text-sm text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="px-4 py-2 bg-primary hover:bg-primary/90 text-white rounded-lg text-sm font-semibold"
                >
                  Add Subscription
                </button>
              </div>
            </form>
          )}

          <SubscriptionList 
            subscriptions={subscriptions} 
            people={people} 
            onRemove={removeSubscription} 
            onEdit={handleEditSubscription}
          />
        </section>

        {/* Payment History */}
        <PaymentHistory 
          payments={paymentRecords} 
          people={people} 
          onUndo={handleUndoPayment} 
        />
      </div>

      {/* AI Modal */}
      {isAiModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-surface border border-slate-700 w-full max-w-lg rounded-2xl p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-indigo-400" />
                AI Smart Import
              </h2>
              <button onClick={() => setIsAiModalOpen(false)} className="text-slate-500 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <p className="text-slate-400 text-sm mb-4">
              Paste a natural text description of your bills. 
              <br/>Example: <em>"I pay $15 for Netflix shared with Alice, Bob pays $10 for Spotify."</em>
            </p>
            
            <textarea
              value={aiInputText}
              onChange={(e) => setAiInputText(e.target.value)}
              placeholder="Describe your subscriptions..."
              className="w-full h-32 bg-slate-900 border border-slate-700 rounded-lg p-3 text-white mb-4 focus:ring-2 focus:ring-indigo-500 outline-none resize-none"
            />
            
            <div className="flex justify-end gap-3">
              <button 
                onClick={() => setIsAiModalOpen(false)}
                className="px-4 py-2 text-slate-400 hover:text-white text-sm"
              >
                Cancel
              </button>
              <button 
                onClick={handleAiParse}
                disabled={isProcessing || !aiInputText.trim()}
                className="px-5 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white rounded-lg text-sm font-semibold flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isProcessing ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Parse & Add
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Subscription Modal */}
      {editingSubscription && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-surface border border-slate-700 w-full max-w-2xl rounded-2xl p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <Pencil className="w-5 h-5 text-indigo-400" />
                Edit Subscription
              </h2>
              <button onClick={() => setEditingSubscription(null)} className="text-slate-500 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleSaveEdit}>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                <div className="col-span-1 md:col-span-2">
                  <label className="block text-xs text-slate-400 mb-1">Service Name</label>
                  <input 
                    type="text" 
                    placeholder="e.g. Netflix Premium"
                    value={editSubName}
                    onChange={e => setEditSubName(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-indigo-500 outline-none text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Cost</label>
                  <input 
                    type="number" 
                    placeholder="0.00"
                    step="0.01"
                    value={editSubCost}
                    onChange={e => setEditSubCost(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-indigo-500 outline-none text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Start Date</label>
                  <input 
                    type="date"
                    value={editSubStartDate}
                    onChange={e => setEditSubStartDate(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-indigo-500 outline-none text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Payer</label>
                  <select 
                    value={editSubPayer}
                    onChange={e => setEditSubPayer(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-indigo-500 outline-none text-white"
                  >
                    {people.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mb-6">
                <label className="block text-xs text-slate-400 mb-2">Split Between</label>
                <div className="flex flex-wrap gap-2">
                  {people.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggleSharePerson(p.id, true)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                        editSubSharedBy.includes(p.id) 
                          ? 'bg-indigo-500/20 border-indigo-500 text-indigo-400' 
                          : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-600'
                      }`}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
              
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                <button 
                  type="button" 
                  onClick={() => setEditingSubscription(null)}
                  className="px-4 py-2 text-slate-400 hover:text-white text-sm"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-semibold flex items-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Person Modal */}
      {isAddPersonOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-surface border border-slate-700 w-full max-w-md rounded-2xl p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <Users className="w-5 h-5 text-emerald-400" />
                Manage People
              </h2>
              <button onClick={() => setIsAddPersonOpen(false)} className="text-slate-500 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleAddPersonSubmit}>
              <div className="space-y-4 mb-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Name</label>
                  <input
                    type="text"
                    required
                    value={newPersonName}
                    onChange={(e) => setNewPersonName(e.target.value)}
                    placeholder="e.g., Alice"
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-emerald-500 outline-none text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Phone Number (Optional)</label>
                  <div className="relative">
                    <Phone className="w-4 h-4 absolute left-3 top-3 text-slate-500" />
                    <input
                      type="tel"
                      value={newPersonPhone}
                      onChange={(e) => setNewPersonPhone(e.target.value)}
                      placeholder="e.g., 15551234567"
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-10 p-2.5 text-sm focus:ring-2 focus:ring-emerald-500 outline-none text-white"
                    />
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1">Required for WhatsApp reminders. Use international format (e.g. 1555...)</p>
                </div>
              </div>
              
              <div className="flex justify-end gap-3 pb-4">
                <button 
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-sm font-semibold flex items-center gap-2"
                >
                  <UserPlus className="w-4 h-4" />
                  Add Person
                </button>
              </div>
            </form>

            <div className="mt-4 border-t border-slate-700 pt-4">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Current Group</h3>
                <div className="space-y-2 max-h-40 overflow-y-auto custom-scrollbar">
                    {people.map(person => (
                        <div key={person.id} className="flex items-center justify-between bg-slate-800/50 p-2.5 rounded-lg border border-slate-700/50">
                            <span className="text-sm text-slate-200">{person.name}</span>
                            {person.id !== 'p1' ? (
                                <button
                                    type="button"
                                    onClick={() => handleRemovePerson(person.id)}
                                    className="text-slate-500 hover:text-red-400 p-1 rounded hover:bg-red-400/10 transition-colors"
                                    title="Remove Person"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            ) : (
                                <span className="text-xs text-slate-500 italic px-2">Owner</span>
                            )}
                        </div>
                    ))}
                </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}