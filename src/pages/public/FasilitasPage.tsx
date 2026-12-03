import { useState } from 'react';
import { Monitor, Network, Tv, Wifi } from 'lucide-react';
import {
  summarizeVerifiedFacilities,
  VERIFIED_FACILITY_SOURCE,
  VERIFIED_LAB_FACILITIES,
  VERIFIED_PC_SPECIFICATIONS,
  VERIFIED_SHARED_NETWORK,
  type FacilityLabCode,
} from '../../data/verifiedFacilities';

export function FasilitasPage() {
  const [labFilter, setLabFilter] = useState<'ALL' | FacilityLabCode>('ALL');
  const selectedLabCode = labFilter === 'ALL' ? undefined : labFilter;
  const totals = summarizeVerifiedFacilities(selectedLabCode);
  const labs = VERIFIED_LAB_FACILITIES.filter(
    (lab) => labFilter === 'ALL' || lab.code === labFilter
  );

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-14 sm:px-6 lg:px-8">
      <header>
        <span className="font-mono text-xs uppercase tracking-widest text-cyan-400">
          Fasilitas Laboratorium
        </span>
        <h1 className="mt-1 font-display text-3xl font-bold text-white sm:text-4xl">
          Perangkat SW1 dan SW2
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-400">
          Kategori dan rincian perangkat mengikuti dokumen fasilitas. Kuantitas hanya dijumlahkan jika
          tercantum jelas pada sumber.
        </p>
      </header>

      <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900 p-1 text-xs">
        {(['ALL', 'SW1', 'SW2'] as const).map((code) => (
          <button
            key={code}
            type="button"
            onClick={() => setLabFilter(code)}
            aria-pressed={labFilter === code}
            className={`rounded-lg px-3 py-1.5 font-medium transition ${
              labFilter === code
                ? 'bg-cyan-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {code === 'ALL' ? 'Semua Lab' : code === 'SW1' ? 'Software 1' : 'Software 2'}
          </button>
        ))}
      </div>

      <section aria-label="Ringkasan fasilitas terverifikasi" className="grid gap-4 sm:grid-cols-3">
        {[
          {
            label: 'Unit dengan jumlah tercantum',
            value: totals.countedUnitCount,
            note: 'PC, switch, dan TV',
          },
          {
            label: 'PC dalam kondisi baik',
            value: `${totals.goodComputerCount} / ${totals.computerCount}`,
            note: 'Konfirmasi pengelola',
          },
          {
            label: 'Workstation PC',
            value: totals.computerCount,
            note: labs.map((lab) => lab.code).join(' dan '),
          },
        ].map((item) => (
          <div key={item.label} className="surface-panel rounded-2xl p-5">
            <p className="text-xs text-slate-400">{item.label}</p>
            <p className="mt-2 font-display text-3xl font-bold text-white">{item.value}</p>
            <p className="mt-1 text-xs text-slate-400">{item.note}</p>
          </div>
        ))}
      </section>

      <section aria-labelledby="lab-equipment-heading" className="space-y-5">
        <div>
          <h2 id="lab-equipment-heading" className="font-display text-2xl font-bold text-white">
            Fasilitas per laboratorium
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            PC, switch, dan televisi ditampilkan terpisah agar lokasi dan kuantitasnya tidak tercampur.
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          {labs.map((lab) => (
            <article key={lab.code} className="surface-panel rounded-3xl p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="font-mono text-xs text-cyan-300">{lab.code}</span>
                  <h3 className="mt-1 font-display text-xl font-bold text-white">{lab.name}</h3>
                </div>
                <span className="text-xs text-slate-400">Gedung Sakura · Lantai 2</span>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                  <Monitor className="h-4 w-4 text-cyan-300" />
                  <h4 className="mt-3 text-sm font-semibold text-white">Workstation PC</h4>
                  <p className="mt-1 font-mono text-lg font-bold text-white">{lab.computerCount} unit</p>
                  <p className="mt-1 text-xs text-emerald-300">
                    {lab.computerCount}/{lab.computerCount} baik*
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                  <Network className="h-4 w-4 text-cyan-300" />
                  <h4 className="mt-3 text-sm font-semibold text-white">Switch jaringan</h4>
                  <p className="mt-1 font-mono text-lg font-bold text-white">{lab.switch.quantity} unit</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {lab.switch.brand} {lab.switch.model} · {lab.switch.ports} port Gigabit
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                  <Tv className="h-4 w-4 text-cyan-300" />
                  <h4 className="mt-3 text-sm font-semibold text-white">Televisi LED</h4>
                  <p className="mt-1 text-sm font-semibold text-white">
                    {lab.television.quantity === null
                      ? 'Jumlah tidak tercantum'
                      : `${lab.television.quantity} unit`}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {lab.television.brand} {lab.television.model}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="computer-specs-heading" className="surface-panel rounded-3xl p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <Monitor className="h-5 w-5 text-cyan-300" />
          <h2 id="computer-specs-heading" className="font-display text-xl font-bold text-white">
            Spesifikasi PC terkonfirmasi
          </h2>
        </div>
        <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Model', VERIFIED_PC_SPECIFICATIONS.model],
            ['Prosesor', VERIFIED_PC_SPECIFICATIONS.processor],
            ['Memori', `RAM ${VERIFIED_PC_SPECIFICATIONS.memory}`],
            ['Penyimpanan', VERIFIED_PC_SPECIFICATIONS.storage],
            ['Grafis', VERIFIED_PC_SPECIFICATIONS.graphics],
            ['Sistem operasi', VERIFIED_PC_SPECIFICATIONS.operatingSystem],
            ['Monitor', VERIFIED_PC_SPECIFICATIONS.monitor],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-slate-400">{label}</dt>
              <dd className="mt-0.5 font-medium text-white">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-5 border-t border-slate-800 pt-4 text-xs leading-relaxed text-slate-400">
          * Kondisi baik untuk seluruh PC adalah konfirmasi pengelola setelah penggantian unit pada 2026.
          Spesifikasi umum ini dikonfirmasi berlaku pada SW1 dan SW2; nomor inventaris per unit belum
          tercantum.
        </p>
      </section>

      <section aria-labelledby="shared-network-heading" className="grid gap-4 md:grid-cols-2">
        <article className="surface-panel rounded-2xl p-5">
          <Wifi className="h-5 w-5 text-cyan-300" />
          <h2 id="shared-network-heading" className="mt-3 font-display text-lg font-bold text-white">
            Router Wi-Fi
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            {VERIFIED_SHARED_NETWORK.router.brand} {VERIFIED_SHARED_NETWORK.router.model}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {VERIFIED_SHARED_NETWORK.router.ports} port · Jumlah dan lab penempatan tidak dicantumkan pada dokumen
          </p>
        </article>
        <article className="surface-panel rounded-2xl p-5">
          <Network className="h-5 w-5 text-cyan-300" />
          <h2 className="mt-3 font-display text-lg font-bold text-white">Koneksi internet</h2>
          <p className="mt-1 text-sm text-slate-300">{VERIFIED_SHARED_NETWORK.internetProvider}</p>
          <p className="mt-1 text-xs text-slate-400">Provider tercantum pada data SW1 dan SW2</p>
        </article>
      </section>

      <p className="text-xs leading-relaxed text-slate-500">
        Sumber: {VERIFIED_FACILITY_SOURCE}. Total unit yang dihitung mencakup PC, switch, dan televisi
        (40 PC + 4 switch + 2 TV);
        router tetap ditampilkan tanpa menebak jumlahnya. Data ini adalah ringkasan sumber,
        belum merupakan catatan inventaris individual di Supabase.
      </p>
    </div>
  );
}
