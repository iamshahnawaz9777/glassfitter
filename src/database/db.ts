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

export interface AppUser {
  id: string;
  username: string;
  email?: string;
  password?: string;
  name: string;
  role: 'Admin' | 'Fitter' | 'Fabricator' | 'Manager' | string;
  created_at?: string;
}

// ----------------------------------------------------
// DEFAULT SEED DATA
// ----------------------------------------------------
const DEFAULT_USERS: AppUser[] = [
  {
    id: 'usr-admin',
    username: 'admin',
    email: 'admin@antigravity.com',
    password: 'admin123',
    name: 'Shahnawaz Khan',
    role: 'Admin',
    created_at: new Date().toISOString()
  }
];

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
    this.initKey('wt_users', DEFAULT_USERS);
    this.initKey('wt_window_types', DEFAULT_WINDOW_TYPES);
    this.initKey('wt_hardware_inventory', DEFAULT_HARDWARE_ITEMS);
    this.initKey('wt_hardware_mapping', DEFAULT_HARDWARE_MAPPINGS);
    this.initKey('wt_assembly_steps', DEFAULT_ASSEMBLY_STEPS);
    this.initKey('wt_transactions', DEFAULT_TRANSACTIONS);
  }

  // Users Management
  getUsers(): AppUser[] {
    return JSON.parse(localStorage.getItem('wt_users') || '[]');
  }

  saveUser(user: Partial<AppUser>): AppUser {
    const list = this.getUsers();
    const existingIndex = list.findIndex(u => u.id === user.id || (user.username && u.username.toLowerCase() === user.username.toLowerCase()));
    const now = new Date().toISOString();
    let saved: AppUser;
    if (existingIndex > -1) {
      saved = {
        ...list[existingIndex],
        ...user,
        created_at: list[existingIndex].created_at || now
      } as AppUser;
      list[existingIndex] = saved;
    } else {
      saved = {
        id: user.id || `usr-${Math.random().toString(36).substr(2, 9)}`,
        username: user.username || 'user',
        email: user.email || '',
        password: user.password || 'password123',
        name: user.name || 'User',
        role: user.role || 'Fitter',
        created_at: now
      };
      list.push(saved);
    }
    localStorage.setItem('wt_users', JSON.stringify(list));
    return saved;
  }

  deleteUser(id: string): void {
    const list = this.getUsers().filter(u => u.id !== id);
    localStorage.setItem('wt_users', JSON.stringify(list));
  }

  authenticateUser(usernameOrEmail: string, password: string): AppUser | null {
    const list = this.getUsers();
    const target = usernameOrEmail.trim().toLowerCase();
    const user = list.find(u => 
      (u.username && u.username.toLowerCase() === target) ||
      (u.email && u.email.toLowerCase() === target)
    );
    if (!user) return null;
    if (user.password === password) {
      return user;
    }
    return null;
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

  // Users & Profile Management
  getUsers: async (): Promise<AppUser[]> => {
    const localData = await tryLocal<AppUser[]>('/users');
    if (localData !== null) return localData;
    return localDb.getUsers();
  },

  saveUser: async (user: Partial<AppUser>): Promise<AppUser> => {
    const localData = await tryLocal<AppUser>('/users', {
      method: 'POST',
      body: JSON.stringify(user)
    });
    if (localData !== null) return localData;
    return localDb.saveUser(user);
  },

  updateUser: async (id: string, user: Partial<AppUser>): Promise<AppUser> => {
    const localData = await tryLocal<AppUser>(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(user)
    });
    if (localData !== null) return localData;
    return localDb.saveUser({ ...user, id });
  },

  deleteUser: async (id: string): Promise<void> => {
    const localData = await tryLocal<{ success: boolean }>(`/users/${id}`, {
      method: 'DELETE'
    });
    if (localData !== null) return;
    localDb.deleteUser(id);
  },

  authenticateUser: async (usernameOrEmail: string, password: string): Promise<AppUser | null> => {
    try {
      const res = await tryLocal<{ success: boolean; user: AppUser }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ usernameOrEmail, password })
      });
      if (res && res.success && res.user) {
        return res.user;
      }
    } catch (e) {
      console.warn("Local server auth failed, testing localDb fallback:", e);
    }
    return localDb.authenticateUser(usernameOrEmail, password);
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

  deleteBackup: async (name: string): Promise<boolean> => {
    const res = await fetch(`http://localhost:3001/api/database/backups/${encodeURIComponent(name)}`, {
      method: 'DELETE'
    });
    if (!res.ok) throw new Error("Failed to delete backup file.");
    const data = await res.json();
    return data.success;
  },

  downloadBackupUrl: (name: string): string => {
    return `http://localhost:3001/api/database/backups/${encodeURIComponent(name)}/download`;
  },

  syncCloudAndLocal: async (): Promise<{ success: boolean; cloudConnected: boolean; syncedRecords: number; message: string }> => {
    const res = await fetch('http://localhost:3001/api/database/sync', {
      method: 'POST'
    });
    if (!res.ok) throw new Error("Failed to synchronize cloud and local databases.");
    return await res.json();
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

  getOffcuts: async (): Promise<Array<{ id: string; profileCode: string; profileName: string; lengthMm: number; finish: string; rackLocation: string; status: 'AVAILABLE' | 'RESERVED' | 'USED'; createdAt: string }>> => {
    const saved = localStorage.getItem('wt_profile_offcuts');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch { /* ignore */ }
    }
    const seed = [
      { id: 'off-1', profileCode: 'AT-35005', profileName: 'Sash Vertical Stile', lengthMm: 1834, finish: 'Charcoal', rackLocation: 'Rack A1', status: 'AVAILABLE' as const, createdAt: new Date().toISOString() },
      { id: 'off-2', profileCode: 'APTS-TB-4516', profileName: 'Sash Top/Bottom Rail', lengthMm: 1420, finish: 'Silver Anodized', rackLocation: 'Rack B1', status: 'AVAILABLE' as const, createdAt: new Date().toISOString() },
    ];
    localStorage.setItem('wt_profile_offcuts', JSON.stringify(seed));
    return seed;
  },

  addOffcuts: async (items: Array<{ profileCode: string; profileName: string; lengthMm: number; finish?: string; rackLocation?: string }>): Promise<void> => {
    const existing = await db.getOffcuts();
    const additions = items.map((it, idx) => ({
      id: `off-${Date.now()}-${idx}`,
      profileCode: it.profileCode,
      profileName: it.profileName,
      lengthMm: Math.round(it.lengthMm),
      finish: it.finish || 'Mill / Anodized',
      rackLocation: it.rackLocation || 'Offcut Rack',
      status: 'AVAILABLE' as const,
      createdAt: new Date().toISOString()
    }));
    localStorage.setItem('wt_profile_offcuts', JSON.stringify([...additions, ...existing]));
  },

  reserveOffcut: async (id: string, status: 'AVAILABLE' | 'RESERVED' | 'USED' = 'RESERVED'): Promise<void> => {
    const existing = await db.getOffcuts();
    const updated = existing.map(o => (o.id === id ? { ...o, status } : o));
    localStorage.setItem('wt_profile_offcuts', JSON.stringify(updated));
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
  // ==========================================
  // TELESCOPIC SERIES (DOORS & WINDOWS)
  // ==========================================
  {
    id: 'sys-telescopic-4516-4t-door',
    name: 'TELESCOPIC 4516 4-Track Heavy Patio & Villa Sliding Door System',
    description: '4-Track Telescopic heavy architectural sliding door system with 1 fixed/parking shutter + 3 moving sequential shutters (994mm x 2870mm sash reference). Ideal for wide-span patios, balconies, and villa facades.',
    tracks: 4,
    systemType: 'Sliding Door',
    seriesBrand: 'Telescopic 4516 Heavy Series',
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
      { hardwareId: 'hw-epdm-gasket', itemName: 'EPDM Rubber Glass Gasket', quantityPerUnit: 32, unit: 'meters', pricePerUnit: 25, notes: 'Glazing seal for 8mm/10mm toughened' },
      { hardwareId: 'hw-wool-pile', itemName: 'Interlock Wool Pile Weather Strip', quantityPerUnit: 28, unit: 'meters', pricePerUnit: 18, notes: 'Between tracks & interlocks' },
      { hardwareId: 'hw-corner-cleat', itemName: 'Corner Joint Cleats', quantityPerUnit: 16, unit: 'pcs', pricePerUnit: 30, notes: '4 sashes x 4 corners = 16 pcs' },
      { hardwareId: 'hw-anti-lift', itemName: 'Anti-Lift Safety Block', quantityPerUnit: 4, unit: 'pcs', pricePerUnit: 20, notes: 'Top track sash retainers' }
    ],
    profileList: [
      { profileCode: 'APTS-T1', profileName: 'Outer Track 4-Track Base', category: 'Frame', piecesPerWindow: 4 },
      { profileCode: 'APTS-TB-4516', profileName: 'Sash Top / Bottom Rail', category: 'Shutter', piecesPerWindow: 8 },
      { profileCode: 'APTS-SP-4516', profileName: 'Sash Vertical Stile', category: 'Shutter', piecesPerWindow: 8 },
      { profileCode: 'APTS-1411', profileName: 'Telescopic Interlock Profile', category: 'Interlock', piecesPerWindow: 6 },
      { profileCode: 'APTS-TC-T1', profileName: 'Track Concealer / Cover', category: 'Clip', piecesPerWindow: 4 }
    ],
    fitterNotes: 'Site Opening: 4381mm x 2946mm. Track 1 = Fixed Panel, Tracks 2,3,4 = Moving Right. Verified physical test sash height = 2870mm, sash widths = 994mm.',
    isDefaultPreset: true
  },
  {
    id: 'sys-telescopic-3t-door',
    name: 'TELESCOPIC 3-Track Architectural Sliding Door System',
    description: '3-Track 3-Panel Telescopic sliding door system with sequential interlocking hardware. 2 active sliding panels stack behind 1 fixed panel or slide into a wall pocket.',
    tracks: 3,
    systemType: 'Sliding Door',
    seriesBrand: 'Telescopic 3-Track Heavy Door',
    defaultWidthMm: 3000,
    defaultHeightMm: 2400,
    minWidthMm: 1800,
    maxWidthMm: 4800,
    minHeightMm: 1800,
    maxHeightMm: 3000,
    applyToleranceDefault: true,
    shutterWidthFormula: '(W + 60) / 3',
    shutterHeightFormula: 'H - 72',
    glassWidthFormula: 'ShutterW - 85',
    glassHeightFormula: 'ShutterH - 85',
    outerFrameWidthFormula: 'W',
    outerFrameHeightFormula: 'H',
    glassDeductionConstant: 85,
    frameDeductionWidthMm: -60,
    frameDeductionHeightMm: 72,
    hardwareList: [
      { hardwareId: 'hw-tandem-roller', itemName: 'Heavy-Duty Double Tandem Roller (120kg)', quantityPerUnit: 6, unit: 'pcs', pricePerUnit: 140, notes: '2 per panel' },
      { hardwareId: 'hw-tele-catch', itemName: 'Telescopic Hook Catchers', quantityPerUnit: 2, unit: 'pcs', pricePerUnit: 160, notes: 'Interlocking sequential drag' },
      { hardwareId: 'hw-mortise-lock', itemName: 'Flush Multi-Point Mortise Handle', quantityPerUnit: 2, unit: 'pcs', pricePerUnit: 350, notes: 'End panel locking' },
      { hardwareId: 'hw-wool-seal', itemName: 'Dense Fin Weather Seal (7mm)', quantityPerUnit: 22, unit: 'meters', pricePerUnit: 18, notes: 'Perimeter acoustic seal' },
      { hardwareId: 'hw-epdm-gasket', itemName: 'EPDM Heavy Gasket', quantityPerUnit: 18, unit: 'meters', pricePerUnit: 24, notes: '10mm/12mm toughened glass' },
      { hardwareId: 'hw-corner-joints', itemName: 'Cast Aluminum Cleats', quantityPerUnit: 12, unit: 'pcs', pricePerUnit: 28, notes: 'Structural joints' }
    ],
    profileList: [
      { profileCode: 'TL-3T-01', profileName: '3-Track Heavy Sub-Frame (90mm)', category: 'Frame', piecesPerWindow: 4 },
      { profileCode: 'TL-3T-02', profileName: 'Heavy Door Sash Rail', category: 'Shutter', piecesPerWindow: 6 },
      { profileCode: 'TL-3T-03', profileName: 'Telescopic Interlock Profile', category: 'Interlock', piecesPerWindow: 4 },
      { profileCode: 'TL-3T-04', profileName: 'Bottom Guide Rail Cover', category: 'Clip', piecesPerWindow: 3 }
    ],
    fitterNotes: 'Ensure tracks are leveled with laser spirit before frame anchoring. Lubricate sequential hook catchers during assembly.',
    isDefaultPreset: true
  },
  {
    id: 'sys-telescopic-2t-door',
    name: 'TELESCOPIC 2-Track Heavy Sliding Door System',
    description: '2-Track Heavy duty telescopic sliding door system designed for compact balcony exits, study partitions, and hotel rooms.',
    tracks: 2,
    systemType: 'Sliding Door',
    seriesBrand: 'Telescopic 2-Track Door Series',
    defaultWidthMm: 2400,
    defaultHeightMm: 2100,
    minWidthMm: 1400,
    maxWidthMm: 3600,
    minHeightMm: 1800,
    maxHeightMm: 2700,
    applyToleranceDefault: true,
    shutterWidthFormula: '(W + 30) / 2',
    shutterHeightFormula: 'H - 65',
    glassWidthFormula: 'ShutterW - 80',
    glassHeightFormula: 'ShutterH - 80',
    outerFrameWidthFormula: 'W',
    outerFrameHeightFormula: 'H',
    glassDeductionConstant: 80,
    frameDeductionWidthMm: -30,
    frameDeductionHeightMm: 65,
    hardwareList: [
      { hardwareId: 'hw-door-roller', itemName: 'Precision Bearing Door Rollers', quantityPerUnit: 4, unit: 'pcs', pricePerUnit: 95, notes: '2 per shutter' },
      { hardwareId: 'hw-flush-lever', itemName: 'Flush Lever Hook Lock Set', quantityPerUnit: 2, unit: 'pcs', pricePerUnit: 280, notes: 'Keyed security' },
      { hardwareId: 'hw-wool-pile', itemName: 'Silicone Treated Weather Strip', quantityPerUnit: 16, unit: 'meters', pricePerUnit: 14, notes: 'Dust & air sealing' },
      { hardwareId: 'hw-gasket', itemName: 'Glazing Rubber Gasket', quantityPerUnit: 14, unit: 'meters', pricePerUnit: 20, notes: '8mm/10mm glass' }
    ],
    profileList: [
      { profileCode: 'TL-2T-01', profileName: '2-Track Deep Frame (60mm)', category: 'Frame', piecesPerWindow: 4 },
      { profileCode: 'TL-2T-02', profileName: 'Door Sash Rail (Wide)', category: 'Shutter', piecesPerWindow: 4 },
      { profileCode: 'TL-2T-03', profileName: 'Slim Interlock Profile', category: 'Interlock', piecesPerWindow: 2 }
    ],
    fitterNotes: 'Fasten corner joint with L-Key hex wrench. Apply anti-lift block on top rail to prevent sash detachment.',
    isDefaultPreset: true
  },
  {
    id: 'sys-telescopic-4t-window',
    name: 'TELESCOPIC 4-Track Panoramic Sliding Window System',
    description: '4-Track Telescopic window system with 4 sliding sashes providing 75% unobstructed clear opening for panoramic living spaces and luxury villas.',
    tracks: 4,
    systemType: 'Sliding Window',
    seriesBrand: 'Telescopic Window 4-Track',
    defaultWidthMm: 3200,
    defaultHeightMm: 1600,
    minWidthMm: 1600,
    maxWidthMm: 4500,
    minHeightMm: 900,
    maxHeightMm: 2200,
    applyToleranceDefault: true,
    shutterWidthFormula: '(W + 75) / 4',
    shutterHeightFormula: 'H - 55',
    glassWidthFormula: 'ShutterW - 68',
    glassHeightFormula: 'ShutterH - 68',
    outerFrameWidthFormula: 'W',
    outerFrameHeightFormula: 'H',
    glassDeductionConstant: 68,
    frameDeductionWidthMm: -75,
    frameDeductionHeightMm: 55,
    hardwareList: [
      { hardwareId: 'hw-win-roller', itemName: 'Nylon Double Bearing Window Roller', quantityPerUnit: 8, unit: 'pcs', pricePerUnit: 40, notes: '2 per sash' },
      { hardwareId: 'hw-tele-catch-win', itemName: 'Compact Telescopic Window Catches', quantityPerUnit: 3, unit: 'pcs', pricePerUnit: 90, notes: 'Sequential drag' },
      { hardwareId: 'hw-touch-lock', itemName: 'Concealed Touch Locks', quantityPerUnit: 2, unit: 'pcs', pricePerUnit: 110, notes: 'End sash locking' },
      { hardwareId: 'hw-wool-strip', itemName: 'Grey Fin Wool Pile', quantityPerUnit: 24, unit: 'meters', pricePerUnit: 12, notes: 'Weather seal' }
    ],
    profileList: [
      { profileCode: 'TW-4T-01', profileName: '4-Track Window Outer Base', category: 'Frame', piecesPerWindow: 4 },
      { profileCode: 'TW-4T-02', profileName: 'Slimline Window Sash', category: 'Shutter', piecesPerWindow: 8 },
      { profileCode: 'TW-4T-03', profileName: 'Window Interlock Profile', category: 'Interlock', piecesPerWindow: 6 }
    ],
    fitterNotes: 'Ensure 8mm tolerance cushion at site sill. Check drainage weep holes are drilled on outer track base.',
    isDefaultPreset: true
  },
  {
    id: 'sys-telescopic-3t-window',
    name: 'TELESCOPIC 3-Track Window with SS Mesh System',
    description: '3-Track Telescopic window system featuring 2 glass sliding sashes + 1 stainless steel SS304 mosquito mesh sash.',
    tracks: 3,
    systemType: 'Mesh Combo',
    seriesBrand: 'Telescopic 3-Track Window & Mesh',
    defaultWidthMm: 2400,
    defaultHeightMm: 1400,
    minWidthMm: 1200,
    maxWidthMm: 3600,
    minHeightMm: 800,
    maxHeightMm: 1800,
    applyToleranceDefault: true,
    shutterWidthFormula: '(W + 40) / 3',
    shutterHeightFormula: 'H - 58',
    glassWidthFormula: 'ShutterW - 78',
    glassHeightFormula: 'ShutterH - 78',
    meshWidthFormula: 'ShutterW - 12',
    meshHeightFormula: 'ShutterH - 12',
    outerFrameWidthFormula: 'W',
    outerFrameHeightFormula: 'H',
    glassDeductionConstant: 78,
    frameDeductionWidthMm: -40,
    frameDeductionHeightMm: 58,
    hardwareList: [
      { hardwareId: 'hw-roller-6', itemName: 'Steel Bearing Window Rollers', quantityPerUnit: 6, unit: 'pcs', pricePerUnit: 38, notes: '2 per shutter' },
      { hardwareId: 'hw-mesh-spline', itemName: 'SS Mesh PVC Locking Spline', quantityPerUnit: 10, unit: 'meters', pricePerUnit: 15, notes: 'Secures SS304 mesh' },
      { hardwareId: 'hw-touch-latches', itemName: 'Touch Lock Fasteners', quantityPerUnit: 3, unit: 'pcs', pricePerUnit: 115, notes: 'For all sashes' },
      { hardwareId: 'hw-wool-pile', itemName: 'Wool Pile Seal (6mm)', quantityPerUnit: 18, unit: 'meters', pricePerUnit: 12, notes: 'Acoustic seal' }
    ],
    profileList: [
      { profileCode: 'TW-3T-01', profileName: '3-Track Window Frame (65mm)', category: 'Frame', piecesPerWindow: 4 },
      { profileCode: 'TW-3T-02', profileName: 'Glass Sash Profile', category: 'Shutter', piecesPerWindow: 4 },
      { profileCode: 'TW-3T-03', profileName: 'SS Mesh Sash Profile', category: 'Shutter', piecesPerWindow: 2 },
      { profileCode: 'TW-3T-04', profileName: 'Interlock Profile', category: 'Interlock', piecesPerWindow: 4 }
    ],
    fitterNotes: 'Tension SS304 wire mesh tightly before pressing spline. Fit drainage caps on all weep holes.',
    isDefaultPreset: true
  },
  {
    id: 'sys-telescopic-2t-window',
    name: 'TELESCOPIC 2-Track Slimline Sliding Window System',
    description: 'Standard 2-Track 2-Sash slimline sliding window system with smooth glide profile geometry for modern bedrooms and kitchens.',
    tracks: 2,
    systemType: 'Sliding Window',
    seriesBrand: 'Telescopic Slimline Window',
    defaultWidthMm: 1600,
    defaultHeightMm: 1200,
    minWidthMm: 800,
    maxWidthMm: 2400,
    minHeightMm: 600,
    maxHeightMm: 1600,
    applyToleranceDefault: true,
    shutterWidthFormula: '(W + 25) / 2',
    shutterHeightFormula: 'H - 50',
    glassWidthFormula: 'ShutterW - 70',
    glassHeightFormula: 'ShutterH - 70',
    outerFrameWidthFormula: 'W',
    outerFrameHeightFormula: 'H',
    glassDeductionConstant: 70,
    frameDeductionWidthMm: -25,
    frameDeductionHeightMm: 50,
    hardwareList: [
      { hardwareId: 'hw-roller-4', itemName: 'Smooth Glide Ball Bearing Roller', quantityPerUnit: 4, unit: 'pcs', pricePerUnit: 35, notes: '2 per sash' },
      { hardwareId: 'hw-crescent-lock', itemName: 'Crescent Window Cam Lock', quantityPerUnit: 1, unit: 'pcs', pricePerUnit: 85, notes: 'Center meeting lock' },
      { hardwareId: 'hw-wool-pile', itemName: 'Standard Grey Weather Strip', quantityPerUnit: 12, unit: 'meters', pricePerUnit: 12, notes: 'Perimeter seal' }
    ],
    profileList: [
      { profileCode: 'TW-2T-01', profileName: '2-Track Slim Frame (50mm)', category: 'Frame', piecesPerWindow: 4 },
      { profileCode: 'TW-2T-02', profileName: '27mm Window Shutter Rail', category: 'Shutter', piecesPerWindow: 4 },
      { profileCode: 'TW-2T-03', profileName: 'Slim Interlock Profile', category: 'Interlock', piecesPerWindow: 2 }
    ],
    fitterNotes: 'Fasten corner cleats firmly with hex key. Ensure interlock overlap is aligned at vertical midpoint.',
    isDefaultPreset: true
  },

  // ==========================================
  // SYNCHRO (SYNCHRONIZED) SERIES (DOORS & WINDOWS)
  // ==========================================
  {
    id: 'sys-synchro-2t-door',
    name: 'SYNCHRO Bi-Parting 2-Panel Synchronized Sliding Door System',
    description: '2-Panel Bi-Parting Synchronized sliding door system with continuous stainless steel wire rope and tension pulley drive. Pulling one door effortlessly opens both sashes simultaneously in opposite directions.',
    tracks: 2,
    systemType: 'Sliding Door',
    seriesBrand: 'Synchro Synchronized Series',
    defaultWidthMm: 2400,
    defaultHeightMm: 2200,
    minWidthMm: 1400,
    maxWidthMm: 4000,
    minHeightMm: 1800,
    maxHeightMm: 2800,
    applyToleranceDefault: true,
    shutterWidthFormula: '(W + 30) / 2',
    shutterHeightFormula: 'H - 68',
    glassWidthFormula: 'ShutterW - 90',
    glassHeightFormula: 'ShutterH - 90',
    outerFrameWidthFormula: 'W',
    outerFrameHeightFormula: 'H',
    glassDeductionConstant: 90,
    frameDeductionWidthMm: -30,
    frameDeductionHeightMm: 68,
    hardwareList: [
      { hardwareId: 'hw-synchro-kit', itemName: 'Synchro Bi-Parting Pulley & Gear Kit', quantityPerUnit: 1, unit: 'set', pricePerUnit: 750, notes: 'Complete wire transmission' },
      { hardwareId: 'hw-ss-cable', itemName: 'High-Tensile SS316 Wire Rope (1.5mm)', quantityPerUnit: 6, unit: 'meters', pricePerUnit: 45, notes: 'Non-stretch steel cable' },
      { hardwareId: 'hw-soft-close', itemName: 'Hydraulic Soft-Close & Open Dampers', quantityPerUnit: 2, unit: 'pcs', pricePerUnit: 320, notes: 'Prevents slamming' },
      { hardwareId: 'hw-tandem-rollers', itemName: 'Heavy Duty Tandem Rollers (100kg)', quantityPerUnit: 4, unit: 'pcs', pricePerUnit: 160, notes: '2 per sash' },
      { hardwareId: 'hw-magnetic-strip', itemName: 'Magnetic Center Meeting Weather Strip', quantityPerUnit: 2.2, unit: 'meters', pricePerUnit: 80, notes: 'Airtight closure' },
      { hardwareId: 'hw-flush-lock', itemName: 'Flush Hook Lock Set', quantityPerUnit: 1, unit: 'pcs', pricePerUnit: 260, notes: 'Center meeting lock' }
    ],
    profileList: [
      { profileCode: 'SY-2T-01', profileName: 'Synchro Top Header Track & Concealer', category: 'Frame', piecesPerWindow: 2 },
      { profileCode: 'SY-2T-02', profileName: 'Synchronized Heavy Door Stile', category: 'Shutter', piecesPerWindow: 4 },
      { profileCode: 'SY-2T-03', profileName: 'Center Meeting Magnetic Stile', category: 'Interlock', piecesPerWindow: 2 },
      { profileCode: 'SY-2T-04', profileName: 'Concealed Bottom Guide Floor Channel', category: 'Frame', piecesPerWindow: 2 }
    ],
    fitterNotes: 'Anchor top synchro track to structural lintel. Calibrate cable tension turnbuckle until both doors meet evenly at dead center.',
    isDefaultPreset: true
  },
  {
    id: 'sys-synchro-4panel-door',
    name: 'SYNCHRO Quad 4-Panel Center-Meeting Synchronized Door System',
    description: '4-Panel Synchronized sliding door system: 2 outer fixed panels + 2 center sliding panels linked with synchro drive cable that glide apart simultaneously for massive opening span.',
    tracks: 2,
    systemType: 'Sliding Door',
    seriesBrand: 'Synchro Quad Series',
    defaultWidthMm: 3600,
    defaultHeightMm: 2400,
    minWidthMm: 2200,
    maxWidthMm: 6000,
    minHeightMm: 1800,
    maxHeightMm: 3200,
    applyToleranceDefault: true,
    shutterWidthFormula: '(W + 50) / 4',
    shutterHeightFormula: 'H - 75',
    glassWidthFormula: 'ShutterW - 95',
    glassHeightFormula: 'ShutterH - 95',
    outerFrameWidthFormula: 'W',
    outerFrameHeightFormula: 'H',
    glassDeductionConstant: 95,
    frameDeductionWidthMm: -50,
    frameDeductionHeightMm: 75,
    hardwareList: [
      { hardwareId: 'hw-synchro-quad-kit', itemName: 'Heavy Dual Synchro Drive Cable Mechanism', quantityPerUnit: 1, unit: 'set', pricePerUnit: 1100, notes: 'Synchronized dual direction drive' },
      { hardwareId: 'hw-soft-dampers', itemName: 'Dual Hydraulic Soft-Close Dampers', quantityPerUnit: 4, unit: 'pcs', pricePerUnit: 320, notes: 'Left and right dampers' },
      { hardwareId: 'hw-steel-roller', itemName: 'Steel Bearing Tandem Rollers (150kg)', quantityPerUnit: 4, unit: 'pcs', pricePerUnit: 210, notes: 'For center moving panels' },
      { hardwareId: 'hw-mortise-multilock', itemName: 'Multi-Point Center Mortise Lock', quantityPerUnit: 1, unit: 'pcs', pricePerUnit: 480, notes: 'Heavy duty security lock' },
      { hardwareId: 'hw-epdm-heavy', itemName: 'EPDM Acoustic & Weather Gasket', quantityPerUnit: 28, unit: 'meters', pricePerUnit: 25, notes: 'For 10mm toughened glass' }
    ],
    profileList: [
      { profileCode: 'SY-4P-01', profileName: 'Synchro Heavy 2-Track Subframe', category: 'Frame', piecesPerWindow: 4 },
      { profileCode: 'SY-4P-02', profileName: 'Door Sash Vertical Stile', category: 'Shutter', piecesPerWindow: 8 },
      { profileCode: 'SY-4P-03', profileName: 'Center Meeting Interlock Stile', category: 'Interlock', piecesPerWindow: 2 },
      { profileCode: 'SY-4P-04', profileName: 'Flush Floor Bottom Track', category: 'Frame', piecesPerWindow: 2 }
    ],
    fitterNotes: 'Mount outer panels as fixed datum references. Test cable sync with center doors before glass installation.',
    isDefaultPreset: true
  },
  {
    id: 'sys-synchro-telescopic-3t-door',
    name: 'SYNCHRO-TELESCOPIC 3-Panel Stacking Door System',
    description: 'Hybrid Synchro-Telescopic door system with proportional 2:1 gear ratio cable drive. Pulling the lead panel simultaneously accelerates the second panel into a synchronized 3-leaf stack.',
    tracks: 3,
    systemType: 'Sliding Door',
    seriesBrand: 'Synchro-Telescopic Hybrid',
    defaultWidthMm: 3300,
    defaultHeightMm: 2600,
    minWidthMm: 1800,
    maxWidthMm: 5400,
    minHeightMm: 1800,
    maxHeightMm: 3200,
    applyToleranceDefault: true,
    shutterWidthFormula: '(W + 70) / 3',
    shutterHeightFormula: 'H - 80',
    glassWidthFormula: 'ShutterW - 100',
    glassHeightFormula: 'ShutterH - 100',
    outerFrameWidthFormula: 'W',
    outerFrameHeightFormula: 'H',
    glassDeductionConstant: 100,
    frameDeductionWidthMm: -70,
    frameDeductionHeightMm: 80,
    hardwareList: [
      { hardwareId: 'hw-synchro-tele-drive', itemName: '2:1 Proportional Synchro Wire Cable Drive', quantityPerUnit: 1, unit: 'set', pricePerUnit: 1250, notes: 'Multi-speed proportional sync' },
      { hardwareId: 'hw-heavy-rollers', itemName: 'Heavy Tandem Stainless Steel Rollers', quantityPerUnit: 6, unit: 'pcs', pricePerUnit: 180, notes: '2 per panel' },
      { hardwareId: 'hw-tele-guides', itemName: 'Telescopic Guide Blocks & Interlock Retainers', quantityPerUnit: 4, unit: 'pcs', pricePerUnit: 130, notes: 'Smooth stack alignment' },
      { hardwareId: 'hw-lever-lock', itemName: 'Architectural Lever Mortise Lock', quantityPerUnit: 1, unit: 'pcs', pricePerUnit: 420, notes: 'Front panel security' }
    ],
    profileList: [
      { profileCode: 'ST-3T-01', profileName: '3-Track Base Header Subframe', category: 'Frame', piecesPerWindow: 4 },
      { profileCode: 'ST-3T-02', profileName: 'Heavy Synchronized Sash Rail', category: 'Shutter', piecesPerWindow: 6 },
      { profileCode: 'ST-3T-03', profileName: 'Telescopic Overlap Interlock', category: 'Interlock', piecesPerWindow: 4 },
      { profileCode: 'ST-3T-04', profileName: 'Synchro Cable Enclosure Cover', category: 'Clip', piecesPerWindow: 3 }
    ],
    fitterNotes: 'Verify 2:1 pulley cable routing matches top rail schematics. Calibrate soft-dampers at full stack open position.',
    isDefaultPreset: true
  },
  {
    id: 'sys-synchro-2panel-window',
    name: 'SYNCHRO 2-Shutter Synchronized Sliding Window System',
    description: '2-Shutter Synchronized counter-sliding window system with top-track concealed sync pulley. Moving one sash counter-glides the opposite sash for effortless ventilation.',
    tracks: 2,
    systemType: 'Sliding Window',
    seriesBrand: 'Synchro Window Series',
    defaultWidthMm: 1600,
    defaultHeightMm: 1200,
    minWidthMm: 1000,
    maxWidthMm: 2400,
    minHeightMm: 600,
    maxHeightMm: 1600,
    applyToleranceDefault: true,
    shutterWidthFormula: '(W + 20) / 2',
    shutterHeightFormula: 'H - 48',
    glassWidthFormula: 'ShutterW - 68',
    glassHeightFormula: 'ShutterH - 68',
    outerFrameWidthFormula: 'W',
    outerFrameHeightFormula: 'H',
    glassDeductionConstant: 68,
    frameDeductionWidthMm: -20,
    frameDeductionHeightMm: 48,
    hardwareList: [
      { hardwareId: 'hw-win-synchro', itemName: 'Compact Synchro Window Pulley Kit', quantityPerUnit: 1, unit: 'set', pricePerUnit: 480, notes: 'Top-track sync linkage' },
      { hardwareId: 'hw-nylon-bearings', itemName: 'Precision Ball Bearing Rollers', quantityPerUnit: 4, unit: 'pcs', pricePerUnit: 36, notes: '2 per sash' },
      { hardwareId: 'hw-center-latch', itemName: 'Touch Lock Center Latch', quantityPerUnit: 1, unit: 'pcs', pricePerUnit: 95, notes: 'Center meeting latch' },
      { hardwareId: 'hw-wool-pile', itemName: 'Acoustic Wool Strip (6.5mm)', quantityPerUnit: 12, unit: 'meters', pricePerUnit: 12, notes: 'Perimeter seal' }
    ],
    profileList: [
      { profileCode: 'SY-WIN-01', profileName: 'Synchro Window Track (50mm)', category: 'Frame', piecesPerWindow: 4 },
      { profileCode: 'SY-WIN-02', profileName: 'Synchronized Window Sash Rail', category: 'Shutter', piecesPerWindow: 4 },
      { profileCode: 'SY-WIN-03', profileName: 'Center Meeting Gasket Profile', category: 'Interlock', piecesPerWindow: 2 }
    ],
    fitterNotes: 'Tension small sync cable with Allen key until both window sashes travel with zero backlash.',
    isDefaultPreset: true
  },
  {
    id: 'sys-synchro-4panel-window',
    name: 'SYNCHRO 4-Shutter Bi-Parting Synchronized Window System',
    description: '4-Shutter Bi-Parting Synchronized window system: 2 outer sashes + 2 synchronized center meeting sashes that part simultaneously for wide-view kitchens and living halls.',
    tracks: 2,
    systemType: 'Sliding Window',
    seriesBrand: 'Synchro Window Quad Series',
    defaultWidthMm: 2800,
    defaultHeightMm: 1400,
    minWidthMm: 1800,
    maxWidthMm: 4000,
    minHeightMm: 800,
    maxHeightMm: 1800,
    applyToleranceDefault: true,
    shutterWidthFormula: '(W + 35) / 4',
    shutterHeightFormula: 'H - 52',
    glassWidthFormula: 'ShutterW - 72',
    glassHeightFormula: 'ShutterH - 72',
    outerFrameWidthFormula: 'W',
    outerFrameHeightFormula: 'H',
    glassDeductionConstant: 72,
    frameDeductionWidthMm: -35,
    frameDeductionHeightMm: 52,
    hardwareList: [
      { hardwareId: 'hw-quad-sync', itemName: 'Dual Direction Synchro Window Mechanism', quantityPerUnit: 1, unit: 'set', pricePerUnit: 680, notes: 'Synchronized bi-parting cable' },
      { hardwareId: 'hw-win-rollers', itemName: 'Smooth Nylon Double Bearing Rollers', quantityPerUnit: 8, unit: 'pcs', pricePerUnit: 36, notes: '2 per sash' },
      { hardwareId: 'hw-twin-latch', itemName: 'Twin Center Touch Locks', quantityPerUnit: 2, unit: 'pcs', pricePerUnit: 110, notes: 'Center meeting locks' },
      { hardwareId: 'hw-wool-pile', itemName: 'Dense Weather Stripping', quantityPerUnit: 20, unit: 'meters', pricePerUnit: 12, notes: 'Between tracks & interlocks' }
    ],
    profileList: [
      { profileCode: 'SY-W4-01', profileName: '2-Track Quad Window Subframe', category: 'Frame', piecesPerWindow: 4 },
      { profileCode: 'SY-W4-02', profileName: 'Quad Window Sash Rail', category: 'Shutter', piecesPerWindow: 8 },
      { profileCode: 'SY-W4-03', profileName: 'Center Overlap Interlock', category: 'Interlock', piecesPerWindow: 2 }
    ],
    fitterNotes: 'Ensure equal pane alignment before locking wire tensioners. Verify center latch operates with light touch.',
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
export const getUsers = db.getUsers;
export const saveUser = db.saveUser;
export const updateUser = db.updateUser;
export const deleteUser = db.deleteUser;
export const authenticateUser = db.authenticateUser;


