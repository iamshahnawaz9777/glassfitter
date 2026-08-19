import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { ProfileSystemSeries, FabricatorSystem } from '../types/profile';
import { NAKODA_PROFILE_SAMPLES } from '../data/profileSeed';

// Types
export interface WindowType {
  id: string;
  name: string;
  name_hi?: string | null;
  tracks: number;
  width_formula: string;
  height_formula: string;
  glass_deduction_constant: number;
  created_at?: string;
}

export interface HardwareItem {
  id: string;
  item_name: string;
  item_name_hi?: string | null;
  item_type: string;
  item_type_hi?: string | null;
  color: string;
  wireframe_url: string | null;
  current_stock: number;
  min_stock_alert: number;
  created_at?: string;
}

export interface WindowHardwareMapping {
  id: string;
  window_type_id: string;
  hardware_id: string;
  quantity_required: number;
}

export interface AssemblyStep {
  id: string;
  window_type_id: string;
  step_number: number;
  title: string;
  title_hi?: string | null;
  instruction_template: string;
  instruction_template_hi?: string | null;
  checkpoint_note: string | null;
  step_image_url?: string | null;
  created_at?: string;
}

export interface InventoryTransaction {
  id: string;
  hardware_id: string;
  transaction_type: 'IN' | 'OUT';
  quantity: number;
  fitter_or_source: string;
  notes: string | null;
  language_used?: string | null;
  created_at?: string;
}

// ----------------------------------------------------
// DEFAULT SEED DATA
// ----------------------------------------------------
const DEFAULT_WINDOW_TYPES: WindowType[] = [
  {
    id: 'wt-1',
    name: '3-Track Glassology Bhopal (65mm Face)',
    tracks: 3,
    width_formula: '(W - 14) / 2',
    height_formula: 'H - 75',
    glass_deduction_constant: 106,
  },
  {
    id: 'wt-2',
    name: '2-Track Glassology Bhopal (50mm Face)',
    tracks: 2,
    width_formula: '(W - 10) / 2',
    height_formula: 'H - 60',
    glass_deduction_constant: 90,
  },
  {
    id: 'wt-3',
    name: 'Fixed Glazing (Slim Section)',
    tracks: 1,
    width_formula: 'W - 20',
    height_formula: 'H - 20',
    glass_deduction_constant: 30,
  }
];

const DEFAULT_HARDWARE_ITEMS: HardwareItem[] = [
  {
    id: 'hw-1',
    item_name: 'Nylon Roller (Heavy-Duty)',
    item_type: 'Roller',
    color: 'Black',
    wireframe_url: null,
    current_stock: 45,
    min_stock_alert: 15,
  },
  {
    id: 'hw-2',
    item_name: 'Heavy-Duty Double Steel Roller',
    item_type: 'Roller',
    color: 'Silver',
    wireframe_url: null,
    current_stock: 8,
    min_stock_alert: 12,
  },
  {
    id: 'hw-3',
    item_name: 'Wool Pile / Weather Stripping',
    item_type: 'Stripping',
    color: 'Grey',
    wireframe_url: null,
    current_stock: 120,
    min_stock_alert: 30,
  },
  {
    id: 'hw-4',
    item_name: 'Rubber Weather Gasket',
    item_type: 'Stripping',
    color: 'Black',
    wireframe_url: null,
    current_stock: 5,
    min_stock_alert: 20,
  },
  {
    id: 'hw-5',
    item_name: 'L-Key Corner Joints',
    item_type: 'Joint',
    color: 'Silver',
    wireframe_url: null,
    current_stock: 200,
    min_stock_alert: 40,
  },
  {
    id: 'hw-6',
    item_name: 'Star Fastening Screws (Box)',
    item_type: 'Fastener',
    color: 'Zinc',
    wireframe_url: null,
    current_stock: 350,
    min_stock_alert: 100,
  }
];

const DEFAULT_HARDWARE_MAPPINGS: WindowHardwareMapping[] = [
  // Mappings for wt-1 (3-Track)
  { id: 'm-1', window_type_id: 'wt-1', hardware_id: 'hw-1', quantity_required: 4 },
  { id: 'm-2', window_type_id: 'wt-1', hardware_id: 'hw-3', quantity_required: 1 },
  { id: 'm-3', window_type_id: 'wt-1', hardware_id: 'hw-5', quantity_required: 8 },
  { id: 'm-4', window_type_id: 'wt-1', hardware_id: 'hw-6', quantity_required: 16 },

  // Mappings for wt-2 (2-Track)
  { id: 'm-5', window_type_id: 'wt-2', hardware_id: 'hw-1', quantity_required: 4 },
  { id: 'm-6', window_type_id: 'wt-2', hardware_id: 'hw-4', quantity_required: 1 },
  { id: 'm-7', window_type_id: 'wt-2', hardware_id: 'hw-5', quantity_required: 4 },
  { id: 'm-8', window_type_id: 'wt-2', hardware_id: 'hw-6', quantity_required: 8 },

  // Mappings for wt-3 (Fixed)
  { id: 'm-9', window_type_id: 'wt-3', hardware_id: 'hw-4', quantity_required: 1 },
  { id: 'm-10', window_type_id: 'wt-3', hardware_id: 'hw-6', quantity_required: 6 }
];

