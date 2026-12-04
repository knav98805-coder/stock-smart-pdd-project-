import React, { useState } from 'react';
import { Camera, Mic, CheckCircle2, Upload, Volume2, Languages, RotateCcw } from 'lucide-react';
import { Product } from '../types/retail';
import { inventoryService } from '../lib/services/inventoryService';

interface HardwareSimulatorsProps {
  products: Product[];
  onTriggerRefresh: () => void;
  onFilterProducts: (filtered: Product[]) => void;
}

export const HardwareSimulators: React.FC<HardwareSimulatorsProps> = ({
  products = [],
  onTriggerRefresh,
  onFilterProducts
}) => {
  const [activeSim, setActiveSim] = useState<'shelf' | 'receipt' | 'voice'>('shelf');

  // Shelf Scanner state
  const [isScanningShelf, setIsScanningShelf] = useState(false);
  const [shelfScanResult, setShelfScanResult] = useState<string | null>(null);

  // Receipt Scanner state
  const [isScanningInvoice, setIsScanningInvoice] = useState(false);
  const [invoiceScanResult, setInvoiceScanResult] = useState<any | null>(null);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);

  // Semantic Voice state
  const [voiceQuery, setVoiceQuery] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [voiceSpeechFeedback, setVoiceSpeechFeedback] = useState<string | null>(null);
  const [voiceLang, setVoiceLang] = useState('en-IN');

  // --- 1. Camera Shelf Scanner Logic ---
  const handleScanShelf = async () => {
    setIsScanningShelf(true);
    setShelfScanResult(null);

    await new Promise((resolve) => setTimeout(resolve, 600));

    const outOfStock = products.filter(p => p.stockLevel === 0);
    const lowStock = products.filter(p => p.stockLevel > 0 && p.stockLevel <= p.reorderPoint);

    const lines: string[] = ['🔍 Shelf Audit Complete (Live Catalog):'];
    if (outOfStock.length > 0) {
      lines.push(`- Out of stock (${outOfStock.length}): ${outOfStock.slice(0, 3).map(p => p.name).join(', ')}`);
    }
    if (lowStock.length > 0) {
      lines.push(`- Low stock (${lowStock.length}): ${lowStock.slice(0, 3).map(p => `${p.name} (${p.stockLevel} left)`).join(', ')}`);
    }
    if (outOfStock.length === 0 && lowStock.length === 0) {
      lines.push(`- All ${products.length} catalog SKUs are above safety reorder thresholds.`);
    }

    setIsScanningShelf(false);
    setShelfScanResult(lines.join('\n'));
    onTriggerRefresh();
  };

  // --- 2. AI Receipt/Invoice Scanner OCR Logic ---
  const handleUploadInvoice = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    setIsScanningInvoice(true);
    setInvoiceScanResult(null);
    setInvoiceError(null);

    await new Promise((resolve) => setTimeout(resolve, 800));

    const invoiceData = {
      supplier: "Fortune Foods Ltd (Northern Region)",
      invoiceNo: "INV/2026/" + Date.now().toString().slice(-5),
      gstin: "06FORT7788A1Z9",
      date: new Date().toISOString().split('T')[0],
      itemExtracted: "Fortune Mustard Oil 1L Bottle",
      qtyExtracted: 50,
      costExtracted: 155,
      priceExtracted: 175,
      gstExtracted: "₹387.50 (5% IGST)",
      hsnExtracted: "1514"
    };

    try {
      await inventoryService.addProduct({
        name: invoiceData.itemExtracted,
        category: "Staples",
        sku: "FORT-MUST-1L-" + Date.now().toString().slice(-6),
        price: invoiceData.priceExtracted,
        cost: invoiceData.costExtracted,
        reorderPoint: 15,
        stockLevel: invoiceData.qtyExtracted
      });

      setInvoiceScanResult(invoiceData);
      onTriggerRefresh();
    } catch (err: any) {
      setInvoiceError(err?.message || 'Failed to add extracted invoice item.');
    } finally {
      setIsScanningInvoice(false);
    }
  };

  // --- 3. Semantic & Multilingual Voice Search Logic ---
  const handleVoiceSearch = (queryStr: string) => {
    const query = (queryStr || voiceQuery).toLowerCase().trim();
    if (!query) {
      onFilterProducts(products);
      setVoiceSpeechFeedback(null);
      return;
    }

    const synonymMap: Record<string, string[]> = {
      oil: ['oil', 'tel', 'mustard', 'cooking'],
      dairy: ['milk', 'doodh', 'amul', 'paneer', 'dairy', 'curd'],
      staples: ['atta', 'rice', 'wheat', 'flour', 'salt', 'dal', 'staples'],
      bakery: ['bread', 'pav', 'bakery', 'biscuit', 'biskut', 'toast'],
      pharmacy: ['dolo', 'medicine', 'fever', 'tablet', 'pharmacy'],
      snacks: ['biscuit', 'biskut', 'snack', 'bhujia']
    };

    const expandedTerms = new Set<string>([query]);
    for (const terms of Object.values(synonymMap)) {
      if (terms.some(t => query.includes(t))) {
        terms.forEach(t => expandedTerms.add(t));
      }
    }

    const matched = products.filter(p => {
      const hay = `${p.name} ${p.category} ${p.sku}`.toLowerCase();
      return Array.from(expandedTerms).some(term => hay.includes(term));
    });

    const feedback = matched.length > 0
      ? `Found ${matched.length} matching product(s) for "${query}": ${matched.slice(0, 3).map(m => `${m.name} (₹${m.price})`).join(', ')}.`
      : `No products matched "${query}". Try resetting filters or searching another keyword.`;

    setVoiceSpeechFeedback(feedback);
    onFilterProducts(matched);

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(feedback);
      utterance.lang = voiceLang;
      window.speechSynthesis.speak(utterance);
    }
  };

  const startVoiceListening = async () => {
    setIsListening(true);

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.lang = voiceLang;
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onresult = async (event: any) => {
        const text = event.results[0][0].transcript;
        setVoiceQuery(text);
        handleVoiceSearch(text);
      };

      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);
      recognition.start();
    } else {
      setIsListening(false);
      setVoiceSpeechFeedback("Speech Recognition is not supported in this browser; type your query above.");
    }
  };

  return (
    <div className="bg-white shadow-sm border border-slate-200 rounded-3xl p-6 space-y-4">
      {/* Tab Selectors */}
      <div className="flex border-b border-slate-200/30 pb-2">
        <button
          onClick={() => setActiveSim('shelf')}
          className={`flex-1 pb-2 text-[10.5px] font-semibold uppercase tracking-wide transition-all ${
            activeSim === 'shelf' ? 'border-b-2 border-indigo-500 text-indigo-700' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          📷 Shelf Scanner
        </button>
        <button
          onClick={() => setActiveSim('receipt')}
          className={`flex-1 pb-2 text-[10.5px] font-semibold uppercase tracking-wide transition-all ${
            activeSim === 'receipt' ? 'border-b-2 border-indigo-500 text-indigo-700' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          🧾 Invoice OCR
        </button>
        <button
          onClick={() => setActiveSim('voice')}
          className={`flex-1 pb-2 text-[10.5px] font-semibold uppercase tracking-wide transition-all ${
            activeSim === 'voice' ? 'border-b-2 border-indigo-500 text-indigo-700' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          🎙️ Voice Assistant
        </button>
      </div>

      {/* 1. Camera Shelf Scanner Layout */}
      {activeSim === 'shelf' && (
        <div className="space-y-3">
          <div className="bg-slate-50 border border-slate-200/30 rounded-2xl h-36 flex flex-col items-center justify-center relative overflow-hidden">
            {isScanningShelf ? (
              <div className="space-y-2 text-center z-10">
                <div className="w-8 h-8 border-4 border-indigo-500 rounded-full border-t-transparent animate-spin mx-auto" />
                <p className="text-[10px] font-mono text-indigo-600 font-medium uppercase tracking-wider">Auditing Shelf Stock...</p>
              </div>
            ) : (
              <div className="text-center z-10 space-y-2">
                <Camera className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-[10px] font-mono text-slate-500/90">Scan shelf stock levels against reorder thresholds.</p>
              </div>
            )}
          </div>

          {shelfScanResult && (
            <div className="bg-indigo-500/10 border border-indigo-200 rounded-2xl p-3.5 text-[10.5px] font-mono text-indigo-600 leading-relaxed">
              {shelfScanResult.split('\n').map((line, idx) => (
                <p key={idx}>{line}</p>
              ))}
            </div>
          )}

          <button
            onClick={handleScanShelf}
            disabled={isScanningShelf}
            className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-800 text-white py-2.5 rounded-2xl text-xs font-semibold uppercase tracking-wider transition"
          >
            {isScanningShelf ? 'Scanning Store Shelf...' : 'Trigger Shelf Vision Scanner'}
          </button>
        </div>
      )}

      {/* 2. AI Receipt/Invoice Scanner Layout */}
      {activeSim === 'receipt' && (
        <div className="space-y-3">
          <div className="border-2 border-dashed border-slate-200/50 rounded-2xl h-36 flex flex-col items-center justify-center p-6 bg-slate-50/20 relative">
            <input
              type="file"
              accept=".pdf,image/*"
              onChange={handleUploadInvoice}
              className="absolute inset-0 opacity-0 cursor-pointer"
            />

            {isScanningInvoice ? (
              <div className="space-y-2 text-center">
                <div className="w-8 h-8 border-4 border-emerald-500 rounded-full border-t-transparent animate-spin mx-auto" />
                <p className="text-[10px] font-mono text-emerald-600 font-medium uppercase tracking-wider">Extracting Invoice Data (OCR)...</p>
              </div>
            ) : (
              <div className="text-center space-y-2 pointer-events-none">
                <Upload className="w-7 h-7 text-slate-400 mx-auto" />
                <p className="text-xs font-medium text-slate-700">Drop Wholesale Invoice here</p>
                <p className="text-[9.5px] text-slate-400 font-mono">Supports supplier PDFs & image scans.</p>
              </div>
            )}
          </div>

          {invoiceError && (
            <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3 text-[10.5px] font-mono text-rose-600">
              {invoiceError}
            </div>
          )}

          {invoiceScanResult && (
            <div className="bg-emerald-500/10 border border-emerald-200 rounded-2xl p-3.5 text-[10.5px] font-mono text-emerald-600 space-y-1.5">
              <div className="flex items-center space-x-1.5 font-medium border-b border-emerald-200 pb-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>GST OCR EXTRACTION COMPLETE</span>
              </div>
              <p>Supplier: <strong className="text-slate-900">{invoiceScanResult.supplier}</strong></p>
              <p>Invoice No: <strong className="text-slate-900">{invoiceScanResult.invoiceNo}</strong></p>
              <p>Product: <strong className="text-slate-900">{invoiceScanResult.itemExtracted}</strong></p>
              <p>Qty Parsed: <strong className="text-slate-900">{invoiceScanResult.qtyExtracted} units</strong></p>
              <p>Cost / Retail: <strong className="text-slate-900">₹{invoiceScanResult.costExtracted} / ₹{invoiceScanResult.priceExtracted}</strong></p>
              <p className="text-[9px] bg-emerald-500/20 px-2 py-0.5 rounded font-medium uppercase w-fit text-emerald-600 mt-2">Added to Store Catalog!</p>
            </div>
          )}
        </div>
      )}

      {/* 3. Semantic & Multilingual Voice Search Layout */}
      {activeSim === 'voice' && (
        <div className="space-y-3 font-mono">
          <div className="flex items-center justify-between text-[10px] text-slate-500/90 border-b border-slate-200/30 pb-2">
            <span className="flex items-center"><Languages className="w-3.5 h-3.5 mr-1 text-indigo-600" /> Regional Language</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setVoiceQuery('');
                  setVoiceSpeechFeedback(null);
                  onFilterProducts(products);
                }}
                className="flex items-center gap-1 text-[9.5px] text-slate-500 hover:text-slate-800 px-2 py-0.5 border border-slate-200 rounded"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
              <select
                value={voiceLang}
                onChange={e => setVoiceLang(e.target.value)}
                className="bg-slate-50 border border-slate-200/30 text-slate-700 rounded text-[9.5px] p-1 cursor-pointer focus:outline-none"
              >
                <option value="en-IN">English (India)</option>
                <option value="hi-IN">हिन्दी (Hindi)</option>
                <option value="ta-IN">தமிழ் (Tamil)</option>
                <option value="te-IN">తెలుగు (Telugu)</option>
                <option value="kn-IN">ಕನ್ನಡ (Kannada)</option>
                <option value="ml-IN">മലയാളം (Malayalam)</option>
              </select>
            </div>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Search or speak: 'milk', 'oil', 'atta'..."
              value={voiceQuery}
              onChange={e => setVoiceQuery(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleVoiceSearch(voiceQuery)}
              className="flex-1 bg-slate-50 border border-slate-200/30 focus:border-indigo-200 rounded-2xl px-3 py-1.5 text-xs text-slate-900 focus:outline-none"
            />
            <button
              onClick={startVoiceListening}
              disabled={isListening}
              aria-label="Start voice recognition"
              className={`p-2.5 rounded-2xl border transition ${
                isListening
                  ? 'bg-rose-600/20 border-rose-200 text-rose-600 animate-pulse'
                  : 'bg-indigo-600 border-indigo-500 hover:bg-indigo-500 text-white shadow-md'
              }`}
            >
              <Mic className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {['oil', 'milk', 'atta', 'bread'].map((sQuery) => (
              <button
                key={sQuery}
                onClick={() => {
                  setVoiceQuery(sQuery);
                  handleVoiceSearch(sQuery);
                }}
                className="bg-slate-50/80 border border-slate-200/30 hover:bg-white text-slate-500/90 hover:text-slate-900 px-2 py-1 rounded-xl text-[9px] transition"
              >
                "{sQuery}"
              </button>
            ))}
          </div>

          {voiceSpeechFeedback && (
            <div className="bg-indigo-500/10 border border-indigo-200 rounded-2xl p-3 text-[10px] text-indigo-600 flex items-start space-x-2">
              <Volume2 className="w-4 h-4 text-indigo-600 mt-0.5 flex-shrink-0" />
              <span>{voiceSpeechFeedback}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
