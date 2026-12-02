export interface TimeSlotCandidate {
  id?: string;
  laboratory_id: string;
  date: string;
  start_time: string;
  end_time: string;
  status?: string;
  title?: string;
}

function toMinutes(timeStr: string): number {
  const [hh, mm] = timeStr.slice(0, 5).split(':').map(Number);
  return hh * 60 + mm;
}

export function isValidTimeRange(start: string, end: string): boolean {
  if (!/^\d{2}:\d{2}/.test(start) || !/^\d{2}:\d{2}/.test(end)) return false;
  return toMinutes(end) > toMinutes(start);
}

/**
 * Checks whether `candidate` overlaps any active schedule/booking slot
 * in the same laboratory and date.
 */
export function findScheduleConflicts(
  candidate: TimeSlotCandidate,
  existingSlots: TimeSlotCandidate[]
): TimeSlotCandidate[] {
  if (!isValidTimeRange(candidate.start_time, candidate.end_time)) {
    return [];
  }
  const candStart = toMinutes(candidate.start_time);
  const candEnd = toMinutes(candidate.end_time);

  return existingSlots.filter((slot) => {
    if (candidate.id && slot.id === candidate.id) return false;
    if (slot.status === 'dibatalkan' || slot.status === 'ditolak') return false;
    if (slot.laboratory_id !== candidate.laboratory_id) return false;
    if (slot.date !== candidate.date) return false;

    const slotStart = toMinutes(slot.start_time);
    const slotEnd = toMinutes(slot.end_time);
    return candStart < slotEnd && candEnd > slotStart;
  });
}
