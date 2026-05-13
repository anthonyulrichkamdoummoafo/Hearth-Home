import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { formatCurrency, cn, getMonthsElapsed } from '../lib/utils';
import { 
  Building2, 
  Users, 
  TrendingUp, 
  AlertCircle,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
  Trash2
} from 'lucide-react';

const StatCard = ({ title, value, icon: Icon, trend, trendLabel, color }: any) => (
  <div className="metric-card flex flex-col gap-4">
    <div className="flex items-center justify-between">
      <div className={cn("p-2 rounded-lg bg-white shadow-sm", color.replace('bg-', 'text-'))}>
        <Icon size={20} />
      </div>
      {trend !== undefined && (
        <span className={cn(
          "flex items-center text-[10px] font-bold uppercase tracking-tight px-2 py-1 rounded-full",
          trend > 0 ? "text-emerald-700 bg-emerald-50" : "text-[#a37e4c] bg-[#a37e4c]/10"
        )}>
          {trend > 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
          {Math.abs(trend)}%
        </span>
      )}
    </div>
    <div>
      <p className="text-[#8a8a7a] text-[10px] uppercase tracking-widest mb-1">{title}</p>
      <h3 className="text-3xl font-serif text-[#3d3d33] tracking-tight">{value}</h3>
      {trendLabel && <p className="text-xs text-[#5a5a40] mt-1 font-medium">{trendLabel}</p>}
    </div>
  </div>
);

export default function Dashboard() {
  const propertyCount = useLiveQuery(() => db.properties.count());
  const tenantCount = useLiveQuery(() => db.tenants.count());
  const tenants = useLiveQuery(() => db.tenants.toArray());
  const properties = useLiveQuery(() => db.properties.toArray());
  const payments = useLiveQuery(() => db.payments.toArray());

  const totalRevenue = payments?.filter(p => p.status === 'Fully Paid' || p.status === 'Overpaid' || p.status === 'Partially Paid').reduce((sum, p) => sum + p.amount, 0) || 0;
  const occupancyRate = properties?.length ? (properties.filter(p => p.status === 'Occupied').length / properties.length) * 100 : 0;

  const totalArrears = React.useMemo(() => {
    if (!tenants || !properties || !payments) return 0;
    return tenants.reduce((sum, tenant) => {
      const property = properties.find(p => p.id === tenant.propertyId);
      if (!property) return sum;
      
      const months = getMonthsElapsed(tenant.leaseStart);
      const totalOwed = months * property.rentAmount;
      const totalPaid = payments.filter(p => p.tenantId === tenant.id).reduce((s, p) => s + p.amount, 0);
      
      return sum + Math.max(0, totalOwed - totalPaid);
    }, 0);
  }, [tenants, properties, payments]);

  const [armedDeleteId, setArmedDeleteId] = useState<number | null>(null);

  const deletePayment = async (id: number) => {
    if (armedDeleteId === id) {
      try {
        await db.payments.delete(id);
        setArmedDeleteId(null);
      } catch (error) {
        console.error('Failed to delete transaction:', error);
      }
    } else {
      setArmedDeleteId(id);
      setTimeout(() => setArmedDeleteId(null), 3000);
    }
  };

  return (
    <div className="space-y-10">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-serif text-[#3d3d33]">Portfolio Overview</h1>
          <p className="text-[#8a8a7a] mt-1 font-medium">Monitoring {propertyCount} active properties in your local ledger.</p>
        </div>
        <div className="flex gap-3">
          <button className="btn-secondary">Export Ledger</button>
          <button className="btn-primary">+ Quick Entry</button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          title="Monthly Revenue" 
          value={formatCurrency(totalRevenue)} 
          icon={TrendingUp} 
          trend={2.4}
          trendLabel="Projected income"
          color="bg-[#5a5a40]"
        />
        <StatCard 
          title="Occupancy Rate" 
          value={`${occupancyRate.toFixed(1)}%`} 
          icon={Building2} 
          trend={0.5}
          trendLabel="Based on unit status"
          color="bg-[#5a5a40]"
        />
        <StatCard 
          title="Active Residents" 
          value={tenantCount || 0} 
          icon={Users} 
          trendLabel="Current residents"
          color="bg-[#5a5a40]"
        />
        <StatCard 
          title="Outstanding Arrears" 
          value={formatCurrency(totalArrears)} 
          icon={AlertCircle} 
          trendLabel="Total cumulative debt"
          color="bg-[#5a5a40]"
        />
      </div>

      <div className="flex flex-col lg:flex-row gap-8 min-h-[400px]">
        {/* Recent Transactions */}
        <div className="flex-[2] glass-card p-6 flex flex-col">
          <div className="flex justify-between items-center mb-6">
            <h2 className="font-serif text-xl text-[#3d3d33]">Recent Payments</h2>
            <button className="text-sm text-[#8a8a7a] underline underline-offset-4 font-medium hover:text-[#4a4a40]">View Ledger</button>
          </div>
          <div className="flex flex-col gap-4">
             {payments?.slice(0, 4).sort((a,b) => b.id! - a.id!).map((payment) => (
                 <div key={payment.id} className="flex items-center justify-between p-4 bg-[#fdfcf9] border border-[#f0efea] rounded-2xl hover:border-[#d4d3c4] transition-colors group">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-[#e0dfd5] rounded-full flex items-center justify-center font-serif text-[#5a5a40]">
                      {tenants?.find(t => t.id === payment.tenantId)?.name?.charAt(0) || '?'}
                    </div>
                    <div>
                      <p className="font-medium text-[#3d3d33]">{tenants?.find(t => t.id === payment.tenantId)?.name || 'Unknown'}</p>
                      <p className="text-xs text-[#8a8a7a]">{payment.month} — Receipt Issued</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="font-bold text-[#3d3d33]">{formatCurrency(payment.amount)}</p>
                      <p className={cn(
                        "text-[10px] font-bold uppercase tracking-widest",
                        (payment.status === 'Fully Paid' || payment.status === 'Overpaid') ? "text-emerald-600" : "text-[#a37e4c]"
                      )}>
                        {payment.status}
                      </p>
                    </div>
                    <button 
                      onClick={() => payment.id && deletePayment(payment.id)}
                      className={cn(
                        "p-2 transition-all flex items-center gap-1",
                        armedDeleteId === payment.id ? "text-rose-500 opacity-100" : "text-[#c8c7ba] hover:text-rose-500 opacity-0 group-hover:opacity-100"
                      )}
                      title="Quick Delete"
                    >
                      <Trash2 size={16} />
                      {armedDeleteId === payment.id && <span className="text-[9px] uppercase font-bold">Confirm</span>}
                    </button>
                  </div>
                </div>
              ))}
              {(!payments || payments.length === 0) && (
                <div className="py-12 text-center text-[#8a8a7a] italic text-sm">No transactions found in this ledger.</div>
              )}
          </div>
        </div>

        {/* Workload */}
        <div className="flex-1 bg-[#5a5a40] rounded-[32px] p-8 text-[#f5f5f0] flex flex-col shadow-xl shadow-[#5a5a40]/20">
          <h2 className="font-serif text-2xl mb-8">Workload Focus</h2>
          {/* ... existing workload items ... */}
          <div className="flex flex-col gap-6">
            <div className="flex gap-4 group">
              <div className="w-6 h-6 rounded border border-[#c8c7ba] flex-shrink-0 mt-0.5 flex items-center justify-center group-hover:bg-[#c8c7ba]/20 cursor-pointer"></div>
              <div>
                <p className="text-sm font-medium">Verify Rent Deposits</p>
                <p className="text-xs opacity-60 mt-1 uppercase tracking-wider font-bold">Priority: High</p>
              </div>
            </div>
          </div>
          
          <div className="mt-auto pt-8 border-t border-[#6b6b52] flex flex-col gap-4">
             <div className="flex items-center justify-between text-xs font-bold uppercase tracking-widest">
                <span className="opacity-60 text-[#c8c7ba]">Collection Progress</span>
                <span>{payments?.length ? Math.round((payments.filter(p => p.status === 'Fully Paid' || p.status === 'Overpaid').length / payments.length) * 100) : 0}%</span>
             </div>
             <div className="w-full bg-[#4a4a30] h-2 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-[#c8c7ba] rounded-full transition-all duration-700"
                  style={{ width: `${payments?.length ? (payments.filter(p => p.status === 'Fully Paid' || p.status === 'Overpaid').length / payments.length) * 100 : 0}%` }}
                />
             </div>
             <button className="w-full mt-2 bg-[#c8c7ba] text-[#5a5a40] py-3 rounded-2xl font-bold text-sm hover:bg-[#f5f5f0] transition-colors">
                Optimize Schedule
             </button>
          </div>
        </div>
      </div>
    </div>
  );
}
