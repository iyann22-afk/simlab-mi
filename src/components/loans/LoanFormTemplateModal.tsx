import { Printer } from 'lucide-react';
import { ModalDialog } from '../common/ModalDialog';

interface LoanFormTemplateModalProps {
  open: boolean;
  onClose: () => void;
  defaultBorrowerName?: string;
  defaultBorrowerIdNumber?: string;
  defaultLabName?: string;
}

export function LoanFormTemplateModal({
  open,
  onClose,
  defaultBorrowerName = '',
  defaultBorrowerIdNumber = '',
  defaultLabName = 'Laboratorium Software 1 / Software 2 (Gedung Sakura)',
}: LoanFormTemplateModalProps) {
  const handlePrint = () => {
    window.print();
  };

  return (
    <ModalDialog
      open={open}
      title="Formulir Peminjaman Alat Laboratorium — Polinela"
      onClose={onClose}
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3 print:hidden">
          <p className="text-xs text-slate-300">
            Cetak atau simpan sebagai PDF (Print → Save as PDF), isi dan tandatangani, lalu unggah kembali saat mengajukan peminjaman di SILABSMI.
          </p>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-300"
          >
            <Printer className="h-3.5 w-3.5" />
            Cetak / Simpan PDF
          </button>
        </div>

        {/* Printable Form Sheet */}
        <div className="rounded-xl border border-slate-300 bg-white p-6 text-[11px] text-slate-900 print:border-0 print:p-0">
          {/* Kop Institusi */}
          <div className="flex items-center gap-4 border-b-2 border-slate-900 pb-3">
            <img
              src="/logo-mi.png"
              alt="Logo Manajemen Informatika Polinela"
              className="h-14 w-14 object-contain"
            />
            <div className="flex-1 text-center">
              <p className="text-xs font-bold uppercase tracking-wide">
                Kementerian Pendidikan Tinggi, Sains, dan Teknologi
              </p>
              <p className="text-sm font-extrabold uppercase">Politeknik Negeri Lampung</p>
              <p className="text-xs font-bold">
                Jurusan Teknologi Informasi · Program Studi D3 Manajemen Informatika
              </p>
              <p className="text-[10px] text-slate-600">
                SILABSMI — Sistem Informasi Laboratorium Software Prodi MI · Gedung Sakura (SW1 &amp; SW2)
              </p>
            </div>
          </div>

          <h2 className="mt-4 text-center text-sm font-extrabold uppercase underline">
            Formulir Peminjaman Alat Laboratorium Software
          </h2>

          {/* Data Peminjam */}
          <div className="mt-4 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            <div>
              <span className="font-semibold">Laboratorium:</span>{' '}
              <span>{defaultLabName}</span>
            </div>
            <div>
              <span className="font-semibold">Program Studi:</span> D3 Manajemen Informatika
            </div>
            <div>
              <span className="font-semibold">Nama Peminjam:</span>{' '}
              <span>{defaultBorrowerName || '................................................'}</span>
            </div>
            <div>
              <span className="font-semibold">NIM / NIP:</span>{' '}
              <span>{defaultBorrowerIdNumber || '........................................'}</span>
            </div>
            <div>
              <span className="font-semibold">No. HP / WhatsApp:</span>{' '}
              <span>........................................</span>
            </div>
            <div>
              <span className="font-semibold">Jurusan / Instansi:</span> Teknologi Informasi / Polinela
            </div>
            <div>
              <span className="font-semibold">Mata Kuliah / Penelitian:</span>{' '}
              <span>....................................</span>
            </div>
            <div>
              <span className="font-semibold">Penggunaan Ruang Lab:</span> YA / TIDAK *(coret yang tidak perlu)
            </div>
          </div>

          {/* Tabel Daftar Alat */}
          <table className="mt-4 w-full border-collapse border border-slate-800 text-[10px]">
            <thead>
              <tr className="bg-slate-100">
                <th rowSpan={2} className="border border-slate-800 px-2 py-1 text-center">
                  No
                </th>
                <th rowSpan={2} className="border border-slate-800 px-2 py-1">
                  Nama &amp; Kode Alat yang Dipinjam
                </th>
                <th rowSpan={2} className="border border-slate-800 px-2 py-1 text-center">
                  Jumlah
                </th>
                <th colSpan={3} className="border border-slate-800 px-2 py-1 text-center">
                  Saat Peminjaman
                </th>
                <th colSpan={3} className="border border-slate-800 px-2 py-1 text-center">
                  Saat Pengembalian
                </th>
              </tr>
              <tr className="bg-slate-100">
                <th className="border border-slate-800 px-1.5 py-1 text-center">Tanggal</th>
                <th className="border border-slate-800 px-1.5 py-1 text-center">Kondisi</th>
                <th className="border border-slate-800 px-1.5 py-1 text-center">Paraf Teknisi</th>
                <th className="border border-slate-800 px-1.5 py-1 text-center">Tanggal</th>
                <th className="border border-slate-800 px-1.5 py-1 text-center">Kondisi</th>
                <th className="border border-slate-800 px-1.5 py-1 text-center">Paraf Teknisi</th>
              </tr>
            </thead>
            <tbody>
              {[1, 2, 3, 4, 5].map((num) => (
                <tr key={num}>
                  <td className="h-7 border border-slate-800 px-2 text-center">{num}</td>
                  <td className="border border-slate-800 px-2" />
                  <td className="border border-slate-800 px-2" />
                  <td className="border border-slate-800 px-2" />
                  <td className="border border-slate-800 px-2" />
                  <td className="border border-slate-800 px-2" />
                  <td className="border border-slate-800 px-2" />
                  <td className="border border-slate-800 px-2" />
                  <td className="border border-slate-800 px-2" />
                </tr>
              ))}
            </tbody>
          </table>

          {/* Tanda Tangan */}
          <div className="mt-5 grid grid-cols-3 gap-4 text-center">
            <div>
              <p>Mengetahui,</p>
              <p className="font-semibold">Kepala Laboratorium Software</p>
              <div className="h-14" />
              <p>(........................................)</p>
              <p>NIP. ..................................</p>
            </div>
            <div>
              <p>Diperiksa oleh,</p>
              <p className="font-semibold">Teknisi Laboratorium (SW1 &amp; SW2)</p>
              <div className="h-14" />
              <p className="font-semibold">Muhammad Abyan Hamid Enanie, S.T.</p>
              <p>Gedung Sakura Polinela</p>
            </div>
            <div>
              <p>Bandar Lampung, ......................</p>
              <p className="font-semibold">Peminjam</p>
              <div className="h-14" />
              <p>({defaultBorrowerName || '........................................'})</p>
              <p>NIM/NIP. {defaultBorrowerIdNumber || '............................'}</p>
            </div>
          </div>

          {/* Ketentuan */}
          <div className="mt-4 border-t border-slate-400 pt-2 text-[10px] text-slate-700">
            <p className="font-bold">Ketentuan Peminjaman:</p>
            <ol className="list-inside list-decimal space-y-0.5">
              <li>
                Formulir yang telah diisi dan ditandatangani diunggah kembali melalui portal peminjaman SILABSMI (PDF/foto jelas) dan arsip fisik diserahkan kepada Teknisi Laboratorium.
              </li>
              <li>
                Peminjam wajib menjaga keutuhan, kebersihan, dan fungsi alat serta mematuhi SOP Laboratorium Software (SW1 &amp; SW2) Gedung Sakura Polinela.
              </li>
              <li>
                Jika penggunaan melibatkan ruang laboratorium di luar jadwal reguler, wajib dikoordinasikan melalui menu Booking Ruangan dan persetujuan Kepala Laboratorium.
              </li>
              <li>
                Kerusakan atau kehilangan akibat kelalaian menjadi tanggung jawab peminjam sesuai ketentuan Program Studi D3 Manajemen Informatika Polinela.
              </li>
            </ol>
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}
