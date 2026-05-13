import React, { useState, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Payment, type Tenant, type Property } from '@/db';
import { Plus, Printer, Calendar, User, Search, CheckCircle, AlertCircle, Clock, Home, ArrowRight, Trash2 } from 'lucide-react';
import { cn, formatCurrency, getMonthsElapsed } from '@/lib/utils';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export default function PaymentView() {
  const payments = useLiveQuery(() => db.payments.toArray());
  const tenants = useLiveQuery(() => db.tenants.toArray());
  const properties = useLiveQuery(() => db.properties.toArray());
  const [isAdding, setIsAdding] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<Payment | null>(null);
  const [filter, setFilter] = useState<'All' | 'Paid' | 'Pending'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  
  const [newPayment, setNewPayment] = useState({
    tenantId: 0,
    amount: 0,
    month: MONTHS[new Date().getMonth()],
    date: new Date().toISOString().split('T')[0]
  });

  // Intelligent context
  const selectedTenant = useMemo(() => tenants?.find(t => t.id === newPayment.tenantId), [tenants, newPayment.tenantId]);
  const assignedProperty = useMemo(() => properties?.find(p => p.id === selectedTenant?.propertyId), [properties, selectedTenant]);
  
  const tenantHistory = useMemo(() => 
    payments?.filter(p => p.tenantId === newPayment.tenantId).sort((a, b) => b.id! - a.id!) || []
  , [payments, newPayment.tenantId]);

  const totalPaid = useMemo(() => 
    tenantHistory.reduce((sum, p) => sum + p.amount, 0)
  , [tenantHistory]);

  const totalOwedSinceStart = useMemo(() => {
    if (!selectedTenant || !assignedProperty) return 0;
    const months = getMonthsElapsed(selectedTenant.leaseStart);
    return months * assignedProperty.rentAmount;
  }, [selectedTenant, assignedProperty]);

  const overallArrears = Math.max(0, totalOwedSinceStart - totalPaid);

  const monthOutstanding = useMemo(() => {
    if (!assignedProperty) return 0;
    const monthPayments = tenantHistory.filter(p => p.month === newPayment.month);
    const paidForMonth = monthPayments.reduce((sum, p) => sum + p.amount, 0);
    return Math.max(0, assignedProperty.rentAmount - paidForMonth);
  }, [assignedProperty, tenantHistory, newPayment.month]);

  const filteredPayments = useMemo(() => {
    if (!payments) return [];
    let items = [...payments];
    
    if (filter === 'Paid') items = items.filter(p => p.status === 'Fully Paid' || p.status === 'Overpaid');
    if (filter === 'Pending') items = items.filter(p => p.status === 'Partially Paid' || p.status === 'Unpaid');
    
    if (searchQuery) {
        const query = searchQuery.toLowerCase();
        items = items.filter(p => {
            const tenant = tenants?.find(t => t.id === p.tenantId);
            return tenant?.name.toLowerCase().includes(query) || p.month.toLowerCase().includes(query);
        });
    }
    
    return items.sort((a, b) => b.id! - a.id!);
  }, [payments, filter, searchQuery, tenants]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPayment.tenantId) return alert('Please select a resident');
    if (newPayment.amount <= 0) return alert('Payment amount must be greater than zero');
    if (!assignedProperty) return alert('System error: Property context missing');
    
    const rentAmount = assignedProperty.rentAmount;
    const totalPaidForMonth = tenantHistory
      .filter(p => p.month === newPayment.month)
      .reduce((sum, p) => sum + p.amount, 0) + newPayment.amount;
    
    // Status Logic
    let status: Payment['status'] = 'Partially Paid';
    if (totalPaidForMonth >= rentAmount) status = 'Fully Paid';
    if (totalPaidForMonth > rentAmount) status = 'Overpaid';
    if (totalPaidForMonth === 0) status = 'Unpaid';

    const balance = Math.max(0, rentAmount - totalPaidForMonth);
    
    if (newPayment.amount > rentAmount * 12) {
      if (!confirm('This payment seems exceptionally high. Continue?')) return;
    }

    const paymentData: Payment = {
      ...newPayment,
      propertyId: assignedProperty.id!,
      balance,
      status
    };

    const id = await db.payments.add(paymentData);
    setIsAdding(false);
    
    // Auto-show receipt
    setSelectedReceipt({ ...paymentData, id: id as number });
    
    setNewPayment({
      tenantId: 0,
      amount: 0,
      month: MONTHS[new Date().getMonth()],
      date: new Date().toISOString().split('T')[0]
    });
  };

  const updateStatus = async (id: number, status: Payment['status']) => {
    await db.payments.update(id, { status });
  };

  const [armedDeleteId, setArmedDeleteId] = useState<number | null>(null);

  const deletePayment = async (id: number) => {
    if (armedDeleteId === id) {
      try {
        await db.payments.delete(id);
        setArmedDeleteId(null);
      } catch (error) {
        console.error('Failed to delete payment:', error);
      }
    } else {
      setArmedDeleteId(id);
      setTimeout(() => setArmedDeleteId(null), 3000);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-serif text-[#3d3d33]">Lease Ledger</h1>
          <p className="text-[#8a8a7a] mt-1 font-medium">Track collections and manage payment statuses.</p>
        </div>
        <button 
          onClick={() => setIsAdding(!isAdding)}
          className="btn-primary flex items-center gap-2"
        >
          <Plus size={20} />
          <span>Record Payment</span>
        </button>
      </div>

      {isAdding && (
        <div className="glass-card p-0 overflow-hidden animate-in zoom-in-95 duration-200 shadow-2xl">
           <div className="grid grid-cols-1 lg:grid-cols-3">
              <div className="lg:col-span-2 p-8 border-b lg:border-b-0 lg:border-r border-[#f0efea]">
                 <h2 className="font-serif text-2xl mb-6 text-[#3d3d33]">Record Transaction</h2>
                 <form onSubmit={handleAdd} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                       <div className="space-y-1.5">
                          <label className="text-[10px] uppercase tracking-widest font-bold text-[#8a8a7a]">Resident</label>
                          <select 
                            value={newPayment.tenantId}
                            onChange={e => setNewPayment({...newPayment, tenantId: parseInt(e.target.value)})}
                            className="w-full px-4 py-3 bg-[#fdfcf9] border border-[#d4d3c4] rounded-2xl focus:ring-2 focus:ring-[#5a5a40] outline-none appearance-none"
                          >
                            <option value={0}>Select a resident...</option>
                            {tenants?.map(t => (
                              <option key={t.id} value={t.id}>{t.name}</option>
                            ))}
                          </select>
                       </div>
                       <div className="space-y-1.5">
                          <label className="text-[10px] uppercase tracking-widest font-bold text-[#8a8a7a]">Billing Month</label>
                          <select 
                            value={newPayment.month}
                            onChange={e => setNewPayment({...newPayment, month: e.target.value})}
                            className="w-full px-4 py-3 bg-[#fdfcf9] border border-[#d4d3c4] rounded-2xl focus:ring-2 focus:ring-[#5a5a40] outline-none appearance-none font-medium text-[#4a4a40]"
                          >
                            {MONTHS.map(m => <option key={m} value={m}>{m}</option>)}
                          </select>
                       </div>
                    </div>

                    <div className="space-y-1.5">
                       <label className="text-[10px] uppercase tracking-widest font-bold text-[#8a8a7a]">Payment Amount (XAF)</label>
                       <input 
                         type="number"
                         value={newPayment.amount || ''}
                         onChange={e => setNewPayment({...newPayment, amount: parseFloat(e.target.value) || 0})}
                         className="w-full px-6 py-4 bg-[#fdfcf9] border border-[#d4d3c4] rounded-[24px] text-2xl font-serif focus:ring-2 focus:ring-[#5a5a40] outline-none"
                         placeholder="0.00"
                       />
                    </div>

                    <div className="flex justify-end gap-3 pt-6">
                       <button type="button" onClick={() => setIsAdding(false)} className="px-6 py-2 text-[#8a8a7a] font-bold">Cancel</button>
                       <button type="submit" className="btn-primary px-8">Confirm Entry</button>
                    </div>
                 </form>
              </div>

              <div className="bg-[#f5f5f0] p-8 space-y-8">
                 <h3 className="text-[10px] uppercase tracking-widest font-bold text-[#8a8a7a]">Validation Context</h3>
                 
                 {selectedTenant ? (
                   <div className="space-y-6">
                      <div className="flex items-start gap-4">
                        <div className="p-3 bg-white rounded-2xl border border-[#e0dfd5] text-[#5a5a40]">
                           <Home size={20} />
                        </div>
                        <div>
                           <p className="text-xs text-[#8a8a7a] font-bold uppercase tracking-tight">Property</p>
                           <p className="font-serif text-lg text-[#3d3d33]">{assignedProperty?.name || 'Loading...'}</p>
                        </div>
                      </div>

                      <div className="space-y-4 pt-4 border-t border-[#e0dfd5]">
                         <div className="flex justify-between items-center text-sm">
                            <span className="text-[#8a8a7a]">Monthly Rent</span>
                            <span className="font-bold text-[#3d3d33]">{formatCurrency(assignedProperty?.rentAmount || 0)}</span>
                         </div>
                         <div className="flex justify-between items-center text-sm">
                            <span className="text-[#8a8a7a]">Arrears Before</span>
                            <span className="font-bold text-rose-600">{formatCurrency(overallArrears)}</span>
                         </div>
                         <div className="flex justify-between items-center text-sm pt-2 border-t border-[#e0dfd5]/50">
                            <span className="text-[#3d3d33] font-bold">Projected Arrears</span>
                            <span className={cn(
                              "text-lg font-serif font-bold",
                              (overallArrears - newPayment.amount) > 0 ? "text-rose-600" : "text-emerald-600"
                            )}>
                              {formatCurrency(Math.max(0, overallArrears - newPayment.amount))}
                            </span>
                         </div>
                         <div className="pt-2">
                            <div className="w-full bg-[#e0dfd5] h-1.5 rounded-full overflow-hidden">
                               <div 
                                 className="h-full bg-[#5a5a40] transition-all duration-500"
                                 style={{ width: `${assignedProperty ? Math.min(100, (newPayment.amount / Math.max(1, overallArrears)) * 100) : 0}%` }}
                               />
                            </div>
                            <p className="text-[9px] text-[#8a8a7a] mt-1 font-bold uppercase tracking-tight text-right">Coverage: {assignedProperty ? Math.round((newPayment.amount / Math.max(1, overallArrears)) * 100) : 0}%</p>
                         </div>
                      </div>

                      {tenantHistory.length > 0 && (
                        <div className="pt-4 border-t border-[#e0dfd5]">
                           <p className="text-[10px] uppercase tracking-widest font-bold text-[#8a8a7a] mb-3">Previous Payment Status</p>
                           <div className="flex items-center gap-2">
                              {tenantHistory[0].status === 'Fully Paid' ? (
                                <CheckCircle size={14} className="text-emerald-500" />
                              ) : (
                                <AlertCircle size={14} className="text-[#a37e4c]" />
                              )}
                              <span className="text-xs font-medium text-[#4a4a40]">Last: {tenantHistory[0].status} ({tenantHistory[0].month})</span>
                           </div>
                        </div>
                      )}
                   </div>
                 ) : (
                   <div className="h-full flex flex-col items-center justify-center text-center opacity-40 py-12">
                      <User size={32} className="mb-2" />
                      <p className="text-xs italic">Select a resident to load ledger details.</p>
                   </div>
                 )}
              </div>
           </div>
        </div>
      )}

      {selectedReceipt && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
           <div className="bg-white rounded-[32px] w-full max-w-lg overflow-hidden shadow-[0_32px_64px_-16px_rgba(0,0,0,0.3)] animate-in zoom-in-95 duration-300" id="receipt-modal">
              <div className="relative p-10 text-center bg-[#fdfcf9] border-b border-dashed border-[#d4d3c4]">
                 <div className="absolute top-6 left-6 text-[10px] font-bold text-[#a37e4c] tracking-widest uppercase">Official Voucher</div>
                 <div className="w-20 h-20 bg-[#5a5a40] rounded-[24px] mx-auto flex items-center justify-center text-[#f5f5f0] mb-6 transform -rotate-3 hover:rotate-0 transition-transform shadow-lg">
                    <CheckCircle size={40} />
                 </div>
                 <h2 className="font-serif text-4xl text-[#3d3d33] tracking-tight">Receipt</h2>
                 <p className="text-[#8a8a7a] mt-2 font-medium tracking-widest uppercase text-[10px]">Reference: R-{selectedReceipt.date.replace(/-/g, '')}-{selectedReceipt.id}</p>
                 
                 <div className="absolute -bottom-3 left-0 right-0 flex justify-around px-4">
                    {[...Array(20)].map((_, i) => (
                      <div key={i} className="w-2 h-2 bg-white rounded-full border border-[#d4d3c4]" />
                    ))}
                 </div>
              </div>
              
              <div className="p-10 space-y-8">
                 <div className="grid grid-cols-2 gap-8">
                    <div className="space-y-1">
                       <p className="text-[10px] font-bold text-[#8a8a7a] uppercase tracking-widest">Resident</p>
                       <p className="font-serif text-xl text-[#3d3d33]">{tenants?.find(t => t.id === selectedReceipt.tenantId)?.name}</p>
                    </div>
                    <div className="space-y-1 text-right">
                       <p className="text-[10px] font-bold text-[#8a8a7a] uppercase tracking-widest">Date</p>
                       <p className="font-serif text-xl text-[#3d3d33]">{selectedReceipt.date}</p>
                    </div>
                    <div className="space-y-1">
                       <p className="text-[10px] font-bold text-[#8a8a7a] uppercase tracking-widest">Property</p>
                       <p className="font-serif text-xl text-[#3d3d33]">{properties?.find(p => p.id === selectedReceipt.propertyId)?.name}</p>
                    </div>
                    <div className="space-y-1 text-right">
                       <p className="text-[10px] font-bold text-[#8a8a7a] uppercase tracking-widest">Period</p>
                       <p className="font-serif text-xl text-[#3d3d33]">{selectedReceipt.month}</p>
                    </div>
                 </div>

                 <div className="pt-8 border-t border-[#f0efea] space-y-4">
                    <div className="flex justify-between items-center text-3xl font-serif">
                       <span className="text-[#8a8a7a]">Total Paid</span>
                       <span className="text-[#5a5a40] font-bold">{formatCurrency(selectedReceipt.amount)}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm bg-[#f5f5f0] p-4 rounded-2xl border border-[#e0dfd5]">
                       <span className="text-rose-600 font-bold uppercase tracking-widest text-[10px]">Arrears Outstanding</span>
                       <span className={cn("font-bold text-lg font-serif", selectedReceipt.balance > 0 ? "text-rose-600" : "text-emerald-600")}>
                         {formatCurrency(selectedReceipt.balance)}
                       </span>
                    </div>
                 </div>

                 <div className="pt-6 text-center">
                    <p className="text-[10px] text-[#8a8a7a] italic">Thank you for your prompt clearing of dues.</p>
                 </div>
              </div>

              <div className="p-10 bg-[#f5f5f0] flex gap-4">
                 <button 
                  onClick={() => {
                    const printContents = document.getElementById('receipt-modal')?.innerHTML;
                    if (printContents) {
                      const originalContents = document.body.innerHTML;
                      document.body.innerHTML = printContents;
                      window.print();
                      document.body.innerHTML = originalContents;
                      window.location.reload(); // To restore event listeners
                    }
                  }}
                  className="flex-1 bg-white text-[#5a5a40] py-4 rounded-2xl font-bold text-sm border border-[#e0dfd5] flex items-center justify-center gap-2 hover:bg-[#e0dfd5] transition-all active:scale-95"
                 >
                    <Printer size={18} /> Generate PDF / Print
                 </button>
                 <button 
                  onClick={() => setSelectedReceipt(null)}
                  className="flex-1 bg-[#3d3d33] text-white py-4 rounded-2xl font-bold text-sm hover:bg-black transition-all active:scale-95"
                 >
                    Close Ledger
                 </button>
              </div>
           </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="metric-card bg-white border border-[#e0dfd5]">
           <p className="text-[10px] font-bold text-[#8a8a7a] uppercase tracking-widest mb-1">Total Collected</p>
           <h3 className="text-3xl font-serif text-[#3d3d33]">{formatCurrency(payments?.filter(p => p.status === 'Fully Paid' || p.status === 'Overpaid' || p.status === 'Partially Paid').reduce((s, p) => s + p.amount, 0) || 0)}</h3>
           <p className="text-xs text-[#5a5a40] mt-2 font-medium">All time processed locally</p>
        </div>
        <div className="metric-card bg-[#fdfcf9] border border-[#d4d3c4]">
           <p className="text-[10px] font-bold text-[#a37e4c] uppercase tracking-widest mb-1">Unsettled Balance</p>
           <h3 className="text-3xl font-serif text-[#3d3d33]">{formatCurrency(payments?.reduce((s, p) => s + p.balance, 0) || 0)}</h3>
           <p className="text-xs text-[#a37e4c] mt-2 font-medium">Accumulated arrears</p>
        </div>
        <div className="metric-card bg-[#5a5a40] text-white shadow-xl shadow-[#5a5a40]/20">
           <p className="text-[10px] font-bold text-[#c8c7ba] uppercase tracking-widest mb-1">Outstanding Residents</p>
           <h3 className="text-3xl font-serif text-[#f5f5f0]">{payments?.filter(p => p.balance > 0).length || 0}</h3>
           <p className="text-xs text-[#c8c7ba] mt-2 font-medium">Requiring followup</p>
        </div>
      </div>

      <div className="glass-card overflow-hidden border-[#e0dfd5]">
        <div className="p-8 border-b border-[#f0efea] flex flex-col lg:flex-row lg:items-center justify-between gap-6">
           <div>
              <h3 className="font-serif text-2xl text-[#3d3d33]">Transaction History</h3>
              <p className="text-xs text-[#8a8a7a] font-medium mt-1">Showing {filteredPayments.length} records</p>
           </div>
           
           <div className="flex flex-col md:flex-row gap-4">
              <div className="flex items-center gap-2 px-4 py-2 bg-[#fdfcf9] rounded-2xl border border-[#f0efea] focus-within:border-[#5a5a40] transition-colors">
                 <Search size={16} className="text-[#8a8a7a]" />
                 <input 
                  type="text" 
                  placeholder="Search ledger..." 
                  className="bg-transparent border-none outline-none text-sm w-full md:w-48 placeholder:text-[#c8c7ba]" 
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                 />
              </div>

              <div className="flex items-center gap-2 p-1 bg-[#f5f5f0] rounded-2xl border border-[#e0dfd5]">
                 <button 
                  onClick={() => setFilter('All')}
                  className={cn(
                    "px-5 py-2 text-[10px] font-bold uppercase tracking-widest rounded-xl transition-all",
                    filter === 'All' ? "bg-white text-[#5a5a40] shadow-sm border border-[#e0dfd5]" : "text-[#8a8a7a] hover:text-[#5a5a40]"
                  )}
                 >All</button>
                 <button 
                  onClick={() => setFilter('Paid')}
                  className={cn(
                    "px-5 py-2 text-[10px] font-bold uppercase tracking-widest rounded-xl transition-all",
                    filter === 'Paid' ? "bg-white text-[#5a5a40] shadow-sm border border-[#e0dfd5]" : "text-[#8a8a7a] hover:text-[#5a5a40]"
                  )}
                 >Paid</button>
                 <button 
                  onClick={() => setFilter('Pending')}
                  className={cn(
                    "px-5 py-2 text-[10px] font-bold uppercase tracking-widest rounded-xl transition-all",
                    filter === 'Pending' ? "bg-white text-[#5a5a40] shadow-sm border border-[#e0dfd5]" : "text-[#8a8a7a] hover:text-[#5a5a40]"
                  )}
                 >Pending</button>
              </div>
           </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-[#f5f5f0]/30">
                <th className="px-8 py-5 text-[10px] font-bold text-[#8a8a7a] uppercase tracking-widest">Date</th>
                <th className="px-8 py-5 text-[10px] font-bold text-[#8a8a7a] uppercase tracking-widest">Tenant Details</th>
                <th className="px-8 py-5 text-[10px] font-bold text-[#8a8a7a] uppercase tracking-widest">Period</th>
                <th className="px-8 py-5 text-[10px] font-bold text-[#8a8a7a] uppercase tracking-widest">Amount</th>
                <th className="px-8 py-5 text-[10px] font-bold text-[#8a8a7a] uppercase tracking-widest text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0efea]">
              {filteredPayments?.map((payment) => {
                const tenantName = tenants?.find(t => t.id === payment.tenantId)?.name || 'Unknown';
                return (
                  <tr key={payment.id} className="hover:bg-[#fdfcf9] transition-colors">
                    <td className="px-8 py-6 text-sm font-bold text-[#8a8a7a] uppercase tracking-tight whitespace-nowrap">
                      {payment.date}
                    </td>
                    <td className="px-8 py-6">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-[#f5f5f0] border border-[#e0dfd5] flex items-center justify-center text-[#5a5a40]">
                           <User size={18} />
                        </div>
                        <span className="font-serif text-lg text-[#3d3d33]">{tenantName}</span>
                      </div>
                    </td>
                    <td className="px-8 py-6">
                       <div className="flex items-center gap-2 text-sm text-[#4a4a40] font-medium">
                          <Calendar size={14} className="text-[#c8c7ba]" />
                          {payment.month}
                       </div>
                    </td>
                    <td className="px-8 py-6 text-lg font-bold text-[#3d3d33] font-serif">
                      {formatCurrency(payment.amount)}
                    </td>
                    <td className="px-8 py-6 text-right">
                      <div className="flex items-center justify-end gap-3">
                         <button 
                          onClick={() => setSelectedReceipt(payment)}
                          className="p-2 text-[#8a8a7a] hover:text-[#5a5a40] transition-colors"
                          title="Print Receipt"
                         >
                            <Printer size={16} />
                         </button>
                         <button 
                          onClick={() => payment.id && deletePayment(payment.id)}
                          className={cn(
                            "p-2 transition-all flex items-center gap-1",
                            armedDeleteId === payment.id ? "text-rose-500 font-bold" : "text-[#c8c7ba] hover:text-rose-500"
                          )}
                          title="Delete Record"
                         >
                            <Trash2 size={16} />
                            {armedDeleteId === payment.id && <span className="text-[9px] uppercase">Confirm?</span>}
                         </button>
                         <div className="relative inline-block">
                            <select 
                              value={payment.status}
                              onChange={e => payment.id && updateStatus(payment.id, e.target.value as any)}
                              className={cn(
                                "text-[10px] font-bold uppercase tracking-widest px-4 py-2 rounded-full border outline-none cursor-pointer appearance-none text-center min-w-[120px] shadow-sm transition-all",
                                payment.status === 'Fully Paid' ? "bg-emerald-50 text-emerald-700 border-emerald-100" :
                                payment.status === 'Partially Paid' ? "bg-amber-50 text-amber-700 border-amber-100" :
                                payment.status === 'Overpaid' ? "bg-indigo-50 text-indigo-700 border-indigo-100" :
                                "bg-rose-50 text-rose-700 border-rose-100"
                              )}
                            >
                              <option value="Fully Paid">Fully Paid</option>
                              <option value="Partially Paid">Partially Paid</option>
                              <option value="Unpaid">Unpaid</option>
                              <option value="Overpaid">Overpaid</option>
                            </select>
                         </div>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {(!filteredPayments || filteredPayments.length === 0) && (
                <tr>
                  <td colSpan={5} className="px-8 py-20 text-center text-[#8a8a7a] italic font-serif text-xl border-dashed border-[#d4d3c4]">No payment records found in the ledger.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
