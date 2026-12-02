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
