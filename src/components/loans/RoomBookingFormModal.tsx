import { Printer } from 'lucide-react';
import { ModalDialog } from '../common/ModalDialog';

export function RoomBookingFormModal({
  open,
  onClose,
  defaultLabName = 'Laboratorium Software 1 / Software 2 (Gedung Sakura)',
  defaultApplicantName = '',
  defaultIdentityNumber = '',
  defaultInstitution = '',
  defaultPhone = '',
  defaultEmail = '',
  defaultDate = '',
  defaultTimeRange = '',
  defaultPurpose = '',
}: {
  open: boolean;
  onClose: () => void;
  defaultLabName?: string;
  defaultApplicantName?: string;
  defaultIdentityNumber?: string;
  defaultInstitution?: string;
  defaultPhone?: string;
  defaultEmail?: string;
  defaultDate?: string;
  defaultTimeRange?: string;
  defaultPurpose?: string;
}) {
  const handlePrint = () => {
    window.print();
  };

  return (
    <ModalDialog
      open={open}
      title="Surat Permohonan Peminjaman Ruangan / Gedung — Polinela"
      onClose={onClose}
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] p-3 print:hidden">
          <p className="text-xs text-slate-300">
            Format khusus peminjaman ruangan/gedung (berbeda dengan formulir alat). Cetak atau simpan sebagai PDF (Print → Save as PDF), isi dan tandatangani.
          </p>
          <button
            type="button"
            onClick={handlePrint}
            className="interactive-press inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500"
          >
            <Printer className="h-3.5 w-3.5" />
            Cetak / Simpan PDF
          </button>
        </div>

        {/* Printable Official Letter Sheet (Same Polinela Kop Template, Room Letter Format) */}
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
            Surat Permohonan Peminjaman Ruangan Laboratorium Software
          </h2>

          <div className="mt-4 space-y-1">
            <p><span className="inline-block w-24 font-semibold">Nomor</span>: ……… / PL15 / JTI-MI / LAB-SW / {new Date().getFullYear()}</p>
            <p><span className="inline-block w-24 font-semibold">Lampiran</span>: 1 (satu) berkas daftar peserta / jadwal kegiatan</p>
            <p><span className="inline-block w-24 font-semibold">Perihal</span>: <strong>Permohonan Peminjaman Ruangan / Gedung Laboratorium Software</strong></p>
          </div>

          <div className="mt-4 space-y-1">
            <p>Kepada Yth.</p>
            <p className="font-bold">Kepala Laboratorium Software Program Studi D3 Manajemen Informatika</p>
            <p>Gedung Sakura, Politeknik Negeri Lampung</p>
            <p>di Bandar Lampung</p>
          </div>

          <p className="mt-3 leading-relaxed">
            Dengan hormat, bersama surat ini saya mengajukan permohonan penggunaan ruangan Laboratorium Software di Gedung Sakura Politeknik Negeri Lampung dengan rincian sebagai berikut:
          </p>

          <table className="mt-3 w-full border-collapse border border-slate-400 text-[11px]">
            <tbody>
              <tr>
                <td className="w-44 border border-slate-400 bg-slate-100 px-2.5 py-1.5 font-semibold">Nama Lengkap Pemohon</td>
                <td className="border border-slate-400 px-2.5 py-1.5">{defaultApplicantName || '................................................................'}</td>
              </tr>
              <tr>
                <td className="border border-slate-400 bg-slate-100 px-2.5 py-1.5 font-semibold">NIM / NIP / NIK</td>
                <td className="border border-slate-400 px-2.5 py-1.5">{defaultIdentityNumber || '................................................................'}</td>
              </tr>
              <tr>
                <td className="border border-slate-400 bg-slate-100 px-2.5 py-1.5 font-semibold">Prodi / Instansi / Umum</td>
                <td className="border border-slate-400 px-2.5 py-1.5">{defaultInstitution || '................................................................'}</td>
              </tr>
              <tr>
                <td className="border border-slate-400 bg-slate-100 px-2.5 py-1.5 font-semibold">Kontak (HP/WA &amp; Email)</td>
                <td className="border border-slate-400 px-2.5 py-1.5">
                  {defaultPhone || '............................'} / {defaultEmail || '............................'}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-400 bg-slate-100 px-2.5 py-1.5 font-semibold">Ruangan yang Dipinjam</td>
                <td className="border border-slate-400 px-2.5 py-1.5">{defaultLabName}</td>
              </tr>
              <tr>
                <td className="border border-slate-400 bg-slate-100 px-2.5 py-1.5 font-semibold">Tanggal &amp; Jam Penggunaan</td>
                <td className="border border-slate-400 px-2.5 py-1.5">
                  {defaultDate || '.... / .... / 20....'} · Pukul {defaultTimeRange || '.... : .... – .... : .... WIB'}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-400 bg-slate-100 px-2.5 py-1.5 font-semibold">Keperluan &amp; Jumlah Peserta</td>
                <td className="border border-slate-400 px-2.5 py-1.5">{defaultPurpose || '................................................................'}</td>
              </tr>
            </tbody>
          </table>

          <p className="mt-3 leading-relaxed">
            Saya bersedia menjaga kebersihan, ketertiban, keamanan perangkat, serta mematuhi seluruh SOP Laboratorium Software (SW1 &amp; SW2) Gedung Sakura Politeknik Negeri Lampung selama kegiatan berlangsung.
          </p>

          {/* Tanda Tangan */}
          <div className="mt-6 grid grid-cols-3 gap-4 text-center">
            <div>
              <p>Mengetahui,</p>
              <p className="font-semibold">Teknisi Laboratorium</p>
              <div className="h-14" />
              <p className="font-bold underline">Muhammad Abyan Hamid Enanie, S.T.</p>
              <p>Gedung Sakura (SW1 &amp; SW2)</p>
            </div>
            <div>
              <p>Menyetujui,</p>
              <p className="font-semibold">Kepala Laboratorium</p>
              <div className="h-14" />
              <p className="font-bold underline">Rima Maulini, S.Kom., M.Kom.</p>
              <p>NIP. 197802192005012001</p>
            </div>
            <div>
              <p>Bandar Lampung, .... / .... / {new Date().getFullYear()}</p>
              <p className="font-semibold">Pemohon,</p>
              <div className="h-14" />
              <p className="font-bold underline">{defaultApplicantName || '( .................................... )'}</p>
              <p>NIM/NIP/NIK. {defaultIdentityNumber || '............................'}</p>
            </div>
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}
