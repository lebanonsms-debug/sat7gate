'use client'

import { ChevronDown } from 'lucide-react'
import { categoryLabel } from '@/lib/categories'

export type PersonRow = {
  id: string
  full_name: string
  given_name?: string
  family_name?: string
  person_category: string
  identification_number?: string
  company?: string
}

interface SearchResultsProps {
  filteredPersons: PersonRow[]
  onSelect: (person: PersonRow) => void
}

export function SearchResults({ filteredPersons, onSelect }: SearchResultsProps) {
  return (
    <div className="absolute z-20 w-full mt-1 rounded-xl border border-slate-700 bg-slate-950 backdrop-blur-xl shadow-xl overflow-hidden">
      {filteredPersons.map(p => (
        <button
          key={p.id}
          type="button"
          className="w-full px-4 py-3 text-left hover:bg-white/[0.05] transition-colors flex items-center justify-between border-b border-slate-800 last:border-0"
          onClick={() => onSelect(p)}
        >
          <div>
            <p className="text-sm font-medium text-white">{p.full_name}</p>
            <p className="text-xs text-slate-400">{categoryLabel(p.person_category)}</p>
          </div>
          <ChevronDown className="w-4 h-4 text-slate-500" />
        </button>
      ))}
    </div>
  )
}
