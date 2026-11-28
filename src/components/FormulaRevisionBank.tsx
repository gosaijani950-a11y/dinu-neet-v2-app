// src/components/FormulaRevisionBank.tsx
// Ultra-Advanced Formula, Concept & NCERT High-Yield Revision Bank for NEET UG 2027

import React, { useState, useMemo } from 'react';

export type FormulaSubject = 'All' | 'Physics' | 'Chemistry' | 'Biology';
export type MasteryStatus = 'Needs Practice' | 'Reviewing' | 'Mastered';

export interface FormulaCardItem {
  id: string;
  subject: Exclude<FormulaSubject, 'All'>;
  chapter: string;
  title: string;
  formulaOrRule: string;
  ncertRef: string;
  trapNote: string;
  status: MasteryStatus;
  starred: boolean;
}

const INITIAL_FORMULA_CARDS: FormulaCardItem[] = [
  {
    id: 'FRM_PHY_01',
    subject: 'Physics',
    chapter: 'Electrostatics & Gauss Law',
    title: 'Electric Field of Infinite Sheet vs Spherical Shell',
    formulaOrRule: 'Sheet: E = σ / (2ε₀)  |  Outside Shell: E = kQ / r²  |  Inside Shell: E = 0',
    ncertRef: 'NCERT XII Phy • Ch 1 • Sec 1.14–1.15',
    trapNote: 'Infinite sheet field is independent of distance r; non-conducting thick sheet has σ / ε₀.',
    status: 'Reviewing',
    starred: true,
  },
  {
    id: 'FRM_PHY_02',
    subject: 'Physics',
    chapter: 'Alternating Current & Resonance',
    title: 'Series LCR Resonance & Quality Factor',
    formulaOrRule: 'ω₀ = 1 / √(LC)  |  At Resonance: XL = XC, Z = R  |  Q = (1/R)√(L/C)',
    ncertRef: 'NCERT XII Phy • Ch 7 • Sec 7.6–7.7',
    trapNote: 'At resonance, current is maximum and phase difference between voltage and current is zero.',
    status: 'Needs Practice',
    starred: false,
  },
  {
    id: 'FRM_CHEM_01',
    subject: 'Chemistry',
    chapter: 'Chemical Kinetics',
    title: 'First-Order Half-Life & Arrhenius Relation',
    formulaOrRule: 't₁/₂ = 0.693 / k  |  ln(k₂/k₁) = (Ea / R) × [(T₂ - T₁) / (T₁T₂)]',
    ncertRef: 'NCERT XII Chem • Ch 3 • Sec 3.3–3.5',
    trapNote: 'First-order half-life is independent of initial concentration [A]₀.',
    status: 'Mastered',
    starred: true,
  },
  {
    id: 'FRM_CHEM_02',
    subject: 'Chemistry',
    chapter: 'Ionic & Chemical Equilibrium',
    title: 'Ostwald Dilution & Henderson Buffer',
    formulaOrRule: 'α = √(Ka / C) (for α ≪ 1)  |  pH = pKa + log([Salt] / [Acid])',
    ncertRef: 'NCERT XI Chem • Ch 6 • Sec 6.7–6.8',
    trapNote: 'Increasing dilution increases degree of ionization α for weak electrolytes.',
    status: 'Reviewing',
    starred: false,
  },
  {
    id: 'FRM_BIO_01',
    subject: 'Biology',
    chapter: 'Molecular Basis of Inheritance',
    title: 'Genetic Code & Lac Operon Key Rules',
    formulaOrRule: '64 Codons: 61 sense + 3 stop (UAA, UAG, UGA)  |  AUG = Start (Met)',
    ncertRef: 'NCERT XII Bio • Ch 5 • Sec 5.4–5.6',
    trapNote: 'Genetic code is unambiguous, degenerate, and nearly universal, but non-overlapping.',
    status: 'Reviewing',
    starred: true,
  },
  {
    id: 'FRM_BIO_02',
    subject: 'Biology',
    chapter: 'Photosynthesis in Higher Plants',
    title: 'C3 vs C4 Primary CO₂ Acceptor & ATP Cost',
    formulaOrRule: 'C3 Acceptor: RuBP (5C)  |  C4 Acceptor: PEP (3C) → OAA (4C)',
    ncertRef: 'NCERT XI Bio • Ch 11 • Sec 11.4–11.5',
    trapNote: 'RuBisCO has much higher affinity for CO₂ than O₂ when CO₂/O₂ ratio is high.',
    status: 'Needs Practice',
    starred: false,
  },
];

