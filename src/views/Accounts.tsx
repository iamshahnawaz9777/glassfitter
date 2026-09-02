import React, { useEffect, useRef, useState } from 'react';
import { 
  CreditCard, 
  CheckCircle2, 
  ShieldCheck, 
  Zap, 
  Calendar, 
  Download, 
  Sparkles, 
  Clock, 
  ArrowUpRight, 
  Layers, 
  HelpCircle,
  FileText,
  Check,
  Building2,
  RefreshCw,
  AlertCircle
} from 'lucide-react';

export const Accounts: React.FC = () => {
  const [activePlanTab, setActivePlanTab] = useState<'current' | 'invoices' | 'plans'>('current');
  const [isAnnual, setIsAnnual] = useState(false);

  return (
    <div className="flex-1 p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-display text-white mb-1 flex items-center gap-2.5">
            <CreditCard className="w-6 h-6 text-indigo-500" />
            Accounts & Subscriptions
          </h1>
          <p className="text-xs text-slate-400">
            Manage your fabricator software license, plan tier, billing invoices, and Razorpay digital payments.
          </p>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800/80 pb-3">
        <button
          onClick={() => setActivePlanTab('current')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activePlanTab === 'current'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-900 border border-slate-800/80'
          }`}
        >
          <Zap className="w-4 h-4 text-amber-400" />
          <span>Active Subscription & Payment</span>
        </button>

        <button
          onClick={() => setActivePlanTab('plans')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activePlanTab === 'plans'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-900 border border-slate-800/80'
          }`}
        >
          <Layers className="w-4 h-4 text-indigo-400" />
          <span>Available Plans & Tiers</span>
        </button>

        <button
          onClick={() => setActivePlanTab('invoices')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activePlanTab === 'invoices'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-900 border border-slate-800/80'
          }`}
        >
          <FileText className="w-4 h-4 text-emerald-400" />
          <span>Billing History & Invoices</span>
        </button>
      </div>

      {/* ACTIVE SUBSCRIPTION & RAZORPAY PAYMENT TAB */}
      {activePlanTab === 'current' && (
        <div className="space-y-6">
          {/* Main Subscription Card */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Left 2 Columns: Plan Details */}
            <div className="lg:col-span-2 p-6 rounded-2xl bg-gradient-to-br from-slate-900/90 via-slate-900/40 to-indigo-950/20 border border-slate-800/80 shadow-xl relative overflow-hidden flex flex-col justify-between space-y-6">
              <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
              
              <div>
                <div className="flex items-center justify-between gap-3 mb-3">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Active Subscription
                  </span>
                  <span className="text-xs font-mono text-slate-500">
                    Sub ID: <span className="text-slate-300">SUB-AGY-2026-892</span>
                  </span>
                </div>

                <h2 className="text-2xl font-bold font-display text-white mb-2">
                  Pro Fabricator License
                </h2>
                <p className="text-xs text-slate-400 leading-relaxed max-w-xl">
                  Full unrestricted access to the AntiGravity Window Suite parametric design engine, AI Profile Optimizer, live workshop assembly workflows, and dual local/cloud databases.
                </p>
              </div>

              {/* Status Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-850">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                    Billing Cycle
                  </div>
                  <p className="text-sm font-bold text-white">Monthly Renewal</p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-850">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    <Clock className="w-3.5 h-3.5 text-amber-400" />
                    Next Renewal
                  </div>
                  <p className="text-sm font-bold text-amber-300">Oct 02, 2026</p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-850">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    <Building2 className="w-3.5 h-3.5 text-emerald-400" />
                    Workshop Seats
                  </div>
                  <p className="text-sm font-bold text-emerald-300">Unlimited Fitters</p>
                </div>
              </div>

              {/* Features List */}
              <div className="pt-4 border-t border-slate-800/80">
                <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider mb-3">
                  Features Included in Your Plan
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-300">
                  <div className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Nakoda & Glassology Bhopal Catalog</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>AI Profile Optimizer & Formula DSL</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Turso Cloud + Offline SQLite Dual DB</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Live Cut List & BOQ PDF Generator</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Multi-User Logins & Credentials</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Priority Technical Support</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Razorpay Payment Card */}
            <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800/80 backdrop-blur-md flex flex-col justify-between space-y-6">
              <div>
                <div className="flex items-center gap-2 text-indigo-400 font-bold text-sm mb-1">
                  <ShieldCheck className="w-5 h-5 text-indigo-400" />
                  <span>Razorpay Secure Payment</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Renew your plan, upgrade, or complete invoice payments securely using India's trusted gateway.
                </p>
              </div>

              {/* Payment Box Container */}
              <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 text-center space-y-4 shadow-inner">
                <div>
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest block mb-1">
                    Direct Payment Link
                  </span>
                  <p className="text-xs text-slate-300 font-medium">
                    Click below to initiate instant checkout via UPI, Cards, Netbanking, or Wallets:
                  </p>
                </div>

                {/* Embedded Live Razorpay Payment Button */}
                <div className="py-2 flex items-center justify-center min-h-[52px]">
                  <RazorpayPaymentButton buttonId="pl_TWOP7ezLFPazQW" />
                </div>

                <div className="pt-2 border-t border-slate-850 flex items-center justify-center gap-3 text-[10px] text-slate-500">
                  <span className="flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> 256-bit Encrypted
                  </span>
                  <span>•</span>
                  <span>Instant Activation</span>
                </div>
              </div>

              {/* Supported Methods */}
              <div className="space-y-2 text-center text-[11px] text-slate-400 bg-slate-950/40 p-3 rounded-xl border border-slate-850">
                <p className="font-semibold text-slate-300">Accepted Payment Methods</p>
                <div className="flex flex-wrap justify-center gap-2 pt-1 text-[10px] text-slate-400">
                  <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800">Google Pay</span>
                  <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800">PhonePe / Paytm</span>
                  <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800">Credit / Debit Cards</span>
                  <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800">Net Banking</span>
                </div>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* PLANS & TIERS COMPARISON TAB */}
      {activePlanTab === 'plans' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-2xl bg-slate-900/40 border border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-white">Select Your Workshop Scale</h3>
              <p className="text-xs text-slate-400">Upgrade or customize your fabrication software license anytime.</p>
            </div>

            {/* Annual toggle */}
            <div className="flex items-center gap-2 p-1 bg-slate-950 border border-slate-800 rounded-xl text-xs font-semibold">
              <button
                onClick={() => setIsAnnual(false)}
                className={`px-3 py-1.5 rounded-lg transition-all ${!isAnnual ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                Monthly
              </button>
              <button
                onClick={() => setIsAnnual(true)}
                className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1 ${isAnnual ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                Annual <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 px-1 rounded">20% OFF</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Starter Plan */}
            <div className="p-6 rounded-2xl bg-slate-900/40 border border-slate-800 flex flex-col justify-between space-y-6">
              <div>
                <h4 className="text-base font-bold text-white">Starter Fabricator</h4>
                <p className="text-xs text-slate-400 mt-1">For independent aluminum workshops.</p>
                <div className="mt-4">
                  <span className="text-2xl font-bold font-mono text-white">₹{isAnnual ? '999' : '1,299'}</span>
                  <span className="text-xs text-slate-500 font-normal"> / month</span>
                </div>
                <ul className="mt-5 space-y-2.5 text-xs text-slate-300">
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Standard Window Types</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Local Offline Database</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Single Workshop User</span>
                  </li>
                </ul>
              </div>
              <button
                onClick={() => setActivePlanTab('current')}
                className="w-full py-2.5 rounded-xl border border-slate-800 hover:bg-slate-800 text-xs font-bold text-slate-300 cursor-pointer transition-all"
              >
                View Details
              </button>
            </div>

            {/* Pro Plan (Current Active) */}
            <div className="p-6 rounded-2xl bg-gradient-to-b from-indigo-950/40 to-slate-900/90 border-2 border-indigo-500/50 shadow-lg shadow-indigo-500/10 flex flex-col justify-between space-y-6 relative">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-bold uppercase tracking-wider shadow">
                Current Plan
              </div>
              <div>
                <h4 className="text-base font-bold text-white flex items-center gap-2">
                  Pro Fabricator
                  <Sparkles className="w-4 h-4 text-amber-400" />
                </h4>
                <p className="text-xs text-slate-400 mt-1">For professional glass & aluminum factories.</p>
                <div className="mt-4">
                  <span className="text-2xl font-bold font-mono text-indigo-300">₹{isAnnual ? '2,499' : '2,999'}</span>
                  <span className="text-xs text-slate-500 font-normal"> / month</span>
                </div>
                <ul className="mt-5 space-y-2.5 text-xs text-slate-200">
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Complete Nakoda & Bhopal Catalog</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>AI Formula Optimizer & Reviewer</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Turso Cloud Sync + Offline SQLite</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Multi-User Profiles & Access Roles</span>
                  </li>
                </ul>
              </div>
              <button
                disabled
                className="w-full py-2.5 rounded-xl bg-indigo-600/30 border border-indigo-500/30 text-xs font-bold text-indigo-300 cursor-default"
              >
                Active License
              </button>
            </div>

            {/* Enterprise Plan */}
            <div className="p-6 rounded-2xl bg-slate-900/40 border border-slate-800 flex flex-col justify-between space-y-6">
              <div>
                <h4 className="text-base font-bold text-white">Enterprise Industrial</h4>
                <p className="text-xs text-slate-400 mt-1">Multi-branch plants and manufacturing lines.</p>
                <div className="mt-4">
                  <span className="text-2xl font-bold font-mono text-white">₹{isAnnual ? '5,999' : '6,999'}</span>
                  <span className="text-xs text-slate-500 font-normal"> / month</span>
                </div>
                <ul className="mt-5 space-y-2.5 text-xs text-slate-300">
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Unlimited CNC & Saw Exports</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Custom Profile Extrusion Modeling</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Dedicated Technical Account Manager</span>
                  </li>
                </ul>
              </div>
              <button
                onClick={() => setActivePlanTab('current')}
                className="w-full py-2.5 rounded-xl border border-slate-800 hover:bg-slate-800 text-xs font-bold text-slate-300 cursor-pointer transition-all"
              >
                Upgrade via Razorpay
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BILLING & INVOICES TAB */}
      {activePlanTab === 'invoices' && (
        <div className="space-y-4">
          <div className="p-5 rounded-2xl bg-slate-900/40 border border-slate-800/80">
            <h3 className="text-sm font-bold text-white mb-1 flex items-center gap-2">
              <FileText className="w-4 h-4 text-indigo-400" />
              Recent Payment Receipts & Invoices
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Download tax invoices and transaction vouchers for GST accounting.
            </p>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 text-[10px] uppercase tracking-wider">
                    <th className="pb-3 font-semibold">Invoice #</th>
                    <th className="pb-3 font-semibold">Billing Date</th>
                    <th className="pb-3 font-semibold">Plan Description</th>
                    <th className="pb-3 font-semibold">Amount</th>
                    <th className="pb-3 font-semibold">Status</th>
                    <th className="pb-3 font-semibold text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-850/60">
                  <tr className="hover:bg-slate-850/30 transition-colors">
                    <td className="py-3 font-mono text-slate-200">INV-2026-0819</td>
                    <td className="py-3 text-slate-400">Sep 01, 2026</td>
                    <td className="py-3 text-white font-medium">Pro Fabricator Suite (Monthly)</td>
                    <td className="py-3 font-mono font-bold text-slate-200">₹2,999</td>
                    <td className="py-3">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        Paid
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <button 
                        onClick={() => alert("Invoice INV-2026-0819 download initiated.")}
                        className="p-1.5 rounded-lg hover:bg-slate-800 text-indigo-400 hover:text-indigo-300 transition-colors cursor-pointer"
                        title="Download Invoice"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                  <tr className="hover:bg-slate-850/30 transition-colors">
                    <td className="py-3 font-mono text-slate-200">INV-2026-0715</td>
                    <td className="py-3 text-slate-400">Aug 01, 2026</td>
                    <td className="py-3 text-white font-medium">Pro Fabricator Suite (Monthly)</td>
                    <td className="py-3 font-mono font-bold text-slate-200">₹2,999</td>
                    <td className="py-3">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        Paid
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <button 
                        onClick={() => alert("Invoice INV-2026-0715 download initiated.")}
                        className="p-1.5 rounded-lg hover:bg-slate-800 text-indigo-400 hover:text-indigo-300 transition-colors cursor-pointer"
                        title="Download Invoice"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Support / Help footer */}
      <div className="p-4 rounded-xl bg-slate-950/40 border border-slate-850 flex items-center justify-between text-xs text-slate-400">
        <div className="flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-indigo-400" />
          <span>Need custom enterprise invoicing or GST billing details?</span>
        </div>
        <a 
          href="mailto:billing@antigravity.com" 
          className="text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1"
        >
          Contact Accounts Support <ArrowUpRight className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
};

// ----------------------------------------------------
// RAZORPAY PAYMENT BUTTON WRAPPER COMPONENT
// ----------------------------------------------------
interface RazorpayPaymentButtonProps {
  buttonId: string;
}

export const RazorpayPaymentButton: React.FC<RazorpayPaymentButtonProps> = ({ buttonId }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Reset container contents
    container.innerHTML = '';
    setLoadError(false);
    setIsLoading(true);

    const form = document.createElement('form');
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/payment-button.js';
    script.setAttribute('data-payment_button_id', buttonId);
    script.async = true;

    script.onload = () => {
      setIsLoading(false);
    };

    script.onerror = () => {
      setIsLoading(false);
      setLoadError(true);
    };

    form.appendChild(script);
    container.appendChild(form);

    // Timeout safety fallback (in case ad-blocker silences script)
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 2500);

    return () => {
      clearTimeout(timer);
      if (container) {
        container.innerHTML = '';
      }
    };
  }, [buttonId]);

  return (
    <div className="w-full flex flex-col items-center justify-center">
      {isLoading && (
        <div className="flex items-center gap-2 text-xs text-indigo-400 py-2">
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          <span>Loading Razorpay Checkout...</span>
        </div>
      )}

      {loadError && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-center gap-2 max-w-md">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>If Razorpay button is blocked by ad-blocker, please allow checkout.razorpay.com or open directly.</span>
        </div>
      )}

      <div ref={containerRef} className="flex items-center justify-center" />
    </div>
  );
};
export default Accounts;
