import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { LabCode, Laboratory } from '../types/database';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

interface LabFilterContextValue {
  selectedLab: LabCode;
  setSelectedLab: (code: LabCode) => void;
  laboratories: Laboratory[];
  loading: boolean;
  error: string | null;
  reloadLabs: () => Promise<void>;
  getLabIdByCode: (code: 'SW1' | 'SW2') => string | null;
  getSelectedLabId: () => string | null;
}

export function resolveSelectedLabId(
  selectedLab: LabCode,
  laboratories: Array<Pick<Laboratory, 'id' | 'code'>>,
  loadError: string | null
): string | null {
  if (selectedLab === 'ALL') return null;
  const laboratory = laboratories.find((lab) => lab.code === selectedLab);
  if (!laboratory) {
    throw new Error(loadError ?? `Laboratorium ${selectedLab} tidak tersedia; data tidak dimuat.`);
  }
  return laboratory.id;
}

const LabFilterContext = createContext<LabFilterContextValue | null>(null);

export function LabFilterProvider({ children }: { children: ReactNode }) {
  const [selectedLab, setSelectedLab] = useState<LabCode>('ALL');
  const [laboratories, setLaboratories] = useState<Laboratory[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);

  const reloadLabs = async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from('laboratories')
      .select('*')
      .order('code', { ascending: true });
    if (err) {
      setError(err.message);
    } else {
      setLaboratories((data ?? []) as Laboratory[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    void reloadLabs();
  }, []);

  const getLabIdByCode = (code: 'SW1' | 'SW2') =>
    laboratories.find((lab) => lab.code === code)?.id ?? null;
  const getSelectedLabId = () => resolveSelectedLabId(selectedLab, laboratories, error);

  return (
    <LabFilterContext.Provider
      value={{
        selectedLab,
        setSelectedLab,
        laboratories,
        loading,
        error,
        reloadLabs,
        getLabIdByCode,
        getSelectedLabId,
      }}
    >
      {children}
    </LabFilterContext.Provider>
  );
}

export function useLabFilter(): LabFilterContextValue {
  const ctx = useContext(LabFilterContext);
  if (!ctx) throw new Error('useLabFilter must be used within LabFilterProvider');
  return ctx;
}
