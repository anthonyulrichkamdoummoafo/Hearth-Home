import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Tenant } from '../db';
import { Plus, User, Mail, Phone, Calendar, Trash2, Search, Filter, Home, Edit2 } from 'lucide-react';
import { cn, formatCurrency, getMonthsElapsed } from '../lib/utils';

export default function TenantView() {
  const [searchQuery, setSearchQuery] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [editingTenantId, setEditingTenantId] = useState<number | null>(null);
  const [newTenant, setNewTenant] = useState({
    name: '',
    email: '',
    phone: '',
    propertyId: 0,
    leaseStart: '',
    leaseEnd: '',
  });

  const tenants = useLiveQuery(() => db.tenants.toArray());
  const properties = useLiveQuery(() => db.properties.toArray());
  const payments = useLiveQuery(() => db.payments.toArray());

  const filteredTenants = tenants?.filter(t => 
    t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.phone.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const availableProperties = properties?.filter(p => {
    // Show available properties, OR the property currently assigned (if editing)
    if (editingTenantId) {
      const currentTenant = tenants?.find(t => t.id === editingTenantId);
      if (currentTenant && currentTenant.propertyId === p.id) return true;
    }
    return p.status === 'Available';
  }) || [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTenant.name.trim()) return alert('Resident name is required');
    if (!newTenant.email.trim()) return alert('Email is required');
    if (!newTenant.leaseStart) return alert('Lease start date is required');
    if (!newTenant.propertyId) return alert('You must assign an available property');
    
    try {
      await db.transaction('rw', db.tenants, db.properties, async () => {
        const targetProperty = await db.properties.get(newTenant.propertyId);
        
        if (editingTenantId) {
          const oldTenant = await db.tenants.get(editingTenantId);
          if (oldTenant && oldTenant.propertyId !== newTenant.propertyId) {
            // Check if new property is available
            if (targetProperty?.status === 'Occupied' || targetProperty?.status === 'Maintenance') {
               throw new Error('This property is not currently available for new residents.');
            }
            // Property changed
            if (oldTenant.propertyId) {
              await db.properties.update(oldTenant.propertyId, { status: 'Available' });
            }
            await db.properties.update(newTenant.propertyId, { status: 'Occupied' });
          }
          await db.tenants.update(editingTenantId, {
            ...newTenant,
            name: newTenant.name.trim(),
            email: newTenant.email.trim(),
          });
          setEditingTenantId(null);
        } else {
          // Check if property is available
          if (targetProperty?.status === 'Occupied' || targetProperty?.status === 'Maintenance') {
             throw new Error('This property is already occupied or under maintenance.');
          }

          await db.tenants.add({
            ...newTenant,
            name: newTenant.name.trim(),
            email: newTenant.email.trim(),
          });
          await db.properties.update(newTenant.propertyId, { status: 'Occupied' });
        }
      });
      
      setIsAdding(false);
      setNewTenant({
        name: '',
        email: '',
        phone: '',
        propertyId: 0,
        leaseStart: '',
        leaseEnd: '',
      });
    } catch (error) {
      console.error('Failed to save tenant:', error);
      alert('An error occurred while saving the resident.');
    }
  };

  const startEdit = (tenant: any) => {
    setNewTenant({
      name: tenant.name,
      email: tenant.email,
      phone: tenant.phone || '',
      propertyId: tenant.propertyId,
      leaseStart: tenant.leaseStart || '',
      leaseEnd: tenant.leaseEnd || '',
    });
    setEditingTenantId(tenant.id);
    setIsAdding(true);
  };

  const [armedDeleteId, setArmedDeleteId] = useState<number | null>(null);

  const deleteTenant = async (tenant: Tenant) => {
    if (armedDeleteId === tenant.id) {
      try {
        await db.transaction('rw', db.tenants, db.properties, async () => {
          if (tenant.id) {
            await db.tenants.delete(tenant.id);
            if (tenant.propertyId) {
              await db.properties.update(tenant.propertyId, { status: 'Available' });
            }
          }
        });
        setArmedDeleteId(null);
      } catch (error) {
        console.error('Failed to delete tenant:', error);
      }
    } else {
      if (tenant.id) {
        setArmedDeleteId(tenant.id);
        setTimeout(() => setArmedDeleteId(null), 3000);
      }
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-serif text-[#3d3d33]">Tenants</h1>
          <p className="text-[#8a8a7a] mt-1 font-medium">Directory of current and previous residents.</p>
        </div>
        <button 
          onClick={() => {
            if (isAdding) {
              setEditingTenantId(null);
              setNewTenant({ name: '', email: '', phone: '', propertyId: 0, leaseStart: '', leaseEnd: '' });
            }
            setIsAdding(!isAdding);
          }}
          className="btn-primary flex items-center gap-2"
        >
          <Plus size={20} />
          <span>{isAdding ? 'Close Panel' : 'Add Tenant'}</span>
        </button>
      </div>

      <div className="flex items-center gap-4 bg-white p-4 rounded-[32px] border border-[#e0dfd5]">
        <div className="flex items-center gap-2 flex-1 max-w-sm px-4 py-2 bg-[#fdfcf9] rounded-2xl border border-[#f0efea]">
          <Search size={18} className="text-[#8a8a7a]" />
          <input 
            type="text" 
            placeholder="Filter residents..." 
            className="bg-transparent border-none outline-none text-sm w-full placeholder:text-[#c8c7ba]" 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <button className="flex items-center gap-2 px-4 py-2 text-[#4a4a40] font-bold hover:bg-[#f5f5f0] rounded-2xl border border-[#d4d3c4] text-xs uppercase tracking-widest transition-colors">
          <Filter size={16} />
          <span>Sort Ledger</span>
        </button>
      </div>

      {isAdding && (
        <div className="glass-card p-8 animate-in fade-in zoom-in-95 duration-200">
           <h2 className="font-serif text-xl text-[#3d3d33] mb-6">{editingTenantId ? 'Update Resident Credentials' : 'Register New Resident'}</h2>
           <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase tracking-widest font-bold text-[#8a8a7a]">Full Name</label>
                <input 
                  value={newTenant.name}
                  onChange={e => setNewTenant({...newTenant, name: e.target.value})}
                  className="w-full px-4 py-3 bg-[#fdfcf9] border border-[#d4d3c4] rounded-2xl focus:ring-2 focus:ring-[#5a5a40] outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase tracking-widest font-bold text-[#8a8a7a]">Email Address</label>
                <input 
                  type="email"
                  value={newTenant.email}
                  onChange={e => setNewTenant({...newTenant, email: e.target.value})}
                  className="w-full px-4 py-3 bg-[#fdfcf9] border border-[#d4d3c4] rounded-2xl focus:ring-2 focus:ring-[#5a5a40] outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase tracking-widest font-bold text-[#8a8a7a]">Phone Number</label>
                <input 
                  value={newTenant.phone}
                  onChange={e => setNewTenant({...newTenant, phone: e.target.value})}
                  className="w-full px-4 py-3 bg-[#fdfcf9] border border-[#d4d3c4] rounded-2xl focus:ring-2 focus:ring-[#5a5a40] outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase tracking-widest font-bold text-[#8a8a7a]">Lease Starts</label>
                <input 
                  type="date"
                  value={newTenant.leaseStart}
                  onChange={e => setNewTenant({...newTenant, leaseStart: e.target.value})}
                  className="w-full px-4 py-3 bg-[#fdfcf9] border border-[#d4d3c4] rounded-2xl focus:ring-2 focus:ring-[#5a5a40] outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase tracking-widest font-bold text-[#8a8a7a]">Lease Ends</label>
                <input 
                  type="date"
                  value={newTenant.leaseEnd}
                  onChange={e => setNewTenant({...newTenant, leaseEnd: e.target.value})}
                  className="w-full px-4 py-3 bg-[#fdfcf9] border border-[#d4d3c4] rounded-2xl focus:ring-2 focus:ring-[#5a5a40] outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase tracking-widest font-bold text-[#8a8a7a]">Assign Property</label>
                <select 
                  value={newTenant.propertyId}
                  onChange={e => setNewTenant({...newTenant, propertyId: parseInt(e.target.value)})}
                  className="w-full px-4 py-3 bg-[#fdfcf9] border border-[#d4d3c4] rounded-2xl focus:ring-2 focus:ring-[#5a5a40] outline-none appearance-none"
                >
                  <option value={0}>Select available property...</option>
                  {availableProperties.map(p => (
                    <option key={p.id} value={p.id}>{p.name} ({p.type})</option>
                  ))}
                </select>
                {availableProperties.length === 0 && (
                  <p className="text-[10px] text-rose-500 font-bold uppercase mt-1">No available properties in ledger</p>
                )}
              </div>
              <div className="flex items-end justify-end gap-3 lg:pt-0 pt-6">
                <button type="button" onClick={() => {
                  setIsAdding(false);
                  setEditingTenantId(null);
                  setNewTenant({ name: '', email: '', phone: '', propertyId: 0, leaseStart: '', leaseEnd: '' });
                }} className="px-6 py-2 text-[#8a8a7a] font-bold">Cancel</button>
                <button type="submit" className="btn-primary">
                  {editingTenantId ? 'Update Record' : 'Add Resident'}
                </button>
              </div>
           </form>
        </div>
      )}

      <div className="glass-card overflow-hidden border-[#e0dfd5]">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-[#f5f5f0]/50 border-b border-[#e0dfd5]">
              <th className="px-8 py-5 text-[10px] font-bold text-[#8a8a7a] uppercase tracking-widest">Resident</th>
              <th className="px-8 py-5 text-[10px] font-bold text-[#8a8a7a] uppercase tracking-widest">Contact Info</th>
              <th className="px-8 py-5 text-[10px] font-bold text-[#8a8a7a] uppercase tracking-widest">Lease Term</th>
              <th className="px-8 py-5 text-[10px] font-bold text-[#8a8a7a] uppercase tracking-widest text-right">Outstanding Arrears</th>
              <th className="px-8 py-5 text-[10px] font-bold text-[#8a8a7a] uppercase tracking-widest text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f0efea]">
            {filteredTenants?.map((tenant) => (
              <tr key={tenant.id} className="hover:bg-[#fdfcf9] transition-colors group">
                <td className="px-8 py-6">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-[#e0dfd5] text-[#5a5a40] flex items-center justify-center font-serif text-lg font-bold">
                      {tenant.name.charAt(0)}
                    </div>
                    <div>
                      <p className="font-serif text-lg text-[#3d3d33]">{tenant.name}</p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <Home size={10} className="text-[#8a8a7a]" />
                        <p className="text-[10px] font-bold text-[#8a8a7a] uppercase tracking-tight">
                          {properties?.find(p => p.id === tenant.propertyId)?.name || 'No property assigned'}
                        </p>
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-8 py-6">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm text-[#4a4a40] font-medium">
                      <Mail size={14} className="text-[#c8c7ba]" />
                      {tenant.email}
                    </div>
                    <div className="flex items-center gap-2 text-sm text-[#4a4a40] font-medium">
                      <Phone size={14} className="text-[#c8c7ba]" />
                      {tenant.phone}
                    </div>
                  </div>
                </td>
                <td className="px-8 py-6">
                   <div className="text-xs text-[#5a5a40] bg-[#f5f5f0] p-3 rounded-2xl border border-[#e0dfd5] inline-block font-medium">
                      <div className="flex items-center gap-1.5 opacity-60 mb-1 font-bold uppercase text-[9px] tracking-widest">
                        <Calendar size={10} />
                        Lease Period
                      </div>
                      <p className="tracking-tight">{tenant.leaseStart || 'N/A'} — {tenant.leaseEnd || 'Present'}</p>
                   </div>
                </td>
                <td className="px-8 py-6 text-right">
                  {(() => {
                    const property = properties?.find(p => p.id === tenant.propertyId);
                    const tenantPayments = payments?.filter(p => p.tenantId === tenant.id) || [];
                    const totalPaid = tenantPayments.reduce((sum, p) => sum + p.amount, 0);
                    const months = getMonthsElapsed(tenant.leaseStart);
                    const arrears = Math.max(0, (months * (property?.rentAmount || 0)) - totalPaid);
                    
                    return (
                      <span className={cn(
                        "text-lg font-bold font-serif",
                        arrears > 0 ? "text-rose-600" : "text-emerald-600"
                      )}>
                        {formatCurrency(arrears)}
                      </span>
                    );
                  })()}
                </td>
                <td className="px-8 py-6 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <button 
                      onClick={() => startEdit(tenant)}
                      className="p-2 text-[#c8c7ba] hover:text-[#5a5a40] hover:bg-slate-100 rounded-full transition-colors"
                      title="Edit Resident"
                    >
                      <Edit2 size={18} />
                    </button>
                    <button 
                      onClick={() => deleteTenant(tenant)}
                      className={cn(
                        "p-2 rounded-full transition-all flex items-center gap-2",
                        armedDeleteId === tenant.id 
                          ? "bg-rose-500 text-white px-4" 
                          : "text-[#c8c7ba] hover:text-rose-500 hover:bg-rose-50"
                      )}
                    >
                      <Trash2 size={18} />
                      {armedDeleteId === tenant.id && <span className="text-[10px] font-bold uppercase tracking-widest">Double-click to Confirm</span>}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {(!filteredTenants || filteredTenants.length === 0) && (
              <tr>
                <td colSpan={5} className="px-8 py-16 text-center text-[#8a8a7a] italic font-serif text-lg">No residents registered in the local ledger.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