const DEFAULT_ASSEMBLY_STEPS: AssemblyStep[] = [
  // Steps for wt-1 (3-Track)
  {
    id: 'step-1',
    window_type_id: 'wt-1',
    step_number: 1,
    title: 'Outer Frame Cutting',
    instruction_template: 'Cut the 3-Track outer frame rails. Width = {{outer_W}}mm, Height = {{outer_H}}mm. Ensure a perfect 90-degree corner mitering for on-site alignment.',
    checkpoint_note: 'Double-check wall squareness before cutting outer profile frame rails.'
  },
  {
    id: 'step-2',
    window_type_id: 'wt-1',
    step_number: 2,
    title: 'Shutter Rail Cutting',
    instruction_template: 'Cut the sliding shutter horizontal rails and vertical styles. Shutter Width = {{shutter_W}}mm, Shutter Height = {{shutter_H}}mm.',
    checkpoint_note: 'Verify height deduction constant matches the 65mm face profile.'
  },
  {
    id: 'step-3',
    window_type_id: 'wt-1',
    step_number: 3,
    title: 'Glass Panel Cutting',
    instruction_template: 'Cut the glass sheets to size. Glass Width = {{glass_W}}mm ({{shutter_W}}mm - 106mm), Glass Height = {{glass_H}}mm ({{shutter_H}}mm - 106mm).',
    checkpoint_note: 'Clean edges and apply safety tape before inserting into shutter gasket.'
  },
  {
    id: 'step-4',
    window_type_id: 'wt-1',
    step_number: 4,
    title: 'Stripping & Gasket Application',
    instruction_template: 'Fit grey wool pile brush stripping along the shutter grooves. Insert black rubber gaskets in the glass channels.',
    checkpoint_note: 'Do not stretch rubber; leave 5mm extra padding at corners.'
  },
  {
    id: 'step-5',
    window_type_id: 'wt-1',
    step_number: 5,
    title: 'Corner Key Assembly',
    instruction_template: 'Install L-Key corner joints into the vertical styles. Connect horizontal rails and styles together.',
    checkpoint_note: 'Use 4 corner joints per shutter panel (total 8 or 12 joints).'
  },
  {
    id: 'step-6',
    window_type_id: 'wt-1',
    step_number: 6,
    title: 'Roller & Screw Fastening',
    instruction_template: 'Mount Nylon Rollers at the bottom of each sliding shutter. Secure each roller using Star Screws.',
    checkpoint_note: 'Test roller rotation by hand before tightening completely.'
  },
  {
    id: 'step-7',
    window_type_id: 'wt-1',
    step_number: 7,
    title: 'Erection & Track Leveling',
    instruction_template: 'Mount the completed outer frame to the wall opening. Fit the completed shutters into the tracks. Adjust bottom rollers for level sliding.',
    checkpoint_note: 'Ensure shutters slide smoothly without dragging on the center tracks.'
  },

  // Steps for wt-2 (2-Track)
  {
    id: 'step-8',
    window_type_id: 'wt-2',
    step_number: 1,
    title: 'Outer Frame Prep',
    instruction_template: 'Cut outer frame sections to W = {{outer_W}}mm, H = {{outer_H}}mm.',
    checkpoint_note: 'Take diagonal measurements to check for squareness.'
  },
  {
    id: 'step-9',
    window_type_id: 'wt-2',
    step_number: 2,
    title: 'Shutter Cutting',
    instruction_template: 'Cut shutter styles and rails. Shutter Width = {{shutter_W}}mm, Shutter Height = {{shutter_H}}mm.',
    checkpoint_note: 'Use 50mm face section parameters.'
  },
  {
    id: 'step-10',
    window_type_id: 'wt-2',
    step_number: 3,
    title: 'Glass Panel Prep',
    instruction_template: 'Cut glass sheets to size. Glass Width = {{glass_W}}mm ({{shutter_W}}mm - 90mm), Glass Height = {{glass_H}}mm ({{shutter_H}}mm - 90mm).',
    checkpoint_note: 'Add glass spacers to prevent rattles.'
  }
];

const DEFAULT_TRANSACTIONS: InventoryTransaction[] = [
  {
    id: 't-1',
    hardware_id: 'hw-1',
    transaction_type: 'IN',
    quantity: 100,
    fitter_or_source: 'Apex Supplier Inv-3921',
    notes: 'Restocked premium black nylon rollers.',
    created_at: new Date(Date.now() - 3600000 * 24 * 5).toISOString(),
  },
  {
    id: 't-2',
    hardware_id: 'hw-1',
    transaction_type: 'OUT',
    quantity: 55,
    fitter_or_source: 'Shahnawaz Khan',
    notes: 'Used for Jahangirabad Office Site Project.',
    created_at: new Date(Date.now() - 3600000 * 24 * 2).toISOString(),
  },
  {
    id: 't-3',
    hardware_id: 'hw-2',
    transaction_type: 'IN',
    quantity: 20,
    fitter_or_source: 'Apex Supplier Inv-3925',
    notes: 'Double rollers for heavy-duty shutters.',
    created_at: new Date(Date.now() - 3600000 * 24 * 1).toISOString(),
  },
  {
    id: 't-4',
    hardware_id: 'hw-2',
    transaction_type: 'OUT',
    quantity: 12,
    fitter_or_source: 'Nadeem Khan',
    notes: 'Bhopal Hospital sliding entrance shutters.',
    created_at: new Date(Date.now() - 3600000 * 12).toISOString(),
  }
];

// ----------------------------------------------------
// SUPABASE CLIENT SETUP
// ----------------------------------------------------
const supabaseUrl = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.VITE_SUPABASE_URL : undefined;
const supabaseAnonKey = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.VITE_SUPABASE_ANON_KEY : undefined;

export const hasSupabaseConfig = !!(supabaseUrl && supabaseAnonKey && supabaseUrl !== 'YOUR_SUPABASE_URL');

let supabase: SupabaseClient | null = null;
if (hasSupabaseConfig) {
  try {
    supabase = createClient(supabaseUrl, supabaseAnonKey);
    console.log("Supabase client initialized successfully.");
  } catch (error) {
    console.error("Failed to initialize Supabase client:", error);
  }
} else {
  console.warn("VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY not configured. Running in Local Storage Mode.");
}

// ----------------------------------------------------
// LOCAL SQL (DUCKDB) DATABASE API CLIENT
// ----------------------------------------------------
let localServerActive = false;
const LOCAL_API_URL = 'http://localhost:3001/api';

