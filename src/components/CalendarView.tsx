import React, { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { cn, formatCurrency, getMonthsElapsed } from '../lib/utils';

interface CalendarEvent {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  type: 'payment' | 'late' | 'relance' | 'tenant' | 'monthly';
  status?: string;
  subtitle?: string;
  amount?: number;
}

export default function CalendarView() {
  const [currentDate, setCurrentDate] = useState(new Date()); 
  
  const tenants = useLiveQuery(() => db.tenants.toArray());
  const properties = useLiveQuery(() => db.properties.toArray());
  const payments = useLiveQuery(() => db.payments.toArray());

  const daysOfWeek = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

  const monthYearLabel = currentDate.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const formattedLabel = monthYearLabel.charAt(0).toUpperCase() + monthYearLabel.slice(1);

  // Derive Events from DB
  const dynamicEvents = useMemo(() => {
    if (!tenants || !properties || !payments) return [];
    
    const events: CalendarEvent[] = [];

    // 1. Payment Events
    payments.forEach(p => {
      const tenant = tenants.find(t => t.id === p.tenantId);
      if (p.date) {
        events.push({
          id: `pay-${p.id}`,
          date: p.date,
          title: `Loyer — ${tenant?.name || 'Inconnu'}`,
          type: 'payment',
          subtitle: p.status,
          amount: p.amount
        });
      }
    });

    // 2. Tenant Events (Lease Start/End)
    tenants.forEach(t => {
      if (t.leaseStart) {
        events.push({
          id: `start-${t.id}`,
          date: t.leaseStart,
          title: `Arrivée — ${t.name}`,
          type: 'tenant',
          status: 'Confirmé',
          subtitle: 'Début du bail'
        });
      }
      if (t.leaseEnd) {
        events.push({
          id: `end-${t.id}`,
          date: t.leaseEnd,
          title: `Départ — ${t.name}`,
          type: 'tenant',
          status: 'Planifié',
          subtitle: 'Fin du bail'
        });
      }
    });

    // 3. Automated System Reminders (Synthesized)
    // For every month, add a monthly balance reminder on the 1st and closing on the last day
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    
    events.push({
      id: `sys-start-${year}-${month}`,
      date: `${year}-${String(month + 1).padStart(2, '0')}-01`,
      title: 'Ouverture du mois',
      type: 'monthly',
      subtitle: 'Vérification des loyers'
    });

    const lastDay = new Date(year, month + 1, 0).getDate();
    events.push({
      id: `sys-end-${year}-${month}`,
      date: `${year}-${String(month + 1).padStart(2, '0')}-${lastDay}`,
      title: 'Clôture mensuelle',
      type: 'monthly',
      subtitle: 'Bilan de trésorerie'
    });

    // 4. Arrears/Late Alerts (Simple logic: if current day > 5 and no payment for this month)
    const monthName = currentDate.toLocaleDateString('en-US', { month: 'long' });
    tenants.forEach(t => {
      const tenantPayments = payments.filter(p => p.tenantId === t.id && p.month === monthName);
      const totalPaid = tenantPayments.reduce((sum, p) => sum + p.amount, 0);
      const property = properties.find(p => p.id === t.propertyId);
      
      if (property && totalPaid < property.rentAmount) {
        // Find if this tenant has arrears broadly
        const monthsElapsed = getMonthsElapsed(t.leaseStart);
        const totalOwed = monthsElapsed * property.rentAmount;
        const totalPaidAllTime = payments.filter(p => p.tenantId === t.id).reduce((s, p) => s + p.amount, 0);
        
        if (totalOwed > totalPaidAllTime) {
            // Add a "Late" alert on the 5th of the currently viewed month if it's in the past or current
            const lateDate = `${year}-${String(month + 1).padStart(2, '0')}-05`;
            events.push({
                id: `late-${t.id}-${year}-${month}`,
                date: lateDate,
                title: `Retard — ${t.name}`,
                type: 'late',
                status: 'En retard',
                subtitle: `Arriérés: ${formatCurrency(totalOwed - totalPaidAllTime)}`
            });
        }
      }
    });

    return events;
  }, [tenants, properties, payments, currentDate]);

  // Metrics for the viewed month
  const metrics = useMemo(() => {
    if (!tenants || !properties || !payments) return { expected: 0, paid: 0, pending: 0, late: 0 };
    
    const monthName = currentDate.toLocaleDateString('en-US', { month: 'long' });
    const currentMonthTenants = tenants.filter(t => {
        const leaseStart = new Date(t.leaseStart);
        const viewMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
        return leaseStart <= new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);
    });

    let expected = 0;
    let paidCount = 0;
    let pendingCount = 0;
    let lateCount = 0;

    currentMonthTenants.forEach(t => {
        const property = properties.find(p => p.id === t.propertyId);
        if (!property) return;
        
        expected += property.rentAmount;
        
        const monthPayments = payments.filter(p => p.tenantId === t.id && p.month === monthName);
        const paidForMonth = monthPayments.reduce((sum, p) => sum + p.amount, 0);

        if (paidForMonth >= property.rentAmount) {
            paidCount++;
        } else if (paidForMonth > 0) {
            pendingCount++;
            lateCount++;
        } else {
            lateCount++;
        }
    });

    return { expected, paid: paidCount, pending: pendingCount, late: lateCount };
  }, [tenants, properties, payments, currentDate]);

  const upcomingEvents = useMemo(() => {
    if (!dynamicEvents) return [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    return dynamicEvents
        .filter(e => new Date(e.date) >= today)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 5);
  }, [dynamicEvents]);

  const getDaysInMonth = (year: number, month: number) => {
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    
    let firstDayOfWeek = firstDay.getDay();
    firstDayOfWeek = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1;

    const days = [];
    
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      days.push({
        day: prevMonthLastDay - i,
        month: month - 1,
        year: year,
        isCurrentMonth: false,
      });
    }

    for (let i = 1; i <= lastDay.getDate(); i++) {
      days.push({
        day: i,
        month: month,
        year: year,
        isCurrentMonth: true,
      });
    }

    const remainingSlots = 42 - days.length;
    for (let i = 1; i <= remainingSlots; i++) {
      days.push({
        day: i,
        month: month + 1,
        year: year,
        isCurrentMonth: false,
      });
    }

    return days;
  };

  const monthDays = getDaysInMonth(currentDate.getFullYear(), currentDate.getMonth());

  const navigateMonth = (direction: number) => {
    const newDate = new Date(currentDate.getFullYear(), currentDate.getMonth() + direction, 1);
    setCurrentDate(newDate);
  };

  const isToday = (day: number, month: number, year: number) => {
    const today = new Date();
    return day === today.getDate() && month === today.getMonth() && year === today.getFullYear();
  };

  const getEventsForDay = (day: number, month: number, year: number) => {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return dynamicEvents.filter(e => e.date === dateStr);
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-calendar-bg-secondary p-6 rounded-[12px] border border-calendar-border-secondary">
          <p className="text-[12px] font-medium text-calendar-text-tertiary">Loyers attendus</p>
          <p className="text-[20px] font-bold text-calendar-text-primary mt-1">{formatCurrency(metrics.expected)}</p>
        </div>
        <div className="bg-calendar-bg-secondary p-6 rounded-[12px] border border-calendar-border-secondary">
          <p className="text-[12px] font-medium text-calendar-text-tertiary">Payés</p>
          <p className="text-[20px] font-bold text-calendar-text-success mt-1">{metrics.paid}</p>
        </div>
        <div className="bg-calendar-bg-secondary p-6 rounded-[12px] border border-calendar-border-secondary">
          <p className="text-[12px] font-medium text-calendar-text-tertiary">Partiels</p>
          <p className="text-[20px] font-bold text-calendar-text-warning mt-1">{metrics.pending}</p>
        </div>
        <div className="bg-calendar-bg-secondary p-6 rounded-[12px] border border-calendar-border-secondary">
          <p className="text-[12px] font-medium text-calendar-text-tertiary">Incomplets</p>
          <p className="text-[20px] font-bold text-calendar-text-danger mt-1">{metrics.late}</p>
        </div>
      </div>

      {/* Calendar Header */}
      <div className="bg-calendar-bg-primary p-8 rounded-[12px] border border-calendar-border-secondary">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <button 
                onClick={() => navigateMonth(-1)}
                className="p-2 border border-calendar-border-secondary rounded-[8px] hover:bg-calendar-bg-secondary transition-colors"
              >
                <ChevronLeft size={20} />
              </button>
              <h2 className="text-xl font-serif text-calendar-text-primary min-w-[140px] text-center">{formattedLabel}</h2>
              <button 
                onClick={() => navigateMonth(1)}
                className="p-2 border border-calendar-border-secondary rounded-[8px] hover:bg-calendar-bg-secondary transition-colors"
              >
                <ChevronRight size={20} />
              </button>
            </div>
            <button 
                onClick={() => setCurrentDate(new Date())}
                className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-calendar-text-tertiary hover:text-calendar-text-primary border border-calendar-border-tertiary rounded-lg transition-colors"
            >
                Aujourd'hui
            </button>
          </div>
          <div className="flex items-center gap-4 text-[13px] font-medium text-calendar-text-tertiary overflow-x-auto pb-2 md:pb-0">
            <div className="flex items-center gap-2 whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-ev-payment-text"></span>
              <span>Paiement</span>
            </div>
            <div className="flex items-center gap-2 whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-ev-late-text"></span>
              <span>Retard</span>
            </div>
            <div className="flex items-center gap-2 whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-ev-relance-text"></span>
              <span>Relance</span>
            </div>
            <div className="flex items-center gap-2 whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-ev-tenant-text"></span>
              <span>Locataire</span>
            </div>
            <div className="flex items-center gap-2 whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-ev-monthly-text"></span>
              <span>Mensuel</span>
            </div>
          </div>
        </div>

        {/* Days of week */}
        <div className="grid grid-cols-7 border border-calendar-border-tertiary rounded-t-[8px] bg-calendar-bg-secondary">
          {daysOfWeek.map(day => (
            <div key={day} className="py-4 text-center text-[12px] font-bold uppercase tracking-widest text-calendar-text-tertiary border-r border-calendar-border-tertiary last:border-r-0">
              {day}
            </div>
          ))}
        </div>

        {/* Calendar Grid */}
        <div className="grid grid-cols-7 border-l border-b border-calendar-border-tertiary">
          {monthDays.map((dayObj, idx) => {
            const events = getEventsForDay(dayObj.day, dayObj.month, dayObj.year);
            const today = isToday(dayObj.day, dayObj.month, dayObj.year);

            return (
              <div 
                key={idx} 
                className={cn(
                  "min-h-[140px] p-2 border-r border-t border-calendar-border-tertiary transition-colors hover:bg-calendar-bg-secondary/20",
                  !dayObj.isCurrentMonth ? "bg-calendar-bg-secondary/50" : "bg-calendar-bg-primary",
                  today && "bg-calendar-bg-info border-calendar-text-info/30"
                )}
              >
                <div className="flex justify-between items-start mb-2">
                  <span className={cn(
                    "text-[15px] font-medium",
                    !dayObj.isCurrentMonth ? "text-calendar-text-tertiary/60" : "text-calendar-text-secondary",
                    today && "text-calendar-text-info font-bold"
                  )}>
                    {dayObj.day}
                  </span>
                  {today && (
                    <div className="w-2 h-2 rounded-full bg-calendar-text-info" />
                  )}
                </div>
                
                <div className="space-y-1">
                  {events.slice(0, 2).map(event => (
                    <div 
                      key={event.id}
                      className={cn(
                        "px-2 py-1 rounded-[4px] text-[11px] font-medium leading-tight truncate cursor-default",
                        event.type === 'payment' && "bg-ev-payment text-ev-payment-text",
                        event.type === 'late' && "bg-ev-late text-ev-late-text",
                        event.type === 'relance' && "bg-ev-relance text-ev-relance-text",
                        event.type === 'tenant' && "bg-ev-tenant text-ev-tenant-text",
                        event.type === 'monthly' && "bg-ev-monthly text-ev-monthly-text"
                      )}
                      title={`${event.title}${event.subtitle ? ` - ${event.subtitle}` : ''}`}
                    >
                      {event.title}
                    </div>
                  ))}
                  {events.length > 2 && (
                    <div className="text-[10px] text-calendar-text-tertiary pl-2 font-medium">
                      +{events.length - 2} autres
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Upcoming Events Panel */}
      <div className="space-y-4">
        <h3 className="text-[14px] font-bold uppercase tracking-widest text-calendar-text-tertiary">Prochains Événements</h3>
        <div className="space-y-3">
          {upcomingEvents.length > 0 ? upcomingEvents.map((event) => (
            <div key={event.id} className="bg-calendar-bg-primary p-5 rounded-[12px] border border-calendar-border-secondary flex items-center justify-between hover:border-calendar-text-tertiary/50 transition-colors group">
              <div className="flex items-center gap-6">
                <span className="text-[14px] font-medium text-calendar-text-tertiary min-w-[60px]">
                    {new Date(event.date).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}
                </span>
                <div className="flex items-center gap-4">
                  <div className={cn(
                    "w-2.5 h-2.5 rounded-full",
                    event.type === 'payment' && "bg-calendar-text-success",
                    event.type === 'late' && "bg-calendar-text-danger",
                    event.type === 'relance' && "bg-calendar-text-warning",
                    event.type === 'tenant' && "bg-calendar-text-info",
                    event.type === 'monthly' && "bg-calendar-text-success"
                  )} />
                  <div>
                    <h4 className="text-[15px] font-bold text-calendar-text-primary">{event.title}</h4>
                    <p className="text-[13px] text-calendar-text-tertiary">{event.subtitle}</p>
                  </div>
                </div>
              </div>
              <span className={cn(
                "px-4 py-1.5 rounded-[8px] text-[11px] font-bold uppercase tracking-widest border transition-all",
                event.type === 'late' && "bg-calendar-text-danger/10 border-calendar-text-danger/20 text-calendar-text-danger",
                event.type === 'relance' && "bg-calendar-text-warning/10 border-calendar-text-warning/20 text-calendar-text-warning",
                event.type === 'payment' && "bg-calendar-text-success/10 border-calendar-text-success/20 text-calendar-text-success",
                (event.type === 'tenant' || event.type === 'monthly') && "bg-calendar-bg-secondary border-calendar-border-secondary text-calendar-text-tertiary"
              )}>
                {event.status || event.type}
              </span>
            </div>
          )) : (
            <div className="p-12 text-center bg-calendar-bg-secondary rounded-xl border border-dashed border-calendar-border-secondary">
                <p className="font-serif text-lg text-calendar-text-tertiary italic">Aucun événement à venir dans le ledger.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
