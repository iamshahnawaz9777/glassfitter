import React, { useState, useEffect } from 'react';
import { db } from '../database/db';
import type { HardwareItem, InventoryTransaction } from '../database/db';
import { 
  Warehouse, 
  Plus, 
  ArrowUpRight, 
  ArrowDownLeft, 
  AlertTriangle, 
  History, 
  Search, 
  X,
  BadgeAlert,
  ClipboardList,
  Upload,
  Download,
  Scissors
} from 'lucide-react';
import type { OffcutItem } from '../types/hybridEngineTypes';

export const WarehouseStore: React.FC = () => {
  const [inventory, setInventory] = useState<HardwareItem[]>([]);
  const [transactions, setTransactions] = useState<InventoryTransaction[]>([]);
  const [activeTab, setActiveTab] = useState<'inventory' | 'history'>('inventory');
  
  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');

  // Modals state
  const [activeModal, setActiveModal] = useState<'in' | 'out' | 'create' | null>(null);
  const [selectedItem, setSelectedItem] = useState<HardwareItem | null>(null);

  // Modal Inputs
  const [txQty, setTxQty] = useState<number>(10);
  const [txSourceOrFitter, setTxSourceOrFitter] = useState<string>('');
  const [txNotes, setTxNotes] = useState<string>('');

  // Create Hardware Inputs
  const [newItemName, setNewItemName] = useState('');
  const [newItemType, setNewItemType] = useState('Roller');
  const [newItemColor, setNewItemColor] = useState('Black');
  const [newItemMinAlert, setNewItemMinAlert] = useState(10);
  const [newItemStock, setNewItemStock] = useState(0);

  const loadData = async () => {
    try {
      const items = await db.getHardwareInventory();
      const logs = await db.getTransactions();
      setInventory(items);
      setTransactions(logs);
    } catch (err) {
      console.error("Warehouse data load failed:", err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openTxModal = (item: HardwareItem, type: 'in' | 'out') => {
    setSelectedItem(item);
    setActiveModal(type);
    setTxQty(type === 'in' ? 20 : 4);
    setTxSourceOrFitter(type === 'in' ? 'Apex Supplies Ltd' : 'Shahnawaz Khan');
    setTxNotes('');
  };

  const handleTxSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem || txQty <= 0 || !txSourceOrFitter.trim()) return;

    try {
      await db.addTransaction({
        hardware_id: selectedItem.id,
        transaction_type: activeModal === 'in' ? 'IN' : 'OUT',
        quantity: txQty,
        fitter_or_source: txSourceOrFitter,
        notes: txNotes.trim() || null
      });

      // Reload
      await loadData();
      setActiveModal(null);
      setSelectedItem(null);
    } catch (err: any) {
      alert(`Transaction failed: ${err?.message || err}`);
    }
  };

  const handleCreateHardware = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim()) return;

    try {
      const savedItem = await db.saveHardwareItem({
        item_name: newItemName,
        item_type: newItemType,
        color: newItemColor,
        wireframe_url: null,
        current_stock: newItemStock,
        min_stock_alert: newItemMinAlert
      });

      // If opening stock > 0, log a seed transaction
      if (newItemStock > 0) {
        await db.addTransaction({
          hardware_id: savedItem.id,
          transaction_type: 'IN',
          quantity: newItemStock,
          fitter_or_source: 'Initial Stock Entry',
          notes: 'Opening stock added during creation.'
        });
      }

      await loadData();
      setActiveModal(null);
      // Clear fields
      setNewItemName('');
      setNewItemStock(0);
    } catch (err: any) {
      alert(`Failed to save item: ${err?.message || err}`);
    }
  };

  const parseCSV = (text: string) => {
    const lines = text.split(/\r?\n/).filter(line => line.trim() !== '');
    if (lines.length === 0) return [];
    
    const firstLine = lines[0].toLowerCase();
    let headers = ['item_name', 'item_name_hi', 'item_type', 'item_type_hi', 'color', 'current_stock', 'min_stock_alert'];
    let dataLines = lines;
    
    const isHeader = firstLine.includes('item_name') || firstLine.includes('item_type') || firstLine.includes('stock');
    if (isHeader) {
      headers = lines[0].split(',').map(h => h.trim().replace(/^["']|["']$/g, '').toLowerCase());
      dataLines = lines.slice(1);
    }
    
    const results: any[] = [];
    for (const line of dataLines) {
      const values: string[] = [];
      let current = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"' || char === "'") {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          values.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
      values.push(current.trim());
      
      const item: any = {};
      headers.forEach((header, idx) => {
        let val = values[idx] || '';
        val = val.replace(/^["']|["']$/g, '');
        item[header] = val;
      });
      results.push(item);
    }
    return results;
  };

  const handleImportCSV = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      const text = evt.target?.result as string;
      if (!text) return;

      try {
        const parsed = parseCSV(text);
        if (parsed.length === 0) {
          alert("No items found in CSV file.");
          return;
        }

        let importCount = 0;
        for (const raw of parsed) {
          const item_name = raw.item_name || raw.name || '';
          if (!item_name) continue;

          const current_stock = parseInt(raw.current_stock || raw.stock || '0', 10);
          const min_stock_alert = parseInt(raw.min_stock_alert || raw.min_stock || '10', 10);

          const savedItem = await db.saveHardwareItem({
            item_name: item_name,
            item_name_hi: raw.item_name_hi || null,
            item_type: raw.item_type || raw.type || 'Roller',
            item_type_hi: raw.item_type_hi || null,
            color: raw.color || 'Black',
            wireframe_url: null,
            current_stock: isNaN(current_stock) ? 0 : current_stock,
            min_stock_alert: isNaN(min_stock_alert) ? 10 : min_stock_alert
          });

          if (current_stock > 0) {
            await db.addTransaction({
              hardware_id: savedItem.id,
              transaction_type: 'IN',
              quantity: current_stock,
              fitter_or_source: 'CSV Bulk Import',
              notes: 'Imported via CSV file.'
            });
          }
          importCount++;
        }

        alert(`Successfully imported ${importCount} hardware items!`);
        await loadData();
      } catch (err: any) {
        alert("CSV Import error: " + err.message);
      }
    };
    reader.readAsText(file);
    // Reset file input value
    e.target.value = '';
  };

  const handleExportCSV = () => {
    if (inventory.length === 0) {
      alert("No inventory data to export.");
      return;
    }

    const headers = ['item_name', 'item_name_hi', 'item_type', 'item_type_hi', 'color', 'current_stock', 'min_stock_alert'];
    const csvRows = [headers.join(',')];

    for (const item of inventory) {
      const row = [
        `"${item.item_name.replace(/"/g, '""')}"`,
        item.item_name_hi ? `"${item.item_name_hi.replace(/"/g, '""')}"` : '',
        `"${item.item_type.replace(/"/g, '""')}"`,
        item.item_type_hi ? `"${item.item_type_hi.replace(/"/g, '""')}"` : '',
        `"${item.color.replace(/"/g, '""')}"`,
        item.current_stock,
        item.min_stock_alert
      ];
      csvRows.push(row.join(','));
    }

    const csvContent = csvRows.join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `warehouse_inventory_export_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getHardwareTypesList = () => {
    const list = new Set(inventory.map(i => i.item_type));
    return ['All', ...Array.from(list)];
  };

  // Filter logic
  const filteredInventory = inventory.filter(item => {
    const matchesSearch = item.item_name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          item.color.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesType = typeFilter === 'All' || item.item_type === typeFilter;
    return matchesSearch && matchesType;
  });

  // Stock statistics
  const totalStockItems = inventory.length;
  const outOfStockCount = inventory.filter(i => i.current_stock <= 0).length;
  const lowStockCount = inventory.filter(i => i.current_stock > 0 && i.current_stock < i.min_stock_alert).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold font-display text-white">Warehouse Store Hub</h2>
          <p className="text-sm text-slate-400">Track raw hardware stock counts, inward supply restock, and outbound fitter allocations.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {/* Export CSV */}
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 border border-slate-800 text-slate-350 hover:text-white rounded-xl text-xs font-semibold active:scale-95 transition-all cursor-pointer shadow-md"
          >
            <Download className="w-3.5 h-3.5 text-indigo-400" />
            Export CSV
          </button>
          
          {/* Import CSV */}
          <label className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 border border-slate-800 text-slate-350 hover:text-white rounded-xl text-xs font-semibold active:scale-95 transition-all cursor-pointer shadow-md">
            <Upload className="w-3.5 h-3.5 text-indigo-400" />
            Import CSV
            <input
              type="file"
              accept=".csv"
              onChange={handleImportCSV}
              className="hidden"
            />
          </label>

          <button
            onClick={() => setActiveModal('create')}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-semibold shadow-lg shadow-indigo-600/10 active:scale-95 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Hardware Item
          </button>
        </div>
      </div>

      {/* Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-panel rounded-2xl p-5 border border-white/5 flex items-center justify-between">
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Total Items Cataloged</span>
            <p className="text-2xl font-bold font-display text-white mt-1">{totalStockItems}</p>
          </div>
          <div className="p-3 bg-indigo-500/10 text-indigo-400 rounded-xl">
            <Warehouse className="w-6 h-6" />
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 border border-white/5 flex items-center justify-between">
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Critical Low Stock</span>
            <p className="text-2xl font-bold font-display text-amber-400 mt-1">{lowStockCount}</p>
          </div>
          <div className="p-3 bg-amber-500/10 text-amber-400 rounded-xl">
            <BadgeAlert className="w-6 h-6" />
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 border border-white/5 flex items-center justify-between">
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Out of Stock</span>
            <p className="text-2xl font-bold font-display text-red-400 mt-1">{outOfStockCount}</p>
          </div>
          <div className="p-3 bg-red-500/10 text-red-400 rounded-xl">
            <AlertTriangle className="w-6 h-6 animate-pulse" />
          </div>
        </div>
      </div>

      {/* Tab Selectors & Filter bar */}
      <div className="glass-panel rounded-2xl border border-white/5 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex bg-slate-950 p-1 rounded-xl w-fit border border-slate-900">
          <button
            onClick={() => setActiveTab('inventory')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'inventory' 
                ? 'bg-slate-900 text-white shadow' 
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            Inventory List
          </button>
          <button
            onClick={() => setActiveTab('offcuts' as any)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              (activeTab as any) === 'offcuts' 
                ? 'bg-slate-900 text-emerald-400 shadow' 
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Scissors className="w-4 h-4 text-emerald-400" />
            Reusable Offcuts Hub
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'history' 
                ? 'bg-slate-900 text-white shadow' 
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <History className="w-4 h-4" />
            Audit Transaction Log
          </button>
        </div>

        {activeTab === 'inventory' && (
          <div className="flex flex-col sm:flex-row gap-3">
            {/* Search Input */}
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500 pointer-events-none">
                <Search className="w-4 h-4" />
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search inventory..."
                className="pl-9 pr-4 py-2 w-full sm:w-60 bg-slate-950/80 border border-slate-850 rounded-xl text-white text-xs placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            {/* Type selector */}
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-2 bg-slate-950/80 border border-slate-850 rounded-xl text-white text-xs cursor-pointer focus:outline-none"
            >
              {getHardwareTypesList().map(t => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Main Viewport */}
      {activeTab === 'inventory' ? (
        filteredInventory.length === 0 ? (
          <div className="p-12 glass-panel rounded-2xl border border-white/5 text-center text-slate-500">
            No matching items found in warehouse database.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {filteredInventory.map((item) => {
              const isLow = item.current_stock > 0 && item.current_stock < item.min_stock_alert;
              const isOut = item.current_stock <= 0;

              return (
                <div 
                  key={item.id} 
                  className={`glass-panel rounded-2xl p-5 border border-white/5 flex flex-col justify-between glass-panel-hover`}
                >
                  <div>
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <span className="px-2 py-0.5 bg-slate-950 text-slate-400 rounded text-[9px] font-bold uppercase tracking-wider">
                          {item.item_type}
                        </span>
                        <h4 className="text-md font-bold text-white mt-1.5 truncate max-w-[200px]" title={item.item_name}>
                          {item.item_name}
                        </h4>
                        <span className="text-xs text-slate-500 block">Color: {item.color}</span>
                      </div>

                      {/* Stock Alerts indicators */}
                      {isOut ? (
                        <span className="p-2 bg-red-500/10 text-red-400 rounded-xl border border-red-500/20">
                          <AlertTriangle className="w-5 h-5 animate-pulse" />
                        </span>
                      ) : isLow ? (
                        <span className="p-2 bg-amber-500/10 text-amber-400 rounded-xl border border-amber-500/20">
                          <AlertTriangle className="w-5 h-5" />
                        </span>
                      ) : null}
                    </div>

                    {/* Stock status display bar */}
                    <div className="space-y-1.5 my-4">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-400 font-semibold">Stock Count:</span>
                        <span className={`font-bold ${isOut ? 'text-red-400' : isLow ? 'text-amber-400' : 'text-emerald-400'}`}>
                          {item.current_stock} pcs
                        </span>
                      </div>
                      <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-slate-900">
                        <div 
                          className={`h-full rounded-full ${isOut ? 'bg-red-500' : isLow ? 'bg-amber-500' : 'bg-emerald-500'}`}
                          style={{ width: `${Math.min(100, (item.current_stock / Math.max(1, item.min_stock_alert * 2.5)) * 100)}%` }}
                        ></div>
                      </div>
                      <span className="text-[10px] text-slate-500 block">
                        Min stock alert threshold: {item.min_stock_alert} pcs
                      </span>
                    </div>
                  </div>

                  {/* Stock Action Row */}
                  <div className="grid grid-cols-2 gap-2 mt-4 pt-4 border-t border-slate-900/60">
                    <button
                      onClick={() => openTxModal(item, 'in')}
                      className="flex items-center justify-center gap-1.5 py-2 px-3 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 hover:border-emerald-500/40 text-emerald-400 rounded-xl text-xs font-semibold transition-all active:scale-95 cursor-pointer"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" /> Stock IN
                    </button>
                    <button
                      onClick={() => openTxModal(item, 'out')}
                      className="flex items-center justify-center gap-1.5 py-2 px-3 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 hover:border-red-500/40 text-red-400 rounded-xl text-xs font-semibold transition-all active:scale-95 cursor-pointer"
                    >
                      <ArrowDownLeft className="w-3.5 h-3.5" /> Stock OUT
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        /* Reusable Offcuts Hub view */
        (activeTab as any) === 'offcuts' ? (
          <div className="glass-panel rounded-2xl border border-white/5 overflow-hidden shadow-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Scissors className="w-5 h-5 text-emerald-400" /> Reusable Profile Offcut Inventory
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">Offcuts generated from cut jobs (≥800mm). Automatically matched before ordering raw bars.</p>
              </div>
              <span className="bg-emerald-500/10 text-emerald-400 text-xs px-3 py-1 rounded-full border border-emerald-500/20 font-bold font-mono">
                3 Reusable Offcuts Logged
              </span>
            </div>

            <div className="overflow-x-auto border border-slate-800 rounded-xl">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-950 text-slate-400 border-b border-slate-800">
                    <th className="p-3 font-bold uppercase">Profile Code</th>
                    <th className="p-3 font-bold uppercase">Profile Name</th>
                    <th className="p-3 font-bold uppercase text-right">Offcut Length</th>
                    <th className="p-3 font-bold uppercase">Finish</th>
                    <th className="p-3 font-bold uppercase">Location Rack</th>
                    <th className="p-3 font-bold uppercase">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono text-slate-300">
                  <tr className="hover:bg-slate-900/40">
                    <td className="p-3 text-cyan-400 font-bold">APTS-T1</td>
                    <td className="p-3 font-sans text-white font-medium">Outer Track Base</td>
                    <td className="p-3 text-right text-emerald-400 font-bold">1096 mm</td>
                    <td className="p-3 font-sans text-slate-400">Black Anodized</td>
                    <td className="p-3 font-sans text-slate-300">Rack A3</td>
                    <td className="p-3">
                      <span className="bg-emerald-500/20 text-emerald-400 text-[10px] px-2 py-0.5 rounded border border-emerald-500/30 font-bold">AVAILABLE</span>
                    </td>
                  </tr>
                  <tr className="hover:bg-slate-900/40">
                    <td className="p-3 text-cyan-400 font-bold">APTS-TB-4516</td>
                    <td className="p-3 font-sans text-white font-medium">Sash Top/Bottom Rail</td>
                    <td className="p-3 text-right text-emerald-400 font-bold">1420 mm</td>
                    <td className="p-3 font-sans text-slate-400">Silver Anodized</td>
                    <td className="p-3 font-sans text-slate-300">Rack B1</td>
                    <td className="p-3">
                      <span className="bg-emerald-500/20 text-emerald-400 text-[10px] px-2 py-0.5 rounded border border-emerald-500/30 font-bold">AVAILABLE</span>
                    </td>
                  </tr>
                  <tr className="hover:bg-slate-900/40">
                    <td className="p-3 text-cyan-400 font-bold">APTS-SP-4516</td>
                    <td className="p-3 font-sans text-white font-medium">Sash Vertical Style</td>
                    <td className="p-3 text-right text-amber-400 font-bold">950 mm</td>
                    <td className="p-3 font-sans text-slate-400">Black Anodized</td>
                    <td className="p-3 font-sans text-slate-300">Rack A2</td>
                    <td className="p-3">
                      <span className="bg-amber-500/20 text-amber-400 text-[10px] px-2 py-0.5 rounded border border-amber-500/30 font-bold">RESERVED</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        ) :
        /* Audit log view */
        transactions.length === 0 ? (
          <div className="p-12 glass-panel rounded-2xl border border-white/5 text-center text-slate-500">
            No stock transactions recorded in history logs.
          </div>
        ) : (
          <div className="glass-panel rounded-2xl border border-white/5 overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-950 text-slate-400 border-b border-slate-900">
                    <th className="p-4 font-bold uppercase tracking-wider">Date & Time</th>
                    <th className="p-4 font-bold uppercase tracking-wider">Hardware Item</th>
                    <th className="p-4 font-bold uppercase tracking-wider">Type</th>
                    <th className="p-4 font-bold uppercase tracking-wider">Quantity</th>
                    <th className="p-4 font-bold uppercase tracking-wider">Fitter / Supplier</th>
                    <th className="p-4 font-bold uppercase tracking-wider">Audit Comments</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/60">
                  {transactions.map((tx) => {
                    const item = inventory.find(i => i.id === tx.hardware_id);
                    const isIn = tx.transaction_type === 'IN';
                    return (
                      <tr key={tx.id} className="hover:bg-slate-900/20 text-slate-300">
                        <td className="p-4 font-medium text-slate-400">
                          {new Date(tx.created_at || '').toLocaleString()}
                        </td>
                        <td className="p-4 font-semibold text-white">
                          {item?.item_name || 'Deleted Hardware Item'}
                        </td>
                        <td className="p-4">
                          <span className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-[10px] font-bold ${
                            isIn 
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                              : 'bg-red-500/10 text-red-400 border border-red-500/20'
                          }`}>
                            {isIn ? 'STOCK IN' : 'STOCK OUT'}
                          </span>
                        </td>
                        <td className="p-4 font-bold text-white">
                          {tx.quantity} pcs
                        </td>
                        <td className="p-4 text-slate-300 font-medium">
                          {tx.fitter_or_source}
                        </td>
                        <td className="p-4 text-slate-400 max-w-[200px] truncate" title={tx.notes || ''}>
                          {tx.notes || '-'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      {/* Stock IN / OUT Adjustment Modal */}
      {activeModal && selectedItem && (activeModal === 'in' || activeModal === 'out') && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="w-full max-w-md glass-panel rounded-2xl border border-white/10 p-6 shadow-2xl space-y-5 animate-scale-up">
            <div className="flex items-center justify-between pb-3 border-b border-slate-900">
              <h3 className="font-bold text-white text-md flex items-center gap-1.5">
                {activeModal === 'in' ? <ArrowUpRight className="w-5 h-5 text-emerald-400" /> : <ArrowDownLeft className="w-5 h-5 text-red-400" />}
                {activeModal === 'in' ? 'Restock Inward Transaction' : 'Deduct Outward Allocation'}
              </h3>
              <button 
                onClick={() => { setActiveModal(null); setSelectedItem(null); }}
                className="p-1 hover:bg-slate-900 rounded-lg text-slate-500 hover:text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-slate-950 rounded-xl border border-slate-900 text-xs">
              <span className="text-slate-500 uppercase tracking-widest text-[9px] font-bold block">Selected item</span>
              <span className="text-white font-bold block mt-0.5">{selectedItem.item_name}</span>
              <div className="flex justify-between text-slate-400 mt-1">
                <span>Color: {selectedItem.color}</span>
                <span>Current stock: {selectedItem.current_stock} pcs</span>
              </div>
            </div>

            <form onSubmit={handleTxSubmit} className="space-y-4">
              <div>
                <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1.5">Adjust Quantity (pcs)</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={txQty}
                  onChange={(e) => setTxQty(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full px-4 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white text-sm focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1.5">
                  {activeModal === 'in' ? 'Supplier Invoice / Source' : 'Recipient Fitter / Job Site'}
                </label>
                <input
                  type="text"
                  required
                  value={txSourceOrFitter}
                  onChange={(e) => setTxSourceOrFitter(e.target.value)}
                  placeholder={activeModal === 'in' ? 'e.g. Apex Suppliers Inv-883' : 'e.g. Shahnawaz Khan (Site #2)'}
                  className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 text-sm focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1.5">Audit Log Comments</label>
                <textarea
                  value={txNotes}
                  onChange={(e) => setTxNotes(e.target.value)}
                  placeholder="Details for logs..."
                  rows={2}
                  className="w-full px-4 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 text-sm focus:outline-none resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => { setActiveModal(null); setSelectedItem(null); }}
                  className="px-4 py-2.5 bg-slate-900 border border-slate-800 hover:bg-slate-850 text-slate-400 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`px-5 py-2.5 text-white rounded-xl text-xs font-bold shadow-lg cursor-pointer ${
                    activeModal === 'in' 
                      ? 'bg-emerald-600 hover:bg-emerald-505 shadow-emerald-600/10' 
                      : 'bg-red-600 hover:bg-red-505 shadow-red-600/10'
                  }`}
                >
                  {activeModal === 'in' ? 'Inward Stock Log' : 'Deduct Stock Log'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Hardware Modal */}
      {activeModal === 'create' && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="w-full max-w-md glass-panel rounded-2xl border border-white/10 p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-900">
              <h3 className="font-bold text-white text-md flex items-center gap-1.5">
                <Plus className="w-5 h-5 text-indigo-400" />
                Add New Hardware Item
              </h3>
              <button 
                onClick={() => setActiveModal(null)}
                className="p-1 hover:bg-slate-900 rounded-lg text-slate-500 hover:text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateHardware} className="space-y-4">
              <div>
                <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1.5">Item Name</label>
                <input
                  type="text"
                  required
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  placeholder="e.g. Premium Sliding roller"
                  className="w-full px-4 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white text-sm focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1.5">Item Type</label>
                  <select
                    value={newItemType}
                    onChange={(e) => setNewItemType(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs cursor-pointer focus:outline-none"
                  >
                    <option value="Roller">Roller</option>
                    <option value="Stripping">Stripping</option>
                    <option value="Joint">Joint</option>
                    <option value="Fastener">Fastener</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1.5">Color</label>
                  <input
                    type="text"
                    required
                    value={newItemColor}
                    onChange={(e) => setNewItemColor(e.target.value)}
                    placeholder="e.g. Silver"
                    className="w-full px-4 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1.5">Opening Stock</label>
                  <input
                    type="number"
                    min={0}
                    value={newItemStock}
                    onChange={(e) => setNewItemStock(Math.max(0, parseInt(e.target.value) || 0))}
                    className="w-full px-4 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1.5">Min Stock Alert</label>
                  <input
                    type="number"
                    min={1}
                    value={newItemMinAlert}
                    onChange={(e) => setNewItemMinAlert(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full px-4 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2.5 bg-slate-900 border border-slate-800 hover:bg-slate-850 text-slate-400 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-505 text-white rounded-xl text-xs font-bold shadow-lg shadow-indigo-600/10 cursor-pointer"
                >
                  Create Hardware Item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
