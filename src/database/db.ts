import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Types
export interface WindowType {
  id: string;
  name: string;
  tracks: number;
  width_formula: string;
  height_formula: string;
  glass_deduction_constant: number;
  created_at?: string;
}

export interface HardwareItem {
  id: string;
  item_name: string;
  item_type: string;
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
  instruction_template: string;
  checkpoint_note: string | null;
  created_at?: string;
}

export interface InventoryTransaction {
  id: string;
  hardware_id: string;
  transaction_type: 'IN' | 'OUT';
  quantity: number;
  fitter_or_source: string;
  notes: string | null;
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
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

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
// LOCAL STORAGE CONTROLLER
// ----------------------------------------------------
class LocalDatabase {
  private initKey(key: string, defaultValue: any) {
    if (!localStorage.getItem(key)) {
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

  // Window Types
  getWindowTypes: async (): Promise<WindowType[]> => {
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

  saveWindowType: async (wt: Omit<WindowType, 'id'> & { id?: string }, mappings: Omit<WindowHardwareMapping, 'id' | 'window_type_id'>[], steps: Omit<AssemblyStep, 'id' | 'window_type_id'>[]): Promise<WindowType> => {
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
  }
};
