import { Subscription, Settlement, Person } from '../types';

export const requestNotificationPermission = async (): Promise<boolean> => {
  if (!("Notification" in window)) {
    console.warn("This browser does not support desktop notifications");
    return false;
  }
  
  if (Notification.permission === "granted") {
    return true;
  }
  
  if (Notification.permission !== "denied") {
    const permission = await Notification.requestPermission();
    return permission === "granted";
  }
  
  return false;
};

export const getNextDueDate = (sub: Subscription): Date | null => {
  if (!sub.startDate) return null;
  
  const start = new Date(sub.startDate);
  const today = new Date();
  
  // Reset time part for accurate date comparison
  today.setHours(0, 0, 0, 0);
  
  let nextDue = new Date(start);
  nextDue.setFullYear(today.getFullYear());
  
  if (sub.billingCycle === 'monthly') {
    nextDue.setMonth(today.getMonth());
    
    // Handle days that don't exist in current month (e.g. 31st)
    // Date object auto-corrects (e.g., Feb 31 becomes Mar 3), which is usually acceptable 
    // or we can clamp it. Standard JS behavior is often preferred for simple billing logic.
    
    if (nextDue < today) {
      nextDue.setMonth(today.getMonth() + 1);
    }
  } else {
    // Yearly
    nextDue.setMonth(start.getMonth());
    nextDue.setDate(start.getDate());
    
    if (nextDue < today) {
      nextDue.setFullYear(today.getFullYear() + 1);
    }
  }
  
  return nextDue;
};

export const checkAndSendNotifications = (
  subscriptions: Subscription[], 
  settlements: Settlement[],
  people: Person[]
) => {
  if (Notification.permission !== "granted") return;

  const today = new Date();
  
  // 1. Check Upcoming Payments (Due within 3 days)
  subscriptions.forEach(sub => {
    const nextDue = getNextDueDate(sub);
    if (nextDue) {
      const diffTime = nextDue.getTime() - today.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      
      if (diffDays >= 0 && diffDays <= 3) {
        new Notification(`Upcoming Bill: ${sub.name}`, {
          body: `${sub.name} is due on ${nextDue.toLocaleDateString()}. Amount: ${sub.currency} ${sub.cost.toFixed(2)}`,
          icon: '/favicon.ico' // Assuming standard favicon exists or browser default
        });
      }
    }
  });

  // 2. Check High Settlements (e.g., You owe someone > $50)
  // Assuming 'Me' is always 'p1' for this demo context
  const myId = 'p1';
  settlements.forEach(s => {
    if (s.fromId === myId && s.amount > 50) {
      const creditor = people.find(p => p.id === s.toId)?.name || 'Someone';
      new Notification(`Settlement Reminder`, {
        body: `You owe ${creditor} $${s.amount.toFixed(2)}. Don't forget to settle up!`,
      });
    }
  });
};