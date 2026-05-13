import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Property } from '@/db';
import { Plus, Building, MapPin, MoreVertical, Trash2, Edit2 } from 'lucide-react';
import { cn, formatCurrency } from '@/lib/utils';

export default function PropertyView() {
  const properties = useLiveQuery(() => db.properties.toArray());
  const [isAdding, setIsAdding] = useState(false);
  const [editingPropertyId, setEditingPropertyId] = useState<number | null>(null);
  const [newProperty, setNewProperty] = useState({
    name: '',
    address: '',
    type: 'Residential' as const,
    rentAmount: 0,
    status: 'Available' as const,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProperty.name.trim()) return alert('Property name is required');
    if (!newProperty.address.trim()) return alert('Address is required');
    if (newProperty.rentAmount <= 0) return alert('Rent amount must be greater than 0');
    
    if (editingPropertyId) {
      await db.properties.update(editingPropertyId, {
        ...newProperty,
        name: newProperty.name.trim(),
        address: newProperty.address.trim(),
      });
      setEditingPropertyId(null);
    } else {
      await db.properties.add({
        ...newProperty,
        name: newProperty.name.trim(),
        address: newProperty.address.trim(),
        createdAt: Date.now()
      });
    }
    setNewProperty({ name: '', address: '', type: 'Residential', rentAmount: 0, status: 'Available' });
    setIsAdding(false);
  };

  const startEdit = (property: Property) => {
    setNewProperty({
      name: property.name,
      address: property.address,
      type: property.type,
      rentAmount: property.rentAmount,
      status: property.status,
    });
    setEditingPropertyId(property.id || null);
    setIsAdding(true);
  };

  const [armedDeleteId, setArmedDeleteId] = useState<number | null>(null);

  const deleteProperty = async (id: number) => {
    if (armedDeleteId === id) {
      try {
        await db.properties.delete(id);
        setArmedDeleteId(null);
      } catch (error) {
        console.error('Failed to delete property:', error);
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
          <h1 className="text-4xl font-serif text-[#3d3d33]">Properties</h1>
          <p className="text-[#8a8a7a] mt-1 font-medium">Manage your real estate portfolio.</p>
        </div>
        <button 
          onClick={() => {
            if (isAdding) {
              setEditingPropertyId(null);
              setNewProperty({ name: '', address: '', type: 'Residential', rentAmount: 0, status: 'Available' });
            }
            setIsAdding(!isAdding);
          }}
          className="btn-primary flex items-center gap-2"
        >
          <Plus size={20} />
          <span>{isAdding ? 'Close Panel' : 'Add Property'}</span>
        </button>
      </div>

      {isAdding && (
        <div className="glass-card p-8 animate-in fade-in slide-in-from-top-4">
          <h2 className="font-serif text-xl text-[#3d3d33] mb-6">{editingPropertyId ? 'Edit Property' : 'Register New Property'}</h2>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-1.5">
              <label className="text-[10px] uppercase tracking-widest font-bold text-[#8a8a7a]">Property Name</label>
              <input 
                value={newProperty.name}
                onChange={e => setNewProperty({...newProperty, name: e.target.value})}
                placeholder="e.g. Sunset Heights"
                className="w-full px-4 py-3 bg-[#fdfcf9] border border-[#d4d3c4] rounded-2xl focus:ring-2 focus:ring-[#5a5a40] outline-none transition-all placeholder:text-[#c8c7ba]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] uppercase tracking-widest font-bold text-[#8a8a7a]">Address</label>
              <input 
                value={newProperty.address}
                onChange={e => setNewProperty({...newProperty, address: e.target.value})}
                placeholder="Street address city, state"
                className="w-full px-4 py-3 bg-[#fdfcf9] border border-[#d4d3c4] rounded-2xl focus:ring-2 focus:ring-[#5a5a40] outline-none transition-all placeholder:text-[#c8c7ba]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] uppercase tracking-widest font-bold text-[#8a8a7a]">Type</label>
              <select 
                value={newProperty.type}
                onChange={e => setNewProperty({...newProperty, type: e.target.value as any})}
                className="w-full px-4 py-3 bg-[#fdfcf9] border border-[#d4d3c4] rounded-2xl focus:ring-2 focus:ring-[#5a5a40] outline-none transition-all appearance-none"
              >
                <option value="Residential">Residential</option>
                <option value="Commercial">Commercial</option>
                <option value="Industrial">Industrial</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] uppercase tracking-widest font-bold text-[#8a8a7a]">Monthly Rent (XAF)</label>
              <input 
                type="number"
                value={newProperty.rentAmount || ''}
                onChange={e => setNewProperty({...newProperty, rentAmount: parseFloat(e.target.value) || 0})}
                placeholder="e.g. 50000"
                className="w-full px-4 py-3 bg-[#fdfcf9] border border-[#d4d3c4] rounded-2xl focus:ring-2 focus:ring-[#5a5a40] outline-none transition-all placeholder:text-[#c8c7ba]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] uppercase tracking-widest font-bold text-[#8a8a7a]">Initial Status</label>
              <select 
                value={newProperty.status}
                onChange={e => setNewProperty({...newProperty, status: e.target.value as any})}
                className="w-full px-4 py-3 bg-[#fdfcf9] border border-[#d4d3c4] rounded-2xl focus:ring-2 focus:ring-[#5a5a40] outline-none transition-all appearance-none"
              >
                <option value="Available">Available</option>
                <option value="Occupied">Occupied</option>
                <option value="Maintenance">Maintenance</option>
              </select>
            </div>
            <div className="md:col-span-3 flex justify-end gap-3 pt-4">
              <button 
                type="button"
                onClick={() => {
                  setIsAdding(false);
                  setEditingPropertyId(null);
                  setNewProperty({ name: '', address: '', type: 'Residential', rentAmount: 0, status: 'Available' });
                }}
                className="px-6 py-2 text-[#8a8a7a] font-bold hover:text-[#4a4a40]"
              >
                Cancel
              </button>
              <button 
                type="submit"
                className="btn-primary"
              >
                {editingPropertyId ? 'Update Property' : 'Save Property'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {properties?.map((property) => (
          <div key={property.id} className="glass-card group hover:shadow-xl hover:shadow-[#5a5a40]/5 transition-all overflow-hidden flex flex-col border-[#e0dfd5]">
            <div className="h-40 bg-[#f5f5f0] flex items-center justify-center text-[#d4d3c4] relative">
               <Building size={48} className="opacity-50" />
               <div className="absolute top-4 right-4 bg-white/80 backdrop-blur-sm px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest text-[#5a5a40] border border-[#e0dfd5]">
                  {property.type}
               </div>
            </div>
            <div className="p-8 space-y-4 flex-1">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-2xl font-serif text-[#3d3d33]">{property.name}</h3>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#a37e4c] mt-1">{property.status}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => startEdit(property)}
                    className="p-2 text-[#8a8a7a] hover:text-[#5a5a40] hover:bg-[#f5f5f0] rounded-full transition-colors"
                    title="Edit Property"
                  >
                    <Edit2 size={18} />
                  </button>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      if (property.id) deleteProperty(property.id);
                    }}
                    className={cn(
                      "p-2 rounded-full transition-all duration-200 flex items-center gap-2",
                      armedDeleteId === property.id 
                        ? "bg-rose-500 text-white px-4" 
                        : "text-[#8a8a7a] hover:text-rose-500 hover:bg-rose-50"
                    )}
                  >
                    <Trash2 size={18} />
                    {armedDeleteId === property.id && <span className="text-[10px] font-bold uppercase tracking-widest whitespace-nowrap">Confirm?</span>}
                  </button>
                </div>
              </div>
              
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-[#8a8a7a] text-sm font-medium">
                  <MapPin size={16} />
                  <span className="truncate">{property.address}</span>
                </div>
                <div className="flex items-center gap-2 text-[#5a5a40] text-sm font-bold">
                  <span className="text-[10px] uppercase tracking-widest opacity-60">Rent:</span>
                  <span>{formatCurrency(property.rentAmount)}</span>
                </div>
              </div>

              <div className="pt-6 border-t border-[#f0efea] flex items-center justify-between">
                 <div className={cn(
                   "text-[10px] font-bold uppercase tracking-widest px-4 py-2 rounded-full",
                   property.status === 'Available' ? "bg-emerald-50 text-emerald-700" :
                   property.status === 'Occupied' ? "bg-[#5a5a40] text-[#f5f5f0]" :
                   "bg-rose-50 text-rose-700"
                 )}>
                    {property.status}
                 </div>
                 <span className="text-xs text-[#8a8a7a] italic">Local ID: {property.id}</span>
              </div>
            </div>
          </div>
        ))}
        {(!properties || properties.length === 0) && !isAdding && (
          <div className="col-span-full py-24 text-center glass-card border-dashed border-[#d4d3c4] bg-[#fdfcf9]/50">
            <Building size={32} className="mx-auto text-[#d4d3c4] mb-4" />
            <p className="text-[#8a8a7a] font-serif italic text-lg">Your portfolio ledger is currently empty.</p>
            <p className="text-[#8a8a7a] mt-1 text-sm">Add your first property to start tracking.</p>
          </div>
        )}
      </div>
    </div>
  );
}
