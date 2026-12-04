import React, { useState, useEffect } from 'react';
import { Truck, Plus, Store, Phone, CheckCircle2, Trash2, Loader2, AlertTriangle } from 'lucide-react';
import { supplierService } from '../lib/services/supplierService';
import { Supplier } from '../types/retail';

export const SupplierManagement: React.FC = () => {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const [newName, setNewName] = useState('');
  const [newContact, setNewContact] = useState('');

  const loadSuppliers = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const data = await supplierService.getSuppliers();
      setSuppliers(data);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load suppliers.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadSuppliers();
    const handleStoreChange = () => loadSuppliers();
    window.addEventListener('store-changed', handleStoreChange);
    return () => window.removeEventListener('store-changed', handleStoreChange);
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newContact.trim()) return;
    setIsSaving(true);
    setErrorMsg(null);
    try {
      await supplierService.addSupplier(newName.trim(), newContact.trim());
      setNewName('');
      setNewContact('');
      setShowAdd(false);
      await loadSuppliers();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to add supplier.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Remove supplier "${name}"?`)) return;
    setErrorMsg(null);
    try {
      await supplierService.deleteSupplier(id);
      await loadSuppliers();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to delete supplier.');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 uppercase tracking-widest flex items-center gap-2">
            <Truck className="w-5 h-5 text-indigo-600" />
            Supplier Network
          </h2>
          <p className="text-xs text-slate-500/90 font-mono mt-1">Manage wholesale distributors and D2C brands</p>
        </div>
        <button 
          onClick={() => setShowAdd(!showAdd)}
          className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-2xl text-xs font-medium transition flex items-center gap-2 shadow-lg shadow-indigo-500/20"
        >
          <Plus className="w-4 h-4" />
          <span>{showAdd ? 'Cancel' : 'Add Supplier'}</span>
        </button>
      </div>

      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-center gap-2 text-xs font-mono text-rose-600">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {showAdd && (
        <form onSubmit={handleAdd} className="bg-white border border-slate-200/50 rounded-2xl p-6 space-y-4">
          <h3 className="text-sm font-medium text-slate-800">New Supplier Profile</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] uppercase font-mono text-slate-500/90">Company Name</label>
              <input 
                required 
                value={newName} 
                onChange={e => setNewName(e.target.value)}
                className="w-full mt-1 bg-slate-50 border border-slate-200/50 rounded-2xl px-3 py-2 text-xs text-slate-900" 
                placeholder="e.g. Reliance B2B" 
              />
            </div>
            <div>
              <label className="text-[10px] uppercase font-mono text-slate-500/90">Phone / Contact Info</label>
              <input 
                required 
                value={newContact} 
                onChange={e => setNewContact(e.target.value)}
                className="w-full mt-1 bg-slate-50 border border-slate-200/50 rounded-2xl px-3 py-2 text-xs text-slate-900" 
                placeholder="10 digit phone or email" 
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSaving}
              className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white px-6 py-2 rounded-2xl text-xs font-medium transition flex items-center gap-2"
            >
              {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Save Supplier</span>
            </button>
          </div>
        </form>
      )}

      {isLoading ? (
        <div className="py-12 text-center text-slate-400 text-xs font-mono flex flex-col items-center gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
          <span>Loading store suppliers from Supabase...</span>
        </div>
      ) : suppliers.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-200 rounded-2xl p-10 text-center text-xs font-mono text-slate-400">
          No suppliers registered yet. Click "Add Supplier" to add your wholesale distributors.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {suppliers.map(sup => (
            <div key={sup.id} className="bg-white shadow-sm border border-slate-200 rounded-2xl p-6 flex flex-col justify-between hover:border-slate-300 transition">
              <div className="flex justify-between items-start mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-indigo-500/10 rounded-2xl flex items-center justify-center border border-indigo-200">
                    <Store className="w-5 h-5 text-indigo-600" />
                  </div>
                  <div>
                    <h4 className="text-sm font-medium text-slate-800">{sup.name}</h4>
                    <span className="text-[10px] text-slate-500/90 font-mono">Score: {sup.reliabilityScore}%</span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="bg-emerald-500/10 text-emerald-600 text-[9px] font-semibold uppercase px-2 py-0.5 rounded flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    active
                  </span>
                  <button
                    onClick={() => handleDelete(sup.id, sup.name)}
                    aria-label={`Delete ${sup.name}`}
                    className="p-1 text-slate-400 hover:text-rose-600 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              
              <div className="space-y-2 text-xs">
                <div className="flex justify-between pt-1">
                  <span className="text-slate-500/90 font-mono">Contact</span>
                  <span className="text-slate-800 font-medium flex items-center gap-1">
                    <Phone className="w-3 h-3 text-slate-400" />
                    {sup.contactInfo || 'Not provided'}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
