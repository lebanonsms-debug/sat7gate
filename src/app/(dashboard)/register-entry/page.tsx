'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createClientComponentClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { VoiceInput } from '@/components/ui/voice-input'
import { Search, X, ChevronDown } from 'lucide-react'
import type { PersonCategory, Company } from '@/lib/types'
import { categoryLabel } from '@/lib/categories'

const CATEGORIES: { value: PersonCategory; label: string }[] = [
  { value: 'employee', label: 'Employee' },
  { value: 'freelancer', label: 'Freelancer / Contractor' },
  { value: 'contractor', label: 'Contractor / Technician' },
  { value: 'guest', label: 'Guest / Visitor' },
  { value: 'delivery', label: 'Delivery Personnel' },
  { value: 'supplier', label: 'Supplier' },
  { value: 'rental_company', label: 'Rental Company' },
  { value: 'walk_in', label: 'WALK-INS' },
  { value: 'other', label: 'Other' },
]

type PersonRow = {
  id: string
  full_name: string
  given_name?: string
  family_name?: string
  person_category: string
  identification_number?: string
  company?: string
}

type VehicleRow = {
  id: string
  plate_number: string
  manufacturer: string
  model: string
  color: string
}

export default function RegisterEntryPage() {
  const [companies, setCompanies] = useState<Company[]>([])
  const [persons, setPersons] = useState<PersonRow[]>([])
  const [vehicles, setVehicles] = useState<VehicleRow[]>([])
  const [loadingPersons, setLoadingPersons] = useState(true)
  const [selectedPerson, setSelectedPerson] = useState<PersonRow | null>(null)
  const [form, setForm] = useState({
    fullName: '',
    category: 'guest' as PersonCategory,
    notes: '',
    plateNumber: '',
    manufacturer: '',
    model: '',
    color: '',
  })
  const [loading, setLoading] = useState(false)
  const [foundPerson, setFoundPerson] = useState<PersonRow | null>(null)
  const [loadingPerson, setLoadingPerson] = useState(false)
  const [message, setMessage] = useState('')
  const [newPersonFullname, setNewPersonFullname] = useState('')
  const [newPersonCategory, setNewPersonCategory] = useState<PersonCategory>('employee')
  const [newPersonCompany, setNewPersonCompany] = useState('')
  const [newPersonSuccess, setNewPersonSuccess] = useState('')
  const [newPersonError, setNewPersonError] = useState('')
  const [vehicleForm, setVehicleForm] = useState({
    plateNumber: '',
    manufacturer: '',
    model: '',
    color: '',
  })
  const [searchQuery, setSearchQuery] = useState('')
  const [showSearchResults, setShowSearchResults] = useState(false)
  const [filteredPersons, setFilteredPersons] = useState<PersonRow[]>([])
  const searchInputRef = useRef<HTMLInputElement>(null)
  const resultsRef = useRef<HTMLDivElement>(null)

  const router = useRouter()
  const supabase = createClientComponentClient()

  const fetchCompanies = useCallback(async () => {
    const { data } = await supabase.from('companies').select('*').eq('active', true)
    setCompanies(data || [])
  }, [supabase])

  const fetchPersons = useCallback(async () => {
    const { data } = await supabase.from('persons').select('id, full_name, given_name, family_name, person_category, identification_number, company').order('full_name')
    setPersons(data || [])
    setLoadingPersons(false)
  }, [supabase])

  useEffect(() => {
    fetchCompanies()
    fetchPersons()
  }, [fetchCompanies, fetchPersons])

  // Filter persons as user types in search
  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredPersons([])
      setShowSearchResults(false)
      return
    }
    const q = searchQuery.trim().toLowerCase()
    const matches = persons.filter(p =>
      p.full_name.toLowerCase().includes(q) ||
      (p.given_name?.toLowerCase().includes(q) ?? false) ||
      (p.family_name?.toLowerCase().includes(q) ?? false) ||
      p.person_category.toLowerCase().includes(q)
    ).slice(0, 8)
    setFilteredPersons(matches)
    setShowSearchResults(matches.length > 0)
  }, [searchQuery, persons])

  // Click outside to close search results
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchInputRef.current && !searchInputRef.current.contains(e.target as Node) &&
          resultsRef.current && !resultsRef.current.contains(e.target as Node)) {
        setShowSearchResults(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const selectPersonFromSearch = (person: PersonRow) => {
    setSelectedPerson(person)
    setFoundPerson(person)
    setSearchQuery(person.full_name)
    setShowSearchResults(false)
    setForm(prev => ({
      ...prev,
      fullName: person.full_name,
      category: person.person_category as PersonCategory,
    }))
    setMessage('Person found - auto-filled')
    supabase
      .from('vehicles')
      .select('*')
      .eq('person_id', person.id)
      .then(({ data }) => {
        const list = data || []
        setVehicles(list)
        const v = list[0]
        if (v) {
          setVehicleForm({
            plateNumber: v.plate_number || '',
            manufacturer: v.manufacturer || '',
            model: v.model || '',
            color: v.color || '',
          })
        }
      })
  }

  const clearSearch = () => {
    setSearchQuery('')
    setFilteredPersons([])
    setShowSearchResults(false)
    setSelectedPerson(null)
    setFoundPerson(null)
    setVehicles([])
    setForm({ fullName: '', category: 'guest', notes: '', plateNumber: '', manufacturer: '', model: '', color: '' })
    setMessage('')
  }

  const handleCreateNewPerson = async () => {
    if (!newPersonFullname.trim()) return
    setNewPersonError('')
    setNewPersonSuccess('')
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Not authenticated')

      const { data: existing } = await supabase.from('persons').select('id').eq('full_name', newPersonFullname.trim()).eq('person_category', newPersonCategory).maybeSingle()
      if (existing) {
        setNewPersonError('Person with this name already exists')
        return
      }

      const { data: newPerson } = await supabase.from('persons').insert({
        full_name: newPersonFullname.trim(),
        person_category: newPersonCategory,
        company: newPersonCompany || null,
      }).select('id, full_name, person_category').single()

      if (!newPerson) {
        setNewPersonError('Failed to create person')
        return
      }

      let vehicleCreated = false
      if (vehicleForm.plateNumber) {
        const { error: vehicleError } = await supabase.from('vehicles').insert({
          person_id: newPerson.id,
          plate_number: vehicleForm.plateNumber,
          manufacturer: vehicleForm.manufacturer,
          model: vehicleForm.model,
          color: vehicleForm.color,
        })
        if (vehicleError) {
          setNewPersonError('Person created, but vehicle failed: ' + vehicleError.message)
        } else {
          vehicleCreated = true
        }
      }

      const { data: personVehicles } = await supabase.from('vehicles').select('*').eq('person_id', newPerson.id)
      setVehicles(personVehicles || [])
      setFoundPerson({ id: newPerson.id, full_name: newPerson.full_name, person_category: newPerson.person_category, company: newPersonCompany || undefined })
      setSelectedPerson({ id: newPerson.id, full_name: newPerson.full_name, person_category: newPerson.person_category })
      setForm(prev => ({
        ...prev,
        fullName: newPerson.full_name,
        category: newPerson.person_category,
      }))
      setSearchQuery(newPerson.full_name)
      setNewPersonSuccess(vehicleCreated ? 'Created ' + newPerson.full_name + ' + vehicle' : 'Created ' + newPerson.full_name)
      setNewPersonFullname('')
      setNewPersonCategory('employee')
      setNewPersonCompany('')
      setVehicleForm({ plateNumber: '', manufacturer: '', model: '', color: '' })
      setMessage('Created new person - ' + newPerson.full_name)
    } catch (err) {
      setNewPersonError(err instanceof Error ? err.message : 'Error creating person')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setMessage('')
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Not authenticated')

      if (!foundPerson && !selectedPerson) throw new Error('Please select a person')

      let personId: string | undefined
      if (foundPerson) {
        personId = foundPerson.id
      } else if (selectedPerson) {
        personId = selectedPerson.id
      } else {
        const { data: existingPerson } = await supabase.from('persons').select('id').eq('full_name', form.fullName).eq('person_category', form.category).maybeSingle()
        if (existingPerson) {
          personId = existingPerson.id
        } else {
          const { data: newPerson } = await supabase.from('persons').insert({
            full_name: form.fullName,
            person_category: form.category,
            notes: form.notes || null,
          }).select('id').single()
          if (!newPerson) throw new Error('Failed to create person')
          personId = newPerson.id
        }
      }

      if (!personId) throw new Error('No person selected')

      const { data: visitor, error: visitorError } = await supabase.from('visitors').insert({
        person_id: personId,
        destination_company_id: null,
        notes: form.notes,
        created_by: user.id,
      }).select('id').single()
      if (!visitor) throw new Error(visitorError?.message || 'Failed to create visitor')

      const { error: movementError } = await supabase.from('gate_movements').insert({
        visitor_id: visitor.id,
        entry_officer_id: user.id,
        status: 'inside',
      })
      if (movementError) throw new Error('Failed to create gate movement: ' + movementError.message)

      const { error: auditError } = await supabase.from('audit_logs').insert({
        user_id: user.id,
        action: 'register_entry',
        entity_type: 'visitor',
        entity_id: visitor.id,
        details: `Registered ${form.fullName} (${form.category})`,
      })
      if (auditError) console.error('Audit log error:', auditError)

      setMessage('Entry registered successfully!')
      setForm({ fullName: '', category: 'guest', notes: '', plateNumber: '', manufacturer: '', model: '', color: '' })
      setVehicleForm({ plateNumber: '', manufacturer: '', model: '', color: '' })
      setSelectedPerson(null)
      setVehicles([])
      setFoundPerson(null)
      setSearchQuery('')
      setTimeout(() => router.push('/live-gate'), 1000)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error registering entry'
      setMessage(message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="w-full">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">NEW ENTRY</h1>
        <p className="text-slate-400 mt-1">Create a new gate entry record for employee, freelancer, contractor, guest, delivery, or rental company</p>
      </div>

      <Card className="">
        <CardHeader><CardTitle>Visitor Information</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Search by name */}
            <div className="relative">
              <label className="block text-sm font-medium text-slate-300 mb-1">Search Person by Name</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                <Input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  onFocus={() => searchQuery.trim() && setShowSearchResults(true)}
                  placeholder="Type name to search and auto-fill..."
                  className="pl-10 pr-10"
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                    onClick={clearSearch}
                    aria-label="Clear search"
                  >
                    <X className="w-5 h-5" />
                  </button>
                )}
              </div>
              {showSearchResults && filteredPersons.length > 0 && (
                <div
                  ref={resultsRef}
                  className="absolute z-20 w-full mt-1 rounded-xl border border-white/[0.08] bg-slate-900/95 backdrop-blur-xl shadow-xl overflow-hidden"
                >
                  {filteredPersons.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      className="w-full px-4 py-3 text-left hover:bg-white/[0.05] transition-colors flex items-center justify-between border-b border-white/[0.04] last:border-0"
                      onClick={() => selectPersonFromSearch(p)}
                    >
                      <div>
                        <p className="text-sm font-medium text-white">{p.full_name}</p>
                        <p className="text-xs text-slate-400">{categoryLabel(p.person_category)}</p>
                      </div>
                      <ChevronDown className="w-4 h-4 text-slate-500" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* OR divider */}
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-white/[0.06]" />
              </div>
              <div className="relative flex justify-center text-xs uppercase tracking-wider text-slate-500">
                <span className="bg-slate-900/50 backdrop-blur-sm px-3 py-1">or select from list</span>
              </div>
            </div>

            {/* Select Person dropdown */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Select Person *</label>
              <Select
                value={selectedPerson?.id || ''}
                onChange={(e) => {
                  const person = persons.find(p => p.id === e.target.value)
                  if (person) {
                    setSelectedPerson(person)
                    setFoundPerson(person)
                    setSearchQuery(person.full_name)
                    setForm(prev => ({
                      ...prev,
                      fullName: person.full_name,
                      category: person.person_category as PersonCategory,
                    }))
                    setMessage('Person selected')
                    supabase
                      .from('vehicles')
                      .select('*')
                      .eq('person_id', person.id)
                      .then(({ data }) => {
                        const list = data || []
                        setVehicles(list)
                        const v = list[0]
                        if (v) {
                          setVehicleForm({
                            plateNumber: v.plate_number || '',
                            manufacturer: v.manufacturer || '',
                            model: v.model || '',
                            color: v.color || '',
                          })
                        }
                      })
                  }
                }}
                className="w-full"
              >
                <option>Select person...</option>
                {persons.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name} ({categoryLabel(p.person_category)})
                  </option>
                ))}
              </Select>
              {loadingPersons && <div className="mt-1 text-xs text-slate-400">Loading people...</div>}
              {selectedPerson && !loadingPersons && (
                <div className="mt-1 text-xs text-emerald-400">Person selected</div>
              )}
              {foundPerson && !selectedPerson && (
                <div className="mt-1 text-xs text-emerald-400">Person found - auto-filled</div>
              )}
              {loadingPerson && !foundPerson && !selectedPerson && <div className="mt-1 text-xs text-slate-400">Searching...</div>}
            </div>

            {foundPerson && (
              <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4">
                <label className="block text-sm font-medium text-slate-300 mb-3">Person Information (from database)</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
                  <div><span className="text-xs text-slate-500">Name:</span><p className="text-white font-medium">{[foundPerson.given_name, foundPerson.family_name].filter(Boolean).join(' ') || foundPerson.full_name}</p></div>
                  <div><span className="text-xs text-slate-500">Category:</span><p className="text-white">{categoryLabel(foundPerson.person_category)}</p></div>
                  {foundPerson.company && <div><span className="text-xs text-slate-500">Company:</span><p className="text-white">{companies.find(c => c.id === foundPerson.company)?.name || foundPerson.company}</p></div>}
                </div>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Notes</label>
              <VoiceInput onTranscript={(text) => setForm({ ...form, notes: form.notes ? form.notes + ' ' + text : text })}>
                <textarea className="w-full rounded-xl border border-slate-600/70 bg-white/[0.04] px-3 py-2 text-sm text-slate-100" rows={4} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
              </VoiceInput>
            </div>

            <div className="border-t border-white/[0.06] pt-4">
              <h3 className="text-lg font-medium text-white mb-4">Create New Person</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-slate-300 mb-1">Full Name *</label>
                  <Input value={newPersonFullname} onChange={e => setNewPersonFullname(e.target.value)} placeholder="Full name" />
                </div>
                <div className="md:col-span-2 lg:col-span-1">
                  <label className="block text-sm font-medium text-slate-300 mb-1">Category *</label>
                  <Select value={newPersonCategory} onChange={e => setNewPersonCategory(e.target.value as PersonCategory)}>
                    {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </Select>
                </div>
                <div className="md:col-span-2 lg:col-span-1">
                  <label className="block text-sm font-medium text-slate-300 mb-1">Company</label>
                  <Select value={newPersonCompany} onChange={e => setNewPersonCompany(e.target.value)}>
                    <option value="">Select company</option>
                    {companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </Select>
                </div>

                <div className="md:col-span-2 mt-2">
                  <p className="text-sm font-medium text-slate-400">Vehicle (optional)</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">License Plate</label>
                  <Input value={vehicleForm.plateNumber} onChange={e => setVehicleForm({ ...vehicleForm, plateNumber: e.target.value })} placeholder="e.g. 1234 ABC" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">Manufacturer</label>
                  <Input value={vehicleForm.manufacturer} onChange={e => setVehicleForm({ ...vehicleForm, manufacturer: e.target.value })} placeholder="e.g. Toyota" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">Model</label>
                  <Input value={vehicleForm.model} onChange={e => setVehicleForm({ ...vehicleForm, model: e.target.value })} placeholder="e.g. Camry" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">Color</label>
                  <Input value={vehicleForm.color} onChange={e => setVehicleForm({ ...vehicleForm, color: e.target.value })} placeholder="e.g. Blue" />
                </div>

                <div className="md:col-span-2 flex gap-3">
                  <Button type="button" className="flex-1 bg-cyan-600 hover:bg-cyan-700 h-12" onClick={handleCreateNewPerson} disabled={!newPersonFullname}>
                    Create Person
                  </Button>
                  {newPersonError && <p className="text-sm text-red-400">{newPersonError}</p>}
                  {newPersonSuccess && <p className="text-sm text-emerald-400">{newPersonSuccess}</p>}
                </div>
              </div>
            </div>

            {vehicles.length > 0 && (
              <div className="p-3 rounded-lg bg-cyan-500/10 border border-cyan-500/30">
                <h4 className="text-sm font-medium text-cyan-400 mb-2">Existing Vehicles ({vehicles.length})</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {vehicles.map(v => (
                    <div key={v.id} className="text-xs text-slate-300 flex items-center gap-2">
                      <span className="font-medium">{String(v.plate_number || 'N/A').toUpperCase()}</span>
                      {v.manufacturer && <span className="text-slate-500">{v.manufacturer}</span>}
                      {v.model && <span className="text-slate-500">{v.model}</span>}
                      {v.color && <span className="text-slate-500">{v.color}</span>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {message && <p className={`text-sm ${message.includes('✓') || message.includes('successfully') || message.includes('Created') || message.includes('found') ? 'text-emerald-400' : 'text-red-400'}`}>{message}</p>}

            <div className="flex flex-col sm:flex-row gap-3">
              <Button type="submit" className="flex-1 bg-cyan-600 hover:bg-cyan-700 h-12" disabled={loading}>
                {loading ? 'Registering...' : 'Register Entry'}
              </Button>
              <Button type="button" variant="outline" className="sm:w-32 h-12" onClick={clearSearch}>
                Clear
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
