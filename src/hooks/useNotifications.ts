import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { getMonthsElapsed } from '../lib/utils';
import { AlertCircle, Calendar, UserPlus, CreditCard } from 'lucide-react';

export interface Notification {
  id: string;
  title: string;
  description: string;
  type: 'alert' | 'info' | 'success' | 'warning';
  date: Date;
  icon: any;
}

export function useNotifications() {
  const tenants = useLiveQuery(() => db.tenants.toArray());
  const properties = useLiveQuery(() => db.properties.toArray());
  const payments = useLiveQuery(() => db.payments.toArray());

  if (!tenants || !properties || !payments) return [];

  const notifications: Notification[] = [];
  const today = new Date();

  // 1. Payment Deadlines & Debt Reminders
  const currentMonth = today.toLocaleDateString('en-US', { month: 'long' });
  const dayOfMonth = today.getDate();

  tenants.forEach(tenant => {
    const property = properties.find(p => p.id === tenant.propertyId);
    if (!property) return;

    const monthPayments = payments.filter(p => p.tenantId === tenant.id && p.month === currentMonth);
    const paidThisMonth = monthPayments.reduce((sum, p) => sum + p.amount, 0);

    // Deadline Reminder (1st to 5th of current month)
    if (dayOfMonth <= 5 && paidThisMonth < property.rentAmount) {
      notifications.push({
        id: `deadline-${tenant.id}-${currentMonth}`,
        title: 'Échéance Imminente',
        description: `Le loyer de ${tenant.name} (${property.rentAmount.toLocaleString()} XAF) est attendu pour le 05 ${currentMonth}.`,
        type: 'warning',
        date: new Date(today.getFullYear(), today.getMonth(), 5),
        icon: Calendar
      });
    }

    // Debt Reminder (Total arrears check)
    const monthsElapsed = getMonthsElapsed(tenant.leaseStart);
    const totalOwed = monthsElapsed * property.rentAmount;
    const totalPaid = payments.filter(p => p.tenantId === tenant.id).reduce((sum, p) => sum + p.amount, 0);
    const balance = totalOwed - totalPaid;

    if (balance > 0) {
      const isSignificant = balance >= property.rentAmount;
      notifications.push({
        id: `arrears-${tenant.id}`,
        title: isSignificant ? 'Rappel de Dette Critique' : 'Rappel de Solde',
        description: `${tenant.name} a un reliquat de ${balance.toLocaleString()} XAF à régulariser au plus vite.`,
        type: isSignificant ? 'alert' : 'warning',
        date: new Date(),
        icon: AlertCircle
      });
    }
  });

  // 2. Check for upcoming lease ends (within 30 days)
  const thirtyDaysFromNow = new Date();
  thirtyDaysFromNow.setDate(today.getDate() + 30);

  tenants.forEach(tenant => {
    if (tenant.leaseEnd) {
      const leaseEnd = new Date(tenant.leaseEnd);
      if (leaseEnd > today && leaseEnd <= thirtyDaysFromNow) {
        notifications.push({
          id: `lease-end-${tenant.id}`,
          title: 'Fin de bail proche',
          description: `Le bail de ${tenant.name} se termine le ${leaseEnd.toLocaleDateString('fr-FR')}.`,
          type: 'warning',
          date: leaseEnd,
          icon: Calendar
        });
      }
    }
  });

  // 3. Recent tenant arrivals (last 7 days)
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(today.getDate() - 7);

  tenants.forEach(tenant => {
    const leaseStart = new Date(tenant.leaseStart);
    if (leaseStart >= sevenDaysAgo && leaseStart <= today) {
      notifications.push({
        id: `new-tenant-${tenant.id}`,
        title: 'Nouveau résident',
        description: `${tenant.name} vient d'intégrer son nouveau logement.`,
        type: 'success',
        date: leaseStart,
        icon: UserPlus
      });
    }
  });

  // 4. Recent major payments (last 3 days)
  const threeDaysAgo = new Date();
  threeDaysAgo.setDate(today.getDate() - 3);

  payments.forEach(payment => {
    const paymentDate = new Date(payment.date);
    if (paymentDate >= threeDaysAgo && paymentDate <= today) {
      const tenant = tenants.find(t => t.id === payment.tenantId);
      notifications.push({
        id: `payment-${payment.id}`,
        title: 'Paiement reçu',
        description: `${tenant?.name || 'Un résident'} a payé ${payment.amount.toLocaleString()} XAF.`,
        type: 'success',
        date: paymentDate,
        icon: CreditCard
      });
    }
  });

  return notifications.sort((a, b) => b.date.getTime() - a.date.getTime());
}