const localApi = async (path: string, options?: RequestInit) => {
  const res = await fetch(`${LOCAL_API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers
    }
  });
  if (!res.ok) throw new Error(`Local API error: ${res.statusText}`);
  return res.json();
};

const probeLocalServer = async () => {
  try {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), 150);
    const res = await fetch(`${LOCAL_API_URL}/health`, { signal: controller.signal });
    clearTimeout(id);
    if (res.ok) {
      const data = await res.json();
      localServerActive = data.database === 'duckdb';
    } else {
      localServerActive = false;
    }
  } catch (e) {
    localServerActive = false;
  }
};

probeLocalServer();

// Periodically probe the database server to adapt to status updates
setInterval(probeLocalServer, 5000);

const tryLocal = async <T>(path: string, options?: RequestInit): Promise<T | null> => {
  if (!localServerActive) return null;
  try {
    return await localApi(path, options);
  } catch (err) {
    console.warn("Local SQL database server error, falling back:", err);
    localServerActive = false;
    return null;
  }
};

// ----------------------------------------------------
// LOCAL STORAGE CONTROLLER
// ----------------------------------------------------
class LocalDatabase {
  private initKey(key: string, defaultValue: any) {
    if (typeof localStorage !== 'undefined' && !localStorage.getItem(key)) {
      localStorage.setItem(key, JSON.stringify(defaultValue));
    }
  }

  constructor() {
    this.initKey('wt_window_types', DEFAULT_WINDOW_TYPES);
    this.initKey('wt_hardware_inventory', DEFAULT_HARDWARE_ITEMS);
    this.initKey('wt_hardware_mapping', DEFAULT_HARDWARE_MAPPINGS);
    this.initKey('wt_assembly_steps', DEFAULT_ASSEMBLY_STEPS);
    this.initKey('wt_transactions', DEFAULT_TRANSACTIONS);
  }

  // Window Types
  getWindowTypes(): WindowType[] {
    return JSON.parse(localStorage.getItem('wt_window_types') || '[]');
  }

  saveWindowType(wt: WindowType): WindowType {
    const list = this.getWindowTypes();
    const existingIndex = list.findIndex(item => item.id === wt.id);
    const newWt = { ...wt, created_at: wt.created_at || new Date().toISOString() };
    if (existingIndex > -1) {
      list[existingIndex] = newWt;
    } else {
      newWt.id = wt.id || `wt-${Math.random().toString(36).substr(2, 9)}`;
      list.push(newWt);
    }
    localStorage.setItem('wt_window_types', JSON.stringify(list));
    return newWt;
  }

  deleteWindowType(id: string): void {
    const list = this.getWindowTypes().filter(item => item.id !== id);
    localStorage.setItem('wt_window_types', JSON.stringify(list));
    // Cascade delete mappings and steps
    const mappings = this.getHardwareMappings().filter(item => item.window_type_id !== id);
    localStorage.setItem('wt_hardware_mapping', JSON.stringify(mappings));
    const steps = this.getAssemblySteps().filter(item => item.window_type_id !== id);
    localStorage.setItem('wt_assembly_steps', JSON.stringify(steps));
  }

  // Hardware Inventory
  getHardwareInventory(): HardwareItem[] {
    return JSON.parse(localStorage.getItem('wt_hardware_inventory') || '[]');
  }

  saveHardwareItem(item: HardwareItem): HardwareItem {
    const list = this.getHardwareInventory();
    const existingIndex = list.findIndex(h => h.id === item.id);
    const newItem = { ...item, created_at: item.created_at || new Date().toISOString() };
    if (existingIndex > -1) {
      list[existingIndex] = newItem;
    } else {
      newItem.id = item.id || `hw-${Math.random().toString(36).substr(2, 9)}`;
      list.push(newItem);
    }
    localStorage.setItem('wt_hardware_inventory', JSON.stringify(list));
    return newItem;
  }

  deleteHardwareItem(id: string): void {
    const list = this.getHardwareInventory().filter(item => item.id !== id);
    localStorage.setItem('wt_hardware_inventory', JSON.stringify(list));
    // Cascade delete mappings
    const mappings = this.getHardwareMappings().filter(item => item.hardware_id !== id);
    localStorage.setItem('wt_hardware_mapping', JSON.stringify(mappings));
  }

  // Hardware Mappings
  getHardwareMappings(): WindowHardwareMapping[] {
    return JSON.parse(localStorage.getItem('wt_hardware_mapping') || '[]');
  }

  saveHardwareMappings(windowTypeId: string, mappings: Omit<WindowHardwareMapping, 'id'>[]): void {
    let allMappings = this.getHardwareMappings();
    // Clear old mappings for this window type
    allMappings = allMappings.filter(m => m.window_type_id !== windowTypeId);

    // Add new ones
    const newMappings = mappings.map(m => ({
      ...m,
      id: `m-${Math.random().toString(36).substr(2, 9)}`
    }));
    allMappings.push(...newMappings);

    localStorage.setItem('wt_hardware_mapping', JSON.stringify(allMappings));
  }

  // Assembly Steps
  getAssemblySteps(): AssemblyStep[] {
    return JSON.parse(localStorage.getItem('wt_assembly_steps') || '[]');
  }

  saveAssemblySteps(windowTypeId: string, steps: Omit<AssemblyStep, 'id'>[]): void {
    let allSteps = this.getAssemblySteps();
    // Clear old steps for this window type
    allSteps = allSteps.filter(s => s.window_type_id !== windowTypeId);

    // Add new ones
    const newSteps = steps.map(s => ({
      ...s,
      id: `step-${Math.random().toString(36).substr(2, 9)}`,
      created_at: new Date().toISOString()
    }));
    allSteps.push(...newSteps);

    localStorage.setItem('wt_assembly_steps', JSON.stringify(allSteps));
  }

  // Transactions
  getTransactions(): InventoryTransaction[] {
    return JSON.parse(localStorage.getItem('wt_transactions') || '[]');
  }

  addTransaction(tx: Omit<InventoryTransaction, 'id' | 'created_at'>): InventoryTransaction {
    const list = this.getTransactions();
    const id = `tx-${Math.random().toString(36).substr(2, 9)}`;
    const created_at = new Date().toISOString();
    const newTx: InventoryTransaction = { ...tx, id, created_at };
    list.unshift(newTx); // Newest first
    localStorage.setItem('wt_transactions', JSON.stringify(list));

    // Update stock levels on hardware item
    const inventory = this.getHardwareInventory();
    const index = inventory.findIndex(item => item.id === tx.hardware_id);
    if (index > -1) {
      if (tx.transaction_type === 'IN') {
        inventory[index].current_stock += tx.quantity;
      } else if (tx.transaction_type === 'OUT') {
        inventory[index].current_stock = Math.max(0, inventory[index].current_stock - tx.quantity);
      }
      localStorage.setItem('wt_hardware_inventory', JSON.stringify(inventory));
    }

    return newTx;
  }
}

const localDb = new LocalDatabase();

// ----------------------------------------------------
// UNIFIED DATA CONTROLLER (SUPABASE + LOCAL STORAGE MOCK)
// ----------------------------------------------------
export const db = {
  // Check Mode
  isSupabaseEnabled: (): boolean => {
    return hasSupabaseConfig && supabase !== null;
  },

  isLocalServerEnabled: (): boolean => {
    return localServerActive;
  },

  // Window Types
  getWindowTypes: async (): Promise<WindowType[]> => {
    const localData = await tryLocal<WindowType[]>('/window-types');
    if (localData !== null) return localData;

    if (supabase) {
      const { data, error } = await supabase
        .from('window_types')
        .select('*')
        .order('name');
      if (!error && data) return data;
      console.error("Supabase error, falling back to localStorage:", error);
    }
    return localDb.getWindowTypes();
  },

  saveWindowType: async (
    wt: Omit<WindowType, 'id'> & { id?: string },
    mappings: Omit<WindowHardwareMapping, 'id' | 'window_type_id'>[],
    steps: Omit<AssemblyStep, 'id' | 'window_type_id'>[]
  ): Promise<WindowType> => {
    const localData = await tryLocal<WindowType>('/window-types', {
      method: 'POST',
      body: JSON.stringify({ ...wt, mappings, steps })
    });
    if (localData !== null) return localData;

    if (supabase) {
      try {
        let savedWt: WindowType;
        if (wt.id) {
          const { data, error } = await supabase
            .from('window_types')
            .update({
              name: wt.name,
              tracks: wt.tracks,
              width_formula: wt.width_formula,
              height_formula: wt.height_formula,
              glass_deduction_constant: wt.glass_deduction_constant
            })
            .eq('id', wt.id)
            .select()
            .single();
          if (error) throw error;
          savedWt = data;
        } else {
          const { data, error } = await supabase
            .from('window_types')
            .insert({
              name: wt.name,
              tracks: wt.tracks,
              width_formula: wt.width_formula,
              height_formula: wt.height_formula,
              glass_deduction_constant: wt.glass_deduction_constant
            })
            .select()
            .single();
          if (error) throw error;
          savedWt = data;
        }

        // Clean out existing mapping rows
        await supabase.from('window_hardware_mapping').delete().eq('window_type_id', savedWt.id);
        // Add new mappings
        if (mappings.length > 0) {
          const { error: mError } = await supabase.from('window_hardware_mapping').insert(
            mappings.map(m => ({
              window_type_id: savedWt.id,
              hardware_id: m.hardware_id,
              quantity_required: m.quantity_required
            }))
          );
          if (mError) throw mError;
        }

        // Clean out existing assembly steps
        await supabase.from('window_assembly_steps').delete().eq('window_type_id', savedWt.id);
        // Add new steps
        if (steps.length > 0) {
          const { error: sError } = await supabase.from('window_assembly_steps').insert(
            steps.map(s => ({
              window_type_id: savedWt.id,
              step_number: s.step_number,
              title: s.title,
              instruction_template: s.instruction_template,
              checkpoint_note: s.checkpoint_note
            }))
          );
          if (sError) throw sError;
        }

        return savedWt;
      } catch (error) {
        console.error("Supabase Save Error, falling back to localStorage:", error);
      }
    }

    // Local DB Fallback
    const savedLocalWt = localDb.saveWindowType(wt as WindowType);
    localDb.saveHardwareMappings(savedLocalWt.id, mappings.map(m => ({ ...m, window_type_id: savedLocalWt.id })));
    localDb.saveAssemblySteps(savedLocalWt.id, steps.map(s => ({ ...s, window_type_id: savedLocalWt.id })));
    return savedLocalWt;
  },

  deleteWindowType: async (id: string): Promise<boolean> => {
    const localData = await tryLocal<{ success: boolean }>(`/window-types/${id}`, {
      method: 'DELETE'
    });
    if (localData !== null) return localData.success;

    if (supabase) {
      const { error } = await supabase.from('window_types').delete().eq('id', id);
      if (!error) return true;
      console.error("Supabase delete failed, falling back to localStorage:", error);
    }
    localDb.deleteWindowType(id);
    return true;
  },

  // Hardware Inventory
  getHardwareInventory: async (): Promise<HardwareItem[]> => {
    const localData = await tryLocal<HardwareItem[]>('/hardware-inventory');
    if (localData !== null) return localData;

    if (supabase) {
      const { data, error } = await supabase
        .from('hardware_inventory')
        .select('*')
        .order('item_name');
      if (!error && data) return data;
      console.error("Supabase error, falling back to localStorage:", error);
    }
    return localDb.getHardwareInventory();
  },

  saveHardwareItem: async (item: Omit<HardwareItem, 'id'> & { id?: string }): Promise<HardwareItem> => {
    const localData = await tryLocal<HardwareItem>('/hardware-inventory', {
      method: 'POST',
      body: JSON.stringify(item)
    });
    if (localData !== null) return localData;

    if (supabase) {
      if (item.id) {
        const { data, error } = await supabase
          .from('hardware_inventory')
          .update(item)
          .eq('id', item.id)
          .select()
          .single();
        if (!error && data) return data;
        console.error("Supabase update error:", error);
      } else {
        const { data, error } = await supabase
          .from('hardware_inventory')
          .insert(item)
          .select()
          .single();
        if (!error && data) return data;
        console.error("Supabase insert error:", error);
      }
    }
    return localDb.saveHardwareItem(item as HardwareItem);
  },

  deleteHardwareItem: async (id: string): Promise<boolean> => {
    const localData = await tryLocal<{ success: boolean }>(`/hardware-inventory/${id}`, {
      method: 'DELETE'
    });
    if (localData !== null) return localData.success;

    if (supabase) {
      const { error } = await supabase.from('hardware_inventory').delete().eq('id', id);
      if (!error) return true;
      console.error("Supabase delete failed, falling back to localStorage:", error);
    }
    localDb.deleteHardwareItem(id);
    return true;
  },

  // Hardware Mappings for a Window Type
  getHardwareMappings: async (windowTypeId?: string): Promise<WindowHardwareMapping[]> => {
    const queryPath = windowTypeId ? `/hardware-mappings?window_type_id=${windowTypeId}` : '/hardware-mappings';
    const localData = await tryLocal<WindowHardwareMapping[]>(queryPath);
    if (localData !== null) return localData;

    if (supabase) {
      let query = supabase.from('window_hardware_mapping').select('*');
      if (windowTypeId) {
        query = query.eq('window_type_id', windowTypeId);
      }
      const { data, error } = await query;
      if (!error && data) return data;
      console.error("Supabase error mapping, falling back to localStorage:", error);
    }
    const mappings = localDb.getHardwareMappings();
    return windowTypeId ? mappings.filter(m => m.window_type_id === windowTypeId) : mappings;
  },

  // Assembly Steps for a Window Type
  getAssemblySteps: async (windowTypeId?: string): Promise<AssemblyStep[]> => {
    const queryPath = windowTypeId ? `/assembly-steps?window_type_id=${windowTypeId}` : '/assembly-steps';
    const localData = await tryLocal<AssemblyStep[]>(queryPath);
    if (localData !== null) {
      return localData.sort((a, b) => a.step_number - b.step_number);
    }

    if (supabase) {
      let query = supabase.from('window_assembly_steps').select('*').order('step_number');
      if (windowTypeId) {
        query = query.eq('window_type_id', windowTypeId);
      }
      const { data, error } = await query;
      if (!error && data) return data;
      console.error("Supabase error steps, falling back to localStorage:", error);
    }
    const steps = localDb.getAssemblySteps();
    const filteredSteps = windowTypeId ? steps.filter(s => s.window_type_id === windowTypeId) : steps;
    return filteredSteps.sort((a, b) => a.step_number - b.step_number);
  },

  // Transactions
  getTransactions: async (): Promise<InventoryTransaction[]> => {
    const localData = await tryLocal<InventoryTransaction[]>('/transactions');
    if (localData !== null) return localData;

    if (supabase) {
      const { data, error } = await supabase
        .from('inventory_transactions')
        .select('*')
        .order('created_at', { ascending: false });
      if (!error && data) return data;
      console.error("Supabase error, falling back to localStorage:", error);
    }
    return localDb.getTransactions();
  },

  addTransaction: async (tx: Omit<InventoryTransaction, 'id' | 'created_at'>): Promise<InventoryTransaction> => {
    const localData = await tryLocal<InventoryTransaction>('/transactions', {
      method: 'POST',
      body: JSON.stringify(tx)
    });
    if (localData !== null) return localData;

    if (supabase) {
      const { data, error } = await supabase
        .from('inventory_transactions')
        .insert(tx)
        .select()
        .single();
      if (!error && data) return data;
      console.error("Supabase error, falling back to localStorage:", error);
    }
    return localDb.addTransaction(tx);
  },

  // Settings & DB Management
  getSettings: async (): Promise<{ db_dir: string; db_file: string }> => {
    const localData = await tryLocal<{ db_dir: string; db_file: string }>('/settings');
    if (localData !== null) return localData;
    return { db_dir: 'In-Browser (N/A)', db_file: 'LocalStorage' };
  },

  updateSettings: async (db_dir: string): Promise<boolean> => {
    const localData = await tryLocal<{ success: boolean }>('/settings', {
      method: 'POST',
      body: JSON.stringify({ db_dir })
    });
    if (localData !== null) return localData.success;
    throw new Error("Local SQL server is not active. Settings cannot be saved.");
  },

  importDatabase: async (file: File): Promise<boolean> => {
    const buffer = await file.arrayBuffer();
    const res = await fetch('http://localhost:3001/api/database/import', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream'
      },
      body: buffer
    });
    if (!res.ok) {
      try {
        const err = await res.json();
        throw new Error(err.error || "Failed to import database.");
      } catch (e) {
        throw new Error("Failed to import database file.");
      }
    }
    return true;
  },

  selectFolder: async (): Promise<{ path?: string; cancelled?: boolean }> => {
    const res = await fetch('http://localhost:3001/api/database/select-folder', { method: 'POST' });
    if (!res.ok) throw new Error("Failed to open folder picker on local server.");
    return await res.json();
  },

  createBackup: async (): Promise<{ success: boolean; backup_file: string; name: string }> => {
    const res = await fetch('http://localhost:3001/api/database/backup', { method: 'POST' });
    if (!res.ok) throw new Error("Failed to create database backup.");
    return await res.json();
  },

  getBackups: async (): Promise<{ name: string; size: number; createdAt: string }[]> => {
    const res = await fetch('http://localhost:3001/api/database/backups');
    if (!res.ok) throw new Error("Failed to get backups list.");
    return await res.json();
  },

  restoreBackup: async (name: string): Promise<boolean> => {
    const res = await fetch('http://localhost:3001/api/database/backups/restore', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ name })
    });
    if (!res.ok) throw new Error("Failed to restore database from backup.");
    const data = await res.json();
    return data.success;
  },

  uploadImage: async (file: File): Promise<string> => {
    // 1. If local SQL API is active
    if (localServerActive) {
      const fileExt = file.name.split('.').pop();
      const res = await fetch('http://localhost:3001/api/upload', {
        method: 'POST',
        headers: {
          'Content-Type': file.type,
          'X-File-Extension': fileExt || 'png'
        },
        body: file
      });
      if (!res.ok) throw new Error("Failed to upload image to local server.");
      const data = await res.json();
      return `http://localhost:3001${data.publicUrl}`;
    }

    // 2. If Supabase is active
    if (supabase) {
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substr(2, 5)}.${fileExt}`;
      const filePath = `assembly-steps/${fileName}`;
      const { error } = await supabase.storage
        .from('window-assets')
        .upload(filePath, file);
      if (error) throw error;
      const { data: urlData } = supabase.storage.from('window-assets').getPublicUrl(filePath);
      return urlData.publicUrl;
    }

    // 3. Fallback for offline mode: return Object URL
    return URL.createObjectURL(file);
  },

  updateAssemblyStep: async (id: string, stepData: any): Promise<boolean> => {
    // 1. Try local SQL API
    const localData = await tryLocal<{ success: boolean }>(`/assembly-steps/${id}`, {
      method: 'PUT',
      body: JSON.stringify(stepData)
    });
    if (localData !== null) return localData.success;

    // 2. Try Supabase
    if (supabase) {
      const { error } = await supabase
        .from('window_assembly_steps')
        .update(stepData)
        .eq('id', id);
      if (!error) return true;
      throw error;
    }

    // 3. Try Local Storage Fallback
    const allSteps = localDb.getAssemblySteps();
    const index = allSteps.findIndex(s => s.id === id);
    if (index > -1) {
      allSteps[index] = { ...allSteps[index], ...stepData };
      localStorage.setItem('wt_assembly_steps', JSON.stringify(allSteps));
      return true;
    }
    return false;
  },

  getProfileSeries: async (): Promise<ProfileSystemSeries[]> => {
    const data = await tryLocal<ProfileSystemSeries[]>('/profiles');
    if (data && data.length > 0) return data;
    const saved = localStorage.getItem('wt_profile_series');
    if (saved) {
      try { return JSON.parse(saved); } catch { /* ignore */ }
    }
    return NAKODA_PROFILE_SAMPLES;
  },

  saveProfileSeries: async (profile: ProfileSystemSeries): Promise<void> => {
    const res = await tryLocal<{ success: boolean }>('/profiles', {
      method: 'POST',
      body: JSON.stringify(profile)
    });
    if (res === null) {
      const saved = localStorage.getItem('wt_profile_series');
      let list: ProfileSystemSeries[] = saved ? JSON.parse(saved) : [...NAKODA_PROFILE_SAMPLES];
      const idx = list.findIndex(p => p.id === profile.id);
      if (idx > -1) list[idx] = profile;
      else list.push(profile);
      localStorage.setItem('wt_profile_series', JSON.stringify(list));
    }
  },

  getFabricatorSystems: async (): Promise<FabricatorSystem[]> => {
    const data = await tryLocal<FabricatorSystem[]>('/fabricator-systems');
    if (data && data.length > 0) return data;
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('wt_fabricator_systems') : null;
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch { /* ignore */ }
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('wt_fabricator_systems', JSON.stringify(DEFAULT_FABRICATOR_SYSTEMS));
    }
    return DEFAULT_FABRICATOR_SYSTEMS;
  },

  saveFabricatorSystem: async (system: FabricatorSystem): Promise<FabricatorSystem> => {
    await tryLocal<FabricatorSystem>('/fabricator-systems', {
      method: 'POST',
      body: JSON.stringify(system)
    });
    
    const saved = localStorage.getItem('wt_fabricator_systems');
    let list: FabricatorSystem[] = saved ? JSON.parse(saved) : [...DEFAULT_FABRICATOR_SYSTEMS];
    const idx = list.findIndex(s => s.id === system.id);
    if (idx > -1) {
      list[idx] = system;
    } else {
      list.push(system);
    }
    localStorage.setItem('wt_fabricator_systems', JSON.stringify(list));
    return system;
  },

  deleteFabricatorSystem: async (id: string): Promise<boolean> => {
    await tryLocal(`/fabricator-systems/${id}`, { method: 'DELETE' });
    const saved = localStorage.getItem('wt_fabricator_systems');
    if (saved) {
      try {
        let list: FabricatorSystem[] = JSON.parse(saved);
        list = list.filter(s => s.id !== id);
        localStorage.setItem('wt_fabricator_systems', JSON.stringify(list));
        return true;
      } catch { /* ignore */ }
    }
    return false;
  },

  logCalculationFeedback: async (data: {
    profileId: string;
    inputWidth: number;
    inputHeight: number;
    adjustedFormula: string;
    userCorrection: string;
  }): Promise<void> => {
    await tryLocal('/ai/learn-feedback', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  getDbModeInfo: (): string => {
    if (localServerActive) {
      return 'Turso Cloud + Offline Local';
    }
    if (supabase) {
      return 'Cloud Supabase';
    }
    return 'Offline Sandbox';
  }
};

// Export default fabricator systems constant
export const DEFAULT_FABRICATOR_SYSTEMS: FabricatorSystem[] = [
  {
    id: 'sys-bhopal-3t',
    name: 'Bhopal Heavy 3-Track Sliding Window System',
    description: 'Local Bhopal 65mm face heavy sliding system with 2 glass shutters + 1 stainless steel mesh shutter.',
    tracks: 3,
    systemType: 'Mesh Combo',
    seriesBrand: 'Glassology Bhopal (65mm)',
    defaultWidthMm: 1800,
    defaultHeightMm: 1200,
    minWidthMm: 900,
    maxWidthMm: 3600,
    minHeightMm: 600,
    maxHeightMm: 2400,
    applyToleranceDefault: true,
    shutterWidthFormula: '(W - 14) / 3',
    shutterHeightFormula: 'H - 75',
    glassWidthFormula: 'ShutterW - 106',
    glassHeightFormula: 'ShutterH - 106',
    meshWidthFormula: 'ShutterW - 14',
    meshHeightFormula: 'ShutterH - 14',
    outerFrameWidthFormula: 'W',
    outerFrameHeightFormula: 'H',
    glassDeductionConstant: 106,
    frameDeductionWidthMm: 14,
    frameDeductionHeightMm: 75,
    hardwareList: [
      { hardwareId: 'hw-1', itemName: 'Heavy Duty Nylon Roller', quantityPerUnit: 6, unit: 'pcs', pricePerUnit: 45, notes: '2 per shutter' },
      { hardwareId: 'hw-touch-lock', itemName: 'Touch Lock / Concealed Latch', quantityPerUnit: 3, unit: 'pcs', pricePerUnit: 120, notes: 'For sashes' },
      { hardwareId: 'hw-wool-pile', itemName: 'Wool Pile Weather Strip (6.5mm)', quantityPerUnit: 18, unit: 'meters', pricePerUnit: 15, notes: 'Acoustic & dust sealing' },
      { hardwareId: 'hw-gasket', itemName: 'EPDM Glass Rubber Gasket', quantityPerUnit: 14, unit: 'meters', pricePerUnit: 20, notes: 'Around 5mm/8mm glass' },
      { hardwareId: 'hw-5', itemName: 'Heavy Corner L-Cleats', quantityPerUnit: 12, unit: 'pcs', pricePerUnit: 18, notes: 'Frame & Sash joinery' },
      { hardwareId: 'hw-screws', itemName: 'Self-Tapping Zinc Screws (38mm)', quantityPerUnit: 48, unit: 'pcs', pricePerUnit: 2, notes: 'Assembly fasteners' }
    ],
    profileList: [
      { profileCode: 'BH-3T-01', profileName: '3-Track Outer Frame (65mm)', category: 'Frame', piecesPerWindow: 4 },
      { profileCode: 'BH-3T-02', profileName: 'Heavy Sash Rail (Shutter)', category: 'Shutter', piecesPerWindow: 6 },
      { profileCode: 'BH-3T-03', profileName: 'Interlock Profile', category: 'Interlock', piecesPerWindow: 4 },
      { profileCode: 'BH-3T-04', profileName: 'Mesh Sash Profile', category: 'Shutter', piecesPerWindow: 2 }
    ],
    fitterNotes: 'Deduct 10mm site clearance cushion before cutting outer frame. Ensure interlock wool pile is fitted before sash installation.',
    isDefaultPreset: true
  },
  {
    id: 'sys-nakoda-27mm-2t',
    name: 'Nakoda 27mm Series 2-Track Sliding System',
    description: 'Standard 27mm slim sliding window system with 2 glass shutters for standard residential apertures.',
    tracks: 2,
    systemType: 'Sliding Window',
    seriesBrand: 'Nakoda 27mm',
    defaultWidthMm: 1500,
    defaultHeightMm: 1200,
    minWidthMm: 800,
    maxWidthMm: 2400,
    minHeightMm: 600,
    maxHeightMm: 1800,
    applyToleranceDefault: true,
    shutterWidthFormula: '(W - 10) / 2',
    shutterHeightFormula: 'H - 60',
    glassWidthFormula: 'ShutterW - 90',
    glassHeightFormula: 'ShutterH - 90',
    outerFrameWidthFormula: 'W',
    outerFrameHeightFormula: 'H',
    glassDeductionConstant: 90,
    frameDeductionWidthMm: 10,
    frameDeductionHeightMm: 60,
    hardwareList: [
      { hardwareId: 'hw-1', itemName: 'Standard Steel Bearing Roller', quantityPerUnit: 4, unit: 'pcs', pricePerUnit: 35, notes: '2 per shutter' },
      { hardwareId: 'hw-flush-handle', itemName: 'Flush D-Handle Lock', quantityPerUnit: 2, unit: 'pcs', pricePerUnit: 95, notes: 'Keyed or non-keyed' },
      { hardwareId: 'hw-wool-pile', itemName: 'Standard Grey Wool Pile', quantityPerUnit: 12, unit: 'meters', pricePerUnit: 12, notes: 'Perimeter seal' },
      { hardwareId: 'hw-gasket', itemName: 'Rubber Weather Strip', quantityPerUnit: 10, unit: 'meters', pricePerUnit: 18, notes: 'Glazing seal' },
      { hardwareId: 'hw-5', itemName: 'L-Key Corner Joints', quantityPerUnit: 8, unit: 'pcs', pricePerUnit: 14, notes: 'Outer & Sash corners' }
    ],
    profileList: [
      { profileCode: 'NK-27-01', profileName: '2 Track Outer Frame (50mm)', category: 'Frame', piecesPerWindow: 4 },
      { profileCode: 'NK-27-02', profileName: '27mm Shutter Profile', category: 'Shutter', piecesPerWindow: 4 },
      { profileCode: 'NK-27-03', profileName: 'Slim Interlock Profile', category: 'Interlock', piecesPerWindow: 2 }
    ],
    fitterNotes: 'Fasten corner joint with L-Key hex wrench. Use anti-lift block on top rail to prevent sash detachment.',
    isDefaultPreset: true
  },
  {
    id: 'sys-premium-3t-door',
    name: 'Premium 3-Track Heavy Sliding Door System',
    description: 'Heavy duty architectural sliding door system for balconies, patios, and shopfronts.',
    tracks: 3,
    systemType: 'Sliding Door',
    seriesBrand: 'Architectural Heavy (90mm Depth)',
    defaultWidthMm: 2700,
    defaultHeightMm: 2100,
    minWidthMm: 1500,
    maxWidthMm: 4800,
    minHeightMm: 1800,
    maxHeightMm: 3000,
    applyToleranceDefault: true,
    shutterWidthFormula: '(W + 30) / 3',
    shutterHeightFormula: 'H - 85',
    glassWidthFormula: 'ShutterW - 120',
    glassHeightFormula: 'ShutterH - 120',
    outerFrameWidthFormula: 'W',
    outerFrameHeightFormula: 'H',
    glassDeductionConstant: 120,
    frameDeductionWidthMm: -30,
    frameDeductionHeightMm: 85,
    hardwareList: [
      { hardwareId: 'hw-2', itemName: 'Heavy-Duty Double Tandem Roller', quantityPerUnit: 6, unit: 'pcs', pricePerUnit: 180, notes: 'Supports 120kg per sash' },
      { hardwareId: 'hw-multipoint', itemName: 'Multi-Point Gear Mortise Lock Handle', quantityPerUnit: 3, unit: 'pcs', pricePerUnit: 450, notes: 'High security locking' },
      { hardwareId: 'hw-heavy-pile', itemName: 'Dense High-Fins Wool Seal', quantityPerUnit: 24, unit: 'meters', pricePerUnit: 22, notes: 'Wind & rain barrier' },
      { hardwareId: 'hw-epdm', itemName: 'EPDM Heavy Gasket', quantityPerUnit: 20, unit: 'meters', pricePerUnit: 25, notes: 'Glazing seal for 10-12mm toughened' },
      { hardwareId: 'hw-cleats', itemName: 'Heavy Cast Aluminum Cleats', quantityPerUnit: 16, unit: 'pcs', pricePerUnit: 35, notes: 'Heavy structural joints' }
    ],
    profileList: [
      { profileCode: 'HD-90-01', profileName: 'Heavy 3-Track Sub-Frame', category: 'Frame', piecesPerWindow: 4 },
      { profileCode: 'HD-90-02', profileName: 'Door Sash Rail (Wide Stile)', category: 'Shutter', piecesPerWindow: 6 },
      { profileCode: 'HD-90-03', profileName: 'Reinforced Interlock', category: 'Interlock', piecesPerWindow: 4 }
    ],
    fitterNotes: 'Use 10mm or 12mm Toughened Glass. Level threshold track with spirit level before anchoring into floor slab.',
    isDefaultPreset: true
  },
  {
    id: 'sys-fixed-glazing-slim',
    name: 'Slimline Fixed Glazing System (Facade / Partition)',
    description: 'Minimalist 1-Track fixed window and interior glass partition frame for modern aesthetic.',
    tracks: 1,
    systemType: 'Fixed Glazing',
    seriesBrand: 'Slimline Fixed',
    defaultWidthMm: 1200,
    defaultHeightMm: 1500,
    minWidthMm: 400,
    maxWidthMm: 2400,
    minHeightMm: 400,
    maxHeightMm: 3000,
    applyToleranceDefault: true,
    shutterWidthFormula: 'W - 20',
    shutterHeightFormula: 'H - 20',
    glassWidthFormula: 'W - 45',
    glassHeightFormula: 'H - 45',
    outerFrameWidthFormula: 'W',
    outerFrameHeightFormula: 'H',
    glassDeductionConstant: 45,
    frameDeductionWidthMm: 20,
    frameDeductionHeightMm: 20,
    hardwareList: [
      { hardwareId: 'hw-silicone', itemName: 'Structural Neutral Weather Silicone Tube', quantityPerUnit: 2, unit: 'tubes', pricePerUnit: 260, notes: 'Perimeter glass bonding' },
      { hardwareId: 'hw-setting-block', itemName: 'Neoprene Setting Blocks', quantityPerUnit: 8, unit: 'pcs', pricePerUnit: 8, notes: 'Bottom glass support' },
      { hardwareId: 'hw-fastener', itemName: 'Frame Expansion Anchor Screws', quantityPerUnit: 12, unit: 'pcs', pricePerUnit: 15, notes: 'Wall mounting' }
    ],
    profileList: [
      { profileCode: 'FX-20-01', profileName: 'Fixed Channel Outer Frame', category: 'Frame', piecesPerWindow: 4 },
      { profileCode: 'FX-20-02', profileName: 'Snap-in Bead Profile', category: 'Clip', piecesPerWindow: 4 }
    ],
    fitterNotes: 'Insert setting blocks at 100mm from glass corners. Apply continuous silicone bead before clipping snap bead.',
    isDefaultPreset: true
  },
  {
    id: 'sys-telescopic-4516',
    name: 'TELESCOPIC 4516 SLIDING SYSTEM',
    description: '4-Track Telescopic heavy sliding door system with 1 fixed shutter + 3 moving shutters (994mm x 2870mm sash reference).',
    tracks: 4,
    systemType: 'Sliding Door',
    seriesBrand: 'Nakoda / Custom 4516',
    defaultWidthMm: 4381,
    defaultHeightMm: 2946,
    minWidthMm: 2000,
    maxWidthMm: 6000,
    minHeightMm: 1800,
    maxHeightMm: 3600,
    applyToleranceDefault: false,
    shutterWidthFormula: '(W - 405) / 4',
    shutterHeightFormula: 'H - 76',
    glassWidthFormula: 'ShutterW - 4',
    glassHeightFormula: 'ShutterH - 4',
    outerFrameWidthFormula: 'W',
    outerFrameHeightFormula: 'H',
    glassDeductionConstant: 4,
    frameDeductionWidthMm: 405,
    frameDeductionHeightMm: 76,
    hardwareList: [
      { hardwareId: 'hw-nylon-roller', itemName: 'Heavy Duty Nylon Roller', quantityPerUnit: 6, unit: 'pcs', pricePerUnit: 85, notes: '2 per moving panel (3 moving panels x 2 = 6 pcs)' },
      { hardwareId: 'hw-d-pull', itemName: 'D-Pull Handle Lock Set', quantityPerUnit: 3, unit: 'pcs', pricePerUnit: 250, notes: 'For moving shutters S2, S3, S4' },
      { hardwareId: 'hw-telescopic-connector', itemName: 'Telescopic Guide & Catch Connector', quantityPerUnit: 3, unit: 'pcs', pricePerUnit: 180, notes: 'Inter-shutter sequential pull' },
      { hardwareId: 'hw-epdm-gasket', itemName: 'EPDM Rubber Glass Gasket', quantityPerUnit: 32, unit: 'meters', pricePerUnit: 25, notes: 'Glazing seal for 8mm toughened' },
      { hardwareId: 'hw-wool-pile', itemName: 'Interlock Wool Pile Weather Strip', quantityPerUnit: 28, unit: 'meters', pricePerUnit: 18, notes: 'Between tracks & interlocks' },
      { hardwareId: 'hw-corner-cleat', itemName: 'Corner Joint Cleats', quantityPerUnit: 16, unit: 'pcs', pricePerUnit: 30, notes: '4 sashes x 4 corners = 16 pcs' },
      { hardwareId: 'hw-anti-lift', itemName: 'Anti-Lift Safety Block', quantityPerUnit: 4, unit: 'pcs', pricePerUnit: 20, notes: 'Top track sash retainers' }
    ],
    profileList: [
      { profileCode: 'APTS-T1', profileName: 'Outer Track 4-Track Base', category: 'Frame', piecesPerWindow: 4 },
      { profileCode: 'APTS-TB-4516', profileName: 'Sash Top / Bottom Rail', category: 'Shutter', piecesPerWindow: 8 },
      { profileCode: 'APTS-SP-4516', profileName: 'Sash Vertical Style', category: 'Shutter', piecesPerWindow: 8 },
      { profileCode: 'APTS-1411', profileName: 'Telescopic Interlock Profile', category: 'Interlock', piecesPerWindow: 6 },
      { profileCode: 'APTS-TC-T1', profileName: 'Track Concealer / Cover', category: 'Clip', piecesPerWindow: 4 }
    ],
    fitterNotes: 'Site Opening: 4381mm x 2946mm. Track 1 = Fixed Panel, Tracks 2,3,4 = Moving Right. Verified physical test sash height = 2870mm, sash widths = 994mm.',
    isDefaultPreset: true
  }
];

// Export standalone functions for requirements
export const getProfileSeries = db.getProfileSeries;
export const saveProfileSeries = db.saveProfileSeries;
export const getFabricatorSystems = db.getFabricatorSystems;
export const saveFabricatorSystem = db.saveFabricatorSystem;
export const deleteFabricatorSystem = db.deleteFabricatorSystem;
export const logCalculationFeedback = db.logCalculationFeedback;