export const FormulaRevisionBank: React.FC = () => {
  const [cards, setCards] = useState<FormulaCardItem[]>(INITIAL_FORMULA_CARDS);
  const [selectedSubject, setSelectedSubject] = useState<FormulaSubject>('All');
  const [onlyStarred, setOnlyStarred] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  const filteredCards = useMemo(() => {
    return cards.filter((c) => {
      if (selectedSubject !== 'All' && c.subject !== selectedSubject) return false;
      if (onlyStarred && !c.starred) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          c.title.toLowerCase().includes(q) ||
          c.chapter.toLowerCase().includes(q) ||
          c.formulaOrRule.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [cards, selectedSubject, onlyStarred, searchQuery]);

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleStar = (id: string) => {
    setCards((prev) => prev.map((c) => (c.id === id ? { ...c, starred: !c.starred } : c)));
  };

  const cycleStatus = (id: string) => {
    const order: MasteryStatus[] = ['Needs Practice', 'Reviewing', 'Mastered'];
    setCards((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const nextIdx = (order.indexOf(c.status) + 1) % order.length;
        return { ...c, status: order[nextIdx] };
      })
    );
  };

  const masteredCount = cards.filter((c) => c.status === 'Mastered').length;

  return (
    <div className="p-3 space-y-3 pb-28 text-xs">
      {/* HEADER & MASTERY SUMMARY */}
      <div className="rounded-2xl bg-slate-900 border border-cyan-500/30 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="font-black text-cyan-400">📐 Formula & NCERT Revision Bank</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-bold">
            Mastered: {masteredCount}/{cards.length}
          </span>
        </div>

        <div className="flex gap-2">
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search formula, chapter, or rule..."
            className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white outline-none"
          />
          <button
            onClick={() => setOnlyStarred((s) => !s)}
            className={`px-3 py-2 rounded-xl font-bold border ${
              onlyStarred
                ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                : 'bg-slate-950 border-slate-800 text-slate-400'
            }`}
          >
            ⭐ {onlyStarred ? 'Starred' : 'All'}
          </button>
        </div>

        {/* SUBJECT FILTER PILLS */}
        <div className="flex gap-1.5 overflow-x-auto">
          {(['All', 'Physics', 'Chemistry', 'Biology'] as FormulaSubject[]).map((subj) => (
            <button
              key={subj}
              onClick={() => setSelectedSubject(subj)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold shrink-0 border ${
                selectedSubject === subj
                  ? 'bg-indigo-600 border-indigo-400 text-white'
                  : 'bg-slate-950 border-slate-800 text-slate-400'
              }`}
            >
              {subj}
            </button>
          ))}
        </div>
      </div>

      {/* FORMULA CARDS */}
      <div className="space-y-2.5">
        {filteredCards.map((card) => {
          const isRevealed = Boolean(revealedIds[card.id]);
          return (
            <div
              key={card.id}
              className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 space-y-2 shadow"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[10px] font-black text-cyan-400">
                    {card.subject} • {card.chapter}
                  </div>
                  <div className="text-xs font-black text-white mt-0.5">{card.title}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => cycleStatus(card.id)}
                    className="px-2 py-1 rounded-lg bg-slate-800 text-[10px] font-bold text-emerald-300"
                  >
                    {card.status}
                  </button>
                  <button
                    onClick={() => toggleStar(card.id)}
                    className="px-2 py-1 rounded-lg bg-slate-800 text-xs"
                  >
                    {card.starred ? '⭐' : '☆'}
                  </button>
                </div>
              </div>

              {/* ACTIVE RECALL BOX */}
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                {isRevealed ? (
                  <>
                    <div className="font-mono text-[11px] font-bold text-amber-300 break-words">
                      {card.formulaOrRule}
                    </div>
                    <div className="text-[10px] text-emerald-400 font-semibold">{card.ncertRef}</div>
                    <div className="text-[10px] text-rose-300 bg-rose-950/40 border border-rose-500/25 rounded-lg p-2">
                      ⚠️ {card.trapNote}
                    </div>
                  </>
                ) : (
                  <div className="text-[11px] text-slate-400 italic">
                    Active Recall Mode: Try recalling the formula & NCERT trap first, then reveal.
                  </div>
                )}

                <button
                  onClick={() => toggleReveal(card.id)}
                  className="text-[11px] font-bold text-cyan-400 underline pt-0.5"
                >
                  {isRevealed ? 'Hide Formula & Trap' : '👁️ Reveal Formula, NCERT & Trap'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
