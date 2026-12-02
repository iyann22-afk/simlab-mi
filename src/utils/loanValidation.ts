export interface LoanRequestItemInput {
  inventory_item_id: string;
  nama_barang: string;
  requested_quantity: number;
  available_quantity: number;
}

export function validateLoanRequest(
  loanDate: string,
  plannedReturnDate: string,
  items: LoanRequestItemInput[]
): string[] {
  const errors: string[] = [];

  if (!loanDate) errors.push('Tanggal peminjaman wajib diisi.');
  if (!plannedReturnDate) errors.push('Tanggal rencana pengembalian wajib diisi.');
  if (loanDate && plannedReturnDate && plannedReturnDate < loanDate) {
    errors.push('Tanggal rencana pengembalian tidak boleh sebelum tanggal peminjaman.');
  }
  if (items.length === 0) {
    errors.push('Minimal pilih 1 barang untuk dipinjam.');
  }

  for (const item of items) {
    if (!Number.isInteger(item.requested_quantity) || item.requested_quantity <= 0) {
      errors.push(`Jumlah pinjam "${item.nama_barang}" harus lebih dari 0.`);
    } else if (item.requested_quantity > item.available_quantity) {
      errors.push(
        `Stok "${item.nama_barang}" tidak mencukupi (diminta ${item.requested_quantity}, tersedia ${item.available_quantity}).`
      );
    }
  }

  return errors;
}

export function isLoanOverdue(
  status: string,
  plannedReturnDate: string,
  todayIso: string = new Date().toISOString().slice(0, 10)
): boolean {
  return (status === 'dipinjam' || status === 'terlambat') && plannedReturnDate < todayIso;
}
