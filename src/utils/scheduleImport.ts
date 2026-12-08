import * as XLSX from 'xlsx';

export interface ParsedLabScheduleRow {
  lab_code: 'SW1' | 'SW2';
  academic_year: string;
  academic_semester: string;
  semester_number: number | null;
  cohort_year: number | null;
  course_name: string;
  participant_classes: string[];
  day_of_week: number;
  day_name: string;
  start_time: string;
  end_time: string;
  session_format: 'T' | 'P' | 'T+P' | null;
  team_lecturer_codes: string[];
  assigned_lecturer_codes: string[];
  team_lecturer_names: string;
  assigned_lecturer_names: string;
  is_combined: boolean;
  is_fixed: boolean;
  needs_verification: boolean;
  verification_note: string | null;
  source_reference: string;
  source_slot_key: string;
}

export interface ExcludedExternalRow {
  source: string;
  day_name: string;
  time_range: string;
  class_name: string;
  course_name: string;
  location: string;
  reason: string;
}

export interface ScheduleImportSummary {
  accepted: ParsedLabScheduleRow[];
  excluded: ExcludedExternalRow[];
  excludedByLocation: Record<string, number>;
  deduplicatedCount: number;
  crossCheckDiffs: string[];
}

const DAY_TO_DOW: Record<string, number> = {
  senin: 1,
  selasa: 2,
  rabu: 3,
  kamis: 4,
  jumat: 5,
  sabtu: 6,
  minggu: 7,
};

const DOW_TO_DAY: Record<number, string> = {
  1: 'Senin',
  2: 'Selasa',
  3: 'Rabu',
  4: 'Kamis',
  5: 'Jumat',
  6: 'Sabtu',
  7: 'Minggu',
};

const KNOWN_LECTURER_NAMES: Record<string, string> = {
  KS: 'Kurniawan Saputra, S.Kom., M.Kom.',
  DKW: 'Dewi Kania Widyawati, S.Kom., M.Kom.',
  DS: 'Dwirgo Sahlinal, S.T., M.Eng.',
  AJ: 'Akhmad Jayadi, S.Kom., M.Cs.',
  RR: 'M. Reza Redo Islami, S.Kom., M.T.I.',
  RM: 'Rima Maulini, S.Kom., M.Kom.',
  AR: 'Ahmad Rofi’i, S.Kom., M.T.I.',
  DM: 'Dian Meilantika, S.Kom., M.T.I.',
  DH: 'Dwi Handoko, S.Kom., M.T.I.',
  GZ: 'Gilang Zulfikar, M.Pd.',
  RW: 'Reza Wahyuni, M.Pd.',
  PYP: 'Prisma Yunia Putri, S.S., M.A.',
  TNL: 'Tina Nurzachra Latifah Rizki Liana, S.Pd., M.Par.',
  ANS: 'Ani Novita Sari, M.Pd.',
  HU: 'Helidatasa Utami, S.Pd., M.Pd.',
};

const SEM_TO_COHORT: Record<number, number> = {
  1: 2026,
  3: 2025,
  5: 2024,
};

export function resolveAllowedLabCode(rawLocation: string): 'SW1' | 'SW2' | null {
  const norm = rawLocation.trim().toUpperCase().replace(/\s+/g, ' ');
  if (
    norm === 'SW1' ||
    norm === 'SW 1' ||
    norm === 'LAB SW 1' ||
    norm === 'LAB SW1' ||
    norm === 'SOFTWARE 1' ||
    norm === 'LAB SOFTWARE 1' ||
    norm === 'LABORATORIUM SOFTWARE 1'
  ) {
    return 'SW1';
  }
  if (
    norm === 'SW2' ||
    norm === 'SW 2' ||
    norm === 'LAB SW 2' ||
    norm === 'LAB SW2' ||
    norm === 'SOFTWARE 2' ||
    norm === 'LAB SOFTWARE 2' ||
    norm === 'LABORATORIUM SOFTWARE 2'
  ) {
    return 'SW2';
  }
  return null;
}

function getExcludedReason(rawLocation: string): string {
  const norm = rawLocation.trim().toLowerCase();
  if (!norm) return 'Lokasi tidak dicantumkan';
  if (norm.includes('sakura')) {
    return 'Hanya menyebut Gedung Sakura tanpa identifikasi Lab SW1 atau Lab SW2';
  }
  if (norm.includes('daring') || norm.includes('online')) {
    return 'Kegiatan Daring/Online di luar cakupan ruangan SW1/SW2';
  }
  return `Lokasi "${rawLocation}" berada di luar cakupan Laboratorium Software 1 & 2`;
}

function normalizeTimeStr(raw: string): string {
  return raw.trim().replace('.', ':').slice(0, 5);
}

function parseTimeRange(rawRange: string): { start: string; end: string } | null {
  const m = /(\d{2}[.:]\d{2})\s*[-–]\s*(\d{2}[.:]\d{2})/.exec(rawRange);
  if (!m) return null;
  return {
    start: normalizeTimeStr(m[1]),
    end: normalizeTimeStr(m[2]),
  };
}

function buildSourceSlotKey(row: ParsedLabScheduleRow): string {
  return [
    row.academic_year,
    row.academic_semester,
    row.lab_code,
    row.semester_number ?? '',
    row.day_name,
    row.start_time,
    row.end_time,
    row.course_name,
    [...row.participant_classes].sort().join('+'),
  ]
    .map((part) => encodeURIComponent(String(part).trim().toLowerCase()))
    .join('|');
}

function normalizeDay(rawDay: string): { dow: number; name: string } | null {
  const key = rawDay.trim().toLowerCase();
  const dow = DAY_TO_DOW[key];
  if (!dow) return null;
  return { dow, name: DOW_TO_DAY[dow] };
}

function resolveLecturerNames(codes: string[]): string {
  return codes.map((c) => KNOWN_LECTURER_NAMES[c] ?? c).join(' / ');
}

function deduplicateAcceptedRows(rows: ParsedLabScheduleRow[]): {
  deduped: ParsedLabScheduleRow[];
  mergedCount: number;
} {
  const map = new Map<string, ParsedLabScheduleRow>();
  let mergedCount = 0;

  for (const row of rows) {
    const key = [
      row.lab_code,
      row.day_of_week,
      row.start_time,
      row.end_time,
      row.course_name.toLowerCase(),
      row.session_format,
    ].join('|');

    const existing = map.get(key);
    if (!existing) {
      map.set(key, { ...row });
    } else {
      mergedCount += 1;
      const mergedClasses = Array.from(
        new Set([...existing.participant_classes, ...row.participant_classes])
      ).sort();
      existing.participant_classes = mergedClasses;
      existing.is_combined = existing.is_combined || row.is_combined || mergedClasses.length > 1;
      existing.is_fixed = existing.is_fixed || row.is_fixed;
      existing.source_slot_key = buildSourceSlotKey(existing);
    }
  }

  return { deduped: Array.from(map.values()), mergedCount };
}

export function parseJadwalHtml(
  htmlString: string,
  fileName = 'jadwal.html'
): ScheduleImportSummary {
  const doc = new DOMParser().parseFromString(htmlString, 'text/html');
  const panels: Array<{ id: string; sem: number }> = [
    { id: 'p1', sem: 1 },
    { id: 'p3', sem: 3 },
    { id: 'p5', sem: 5 },
  ];

  // Collect #pd cross-check table
  const pdEntries: Array<{
    code: string;
    day: string;
    jam: string;
    mk: string;
    cls: string;
    room: string;
    bertugas: string;
  }> = [];

  doc.querySelectorAll('#pd .dosen').forEach((block) => {
    const h3 = block.querySelector('h3')?.textContent ?? '';
    const codeMatch = /\(([A-Z]+)\)/.exec(h3);
    const code = codeMatch ? codeMatch[1] : '';
    block.querySelectorAll('tbody tr').forEach((tr) => {
      const tds = Array.from(tr.querySelectorAll('td')).map((td) => td.textContent?.trim() ?? '');
      if (tds.length >= 6) {
        pdEntries.push({
          code,
          day: tds[0],
          jam: tds[1].replace(/\./g, ':'),
          mk: tds[2],
          cls: tds[3],
          room: tds[4],
          bertugas: tds[5],
        });
      }
    });
  });

  const acceptedRaw: ParsedLabScheduleRow[] = [];
  const excluded: ExcludedExternalRow[] = [];
  const excludedByLocation: Record<string, number> = {};
  const crossCheckDiffs: string[] = [];

  for (const panelCfg of panels) {
    const panel = doc.getElementById(panelCfg.id);
    if (!panel) continue;

    panel.querySelectorAll('table').forEach((table) => {
      const headRows = table.querySelectorAll('thead tr');
      if (headRows.length < 2) return;
      const dayRaw = headRows[0].querySelector('th')?.textContent?.trim() ?? '';
      const dayInfo = normalizeDay(dayRaw);
      if (!dayInfo) return;

      const classHeaders = Array.from(headRows[1].querySelectorAll('th'))
        .slice(1)
        .map((th) => `${panelCfg.sem}${th.textContent?.replace('Kelas', '').trim() ?? ''}`);

      const activeSpans = new Array<number>(classHeaders.length).fill(0);

      table.querySelectorAll('tbody tr').forEach((tr) => {
        if (tr.classList.contains('break')) return;
        const cells = Array.from(tr.querySelectorAll('td'));
        if (cells.length === 0) return;

        const rowJam = cells[0].textContent?.trim() ?? '';
        let cellIdx = 1;

        for (let colIdx = 0; colIdx < classHeaders.length; colIdx++) {
          if (activeSpans[colIdx] > 0) {
            activeSpans[colIdx] -= 1;
            continue;
          }
          if (cellIdx >= cells.length) continue;
          const td = cells[cellIdx];
          cellIdx += 1;

          const rowspan = Number(td.getAttribute('rowspan') ?? '1');
          if (rowspan > 1) activeSpans[colIdx] = rowspan - 1;

          if (td.classList.contains('empty')) continue;
          const htmlLines = td.innerHTML
            .split(/<br\s*\/?>/i)
            .map((part) => {
              const tmp = doc.createElement('div');
              tmp.innerHTML = part;
              return (tmp.textContent ?? '').trim();
            })
            .filter(Boolean);

          if (htmlLines.length === 0) continue;

          const titleLine = htmlLines[0];
          const typeMatch = /\((T\+P|T|P)\)\s*$/.exec(titleLine);
          const sessionFormat = (typeMatch ? typeMatch[1] : 'P') as 'T' | 'P' | 'T+P';
          const courseName = titleLine.replace(/\s*\((T\+P|T|P)\)\s*$/, '').trim();
          const className = classHeaders[colIdx];

          let teamCodes: string[] = [];
          let explicitHadir: string[] = [];
          let locationRaw = '';
          let actualTimeRaw = '';
          let isCombined = false;
          let isFixed = false;

          for (const ln of htmlLines.slice(1)) {
            if (ln.startsWith('Tim:')) {
              teamCodes = ln
                .slice(4)
                .split('/')
                .map((x) => x.trim().toUpperCase())
                .filter(Boolean);
            } else if (ln.startsWith('Hadir:')) {
              explicitHadir = ln
                .slice(6)
                .split('/')
                .map((x) => x.trim().toUpperCase())
                .filter(Boolean);
            } else if (/\d{2}\.\d{2}-\d{2}\.\d{2}/.test(ln)) {
              const m = /^(\d{2}\.\d{2}-\d{2}\.\d{2})(.*)$/.exec(ln);
              if (m) {
                actualTimeRaw = m[1];
                if (m[2].includes('GABUNGAN')) isCombined = true;
                if (m[2].includes('TETAP')) isFixed = true;
              }
            } else if (ln === 'GABUNGAN') {
              isCombined = true;
            } else if (ln === 'TETAP') {
              isFixed = true;
            } else if (!locationRaw) {
              locationRaw = ln;
            }
          }

          const parsedRange = parseTimeRange(actualTimeRaw || rowJam);
          const timeRangeLabel = parsedRange ? `${parsedRange.start}-${parsedRange.end}` : rowJam;

          const allowedLab = resolveAllowedLabCode(locationRaw);
          if (!allowedLab) {
            const locKey = locationRaw || 'Tidak diketahui';
            excludedByLocation[locKey] = (excludedByLocation[locKey] ?? 0) + 1;
            excluded.push({
              source: `Semester ${panelCfg.sem}`,
              day_name: dayInfo.name,
              time_range: timeRangeLabel,
              class_name: className,
              course_name: courseName,
              location: locKey,
              reason: getExcludedReason(locationRaw),
            });
            continue;
          }

          if (!parsedRange) continue;

          // Cross-check with #pd (Per Dosen)
          const pdMatches = pdEntries.filter(
            (d) =>
              d.day.toLowerCase() === dayInfo.name.toLowerCase() &&
              resolveAllowedLabCode(d.room) === allowedLab &&
              d.cls.includes(className) &&
              d.mk.includes(courseName)
          );
          const pdYaCodes = pdMatches.filter((d) => d.bertugas === 'Ya').map((d) => d.code);
          const pdTimes = Array.from(new Set(pdMatches.map((d) => d.jam)));
          if (pdTimes.length > 0 && !pdTimes.includes(`${parsedRange.start}-${parsedRange.end}`)) {
            crossCheckDiffs.push(
              `Perbedaan jam ${dayInfo.name} ${className} (${courseName}): Semester=${parsedRange.start}-${parsedRange.end}, Per Dosen=${pdTimes.join(', ')}`
            );
          }

          let assignedCodes = explicitHadir;
          let needsVerification = false;
          let verificationNote: string | null = null;

          if (assignedCodes.length === 0) {
            assignedCodes =
              pdYaCodes.length > 0
                ? teamCodes.filter((c) => pdYaCodes.includes(c))
                : [...teamCodes];
            needsVerification = true;
            verificationNote =
              'Kolom Hadir tidak tertulis eksplisit pada sel semester; mengacu daftar Per Dosen.';
          }

          acceptedRaw.push({
            lab_code: allowedLab,
            academic_year: '2026/2027',
            academic_semester: 'Ganjil',
            semester_number: panelCfg.sem,
            cohort_year: SEM_TO_COHORT[panelCfg.sem] ?? null,
            course_name: courseName,
            participant_classes: [className],
            day_of_week: dayInfo.dow,
            day_name: dayInfo.name,
            start_time: parsedRange.start,
            end_time: parsedRange.end,
            session_format: sessionFormat,
            team_lecturer_codes: teamCodes,
            assigned_lecturer_codes: assignedCodes,
            team_lecturer_names: resolveLecturerNames(teamCodes),
            assigned_lecturer_names: resolveLecturerNames(assignedCodes),
            is_combined: isCombined,
            is_fixed: isFixed,
            needs_verification: needsVerification,
            verification_note: verificationNote,
            source_reference: fileName,
            source_slot_key: `2026-2027-GANJIL-${allowedLab}-S${panelCfg.sem}-${dayInfo.name.toUpperCase()}-${parsedRange.start}-${parsedRange.end}-${className}`,
          });
        }
      });
    });
  }

  const { deduped, mergedCount } = deduplicateAcceptedRows(acceptedRaw);

  return {
    accepted: deduped,
    excluded,
    excludedByLocation,
    deduplicatedCount: mergedCount,
    crossCheckDiffs,
  };
}

export function parseScheduleSpreadsheet(
  buffer: ArrayBuffer,
  fileName = 'jadwal.xlsx'
): ScheduleImportSummary {
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) {
    return {
      accepted: [],
      excluded: [],
      excludedByLocation: {},
      deduplicatedCount: 0,
      crossCheckDiffs: ['Sheet pertama tidak ditemukan pada file.'],
    };
  }

  const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[firstSheet], {
    header: 1,
    defval: '',
    raw: false,
  });
  const normalizeHeader = (value: unknown) =>
    String(value ?? '')
      .trim()
      .toLowerCase()
      .replace(/[\s.-]+/g, '_')
      .replace(/[^a-z0-9_]/g, '')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '');
  const headerIndex = rows.findIndex((row) => {
    const headers = row.map(normalizeHeader);
    return (
      headers.includes('hari') &&
      headers.some((header) => ['ruangan', 'lokasi', 'lab'].includes(header)) &&
      headers.some((header) => ['mata_kuliah', 'matakuliah', 'course_name', 'judul'].includes(header)) &&
      headers.some((header) => ['jam', 'waktu', 'jam_mulai', 'start_time'].includes(header))
    );
  });
  if (headerIndex < 0) {
    return {
      accepted: [],
      excluded: [],
      excludedByLocation: {},
      deduplicatedCount: 0,
      crossCheckDiffs: ['Header jadwal tidak dikenali. Pastikan ada kolom Hari, Lab, Jam, dan Matakuliah.'],
    };
  }

  const headers = rows[headerIndex].map(normalizeHeader);
  const title = rows
    .slice(0, headerIndex)
    .flat()
    .map((value) => String(value ?? '').trim())
    .filter(Boolean)
    .join(' ');
  const yearMatch = /(?:\bTA\b|\btahun\s+akademik\b)\s*(\d{4})\s*[\/–-]\s*(\d{4})/i.exec(title);
  const semesterMatch = /\b(ganjil|genap)\b/i.exec(title);
  const titleAcademicYear = yearMatch ? `${yearMatch[1]}/${yearMatch[2]}` : '';
  const titleAcademicSemester = semesterMatch
    ? `${semesterMatch[1][0].toUpperCase()}${semesterMatch[1].slice(1).toLowerCase()}`
    : '';
  const acceptedRaw: ParsedLabScheduleRow[] = [];
  const excluded: ExcludedExternalRow[] = [];
  const excludedByLocation: Record<string, number> = {};

  for (const row of rows.slice(headerIndex + 1)) {
    const norm: Record<string, string> = {};
    for (const [index, header] of headers.entries()) {
      if (header) norm[header] = String(row[index] ?? '').trim();
    }
    if (Object.values(norm).every((value) => !value)) continue;

    const get = (...keys: string[]) => keys.map((key) => norm[key] ?? '').find(Boolean) ?? '';
    const locationRaw = get('ruangan', 'lokasi', 'lab');
    const dayRaw = get('hari', 'day_name');
    const dayInfo = normalizeDay(dayRaw);
    const courseName = get('mata_kuliah', 'matakuliah', 'course_name', 'judul');
    const parsedRange = parseTimeRange(get('jam', 'waktu', 'time'));
    const startRaw = parsedRange?.start ?? normalizeTimeStr(get('jam_mulai', 'start_time'));
    const endRaw = parsedRange?.end ?? normalizeTimeStr(get('jam_selesai', 'end_time'));
    const classesRaw = get('kelas', 'participant_classes', 'class_name');
    const participantClasses = classesRaw
      .split(/[,/]/)
      .map((c) => c.trim())
      .filter(Boolean);

    const allowedLab = resolveAllowedLabCode(locationRaw);
    if (!allowedLab) {
      const locKey = locationRaw || 'Tidak diketahui';
      excludedByLocation[locKey] = (excludedByLocation[locKey] ?? 0) + 1;
      excluded.push({
        source: fileName,
        day_name: dayInfo?.name ?? (dayRaw || '—'),
        time_range: startRaw && endRaw ? `${startRaw}-${endRaw}` : '—',
        class_name: participantClasses.join('/') || '—',
        course_name: courseName || '—',
        location: locKey,
        reason: getExcludedReason(locationRaw),
      });
      continue;
    }

    if (!dayInfo || !courseName || !/^\d{2}:\d{2}$/.test(startRaw) || !/^\d{2}:\d{2}$/.test(endRaw)) {
      continue;
    }

    const rawSemester = get('semester', 'semester_number');
    const parsedSemester = Number(rawSemester);
    const semNum = rawSemester && Number.isInteger(parsedSemester) && parsedSemester > 0
      ? parsedSemester
      : null;
    const rawCohort = get('angkatan', 'cohort_year');
    const parsedCohort = Number(rawCohort);
    const cohortNum = rawCohort && Number.isInteger(parsedCohort) ? parsedCohort : semNum
      ? SEM_TO_COHORT[semNum] ?? null
      : null;
    const rawFormat = get('jenis', 'session_format').toUpperCase();
    const sessionFormat =
      rawFormat === 'T' || rawFormat === 'P' || rawFormat === 'T+P' ? rawFormat : null;

    const teamCodes = get('tim_dosen', 'team_lecturer_codes')
      .split(/[,/]/)
      .map((x) => x.trim().toUpperCase())
      .filter(Boolean);
    const assignedCodes = get('dosen_hadir', 'assigned_lecturer_codes')
      .split(/[,/]/)
      .map((x) => x.trim().toUpperCase())
      .filter(Boolean);
    const effectiveAssigned = assignedCodes.length > 0 ? assignedCodes : teamCodes;
    const acYear = get('tahun_akademik', 'academic_year') || titleAcademicYear || '2026/2027';
    const acSem = get('semester_akademik', 'academic_semester') || titleAcademicSemester || 'Ganjil';
    const assignedNames = resolveLecturerNames(effectiveAssigned);
    const parsedRow: ParsedLabScheduleRow = {
      lab_code: allowedLab,
      academic_year: acYear,
      academic_semester: acSem,
      semester_number: semNum,
      cohort_year: cohortNum,
      course_name: courseName,
      participant_classes: participantClasses,
      day_of_week: dayInfo.dow,
      day_name: dayInfo.name,
      start_time: startRaw,
      end_time: endRaw,
      session_format: sessionFormat,
      team_lecturer_codes: teamCodes,
      assigned_lecturer_codes: effectiveAssigned,
      team_lecturer_names: resolveLecturerNames(teamCodes),
      assigned_lecturer_names: assignedNames,
      is_combined:
        get('gabungan', 'is_combined').toLowerCase() === 'ya' ||
        get('gabungan', 'is_combined').toLowerCase() === 'true' ||
        participantClasses.length > 1,
      is_fixed:
        get('tetap', 'is_fixed').toLowerCase() === 'ya' ||
        get('tetap', 'is_fixed').toLowerCase() === 'true',
      needs_verification: assignedCodes.length === 0,
      verification_note: assignedCodes.length === 0
        ? teamCodes.length > 0
          ? 'Dosen hadir mengikuti tim dosen karena kolom dosen_hadir kosong.'
          : 'Sumber jadwal tidak mencantumkan dosen; verifikasi penugasan sebelum publikasi.'
        : null,
      source_reference: fileName,
      source_slot_key: '',
    };
    parsedRow.source_slot_key = buildSourceSlotKey(parsedRow);
    acceptedRaw.push(parsedRow);
  }

  const { deduped, mergedCount } = deduplicateAcceptedRows(acceptedRaw);

  return {
    accepted: deduped,
    excluded,
    excludedByLocation,
    deduplicatedCount: mergedCount,
    crossCheckDiffs: [],
  };
}

export function downloadScheduleTemplate(format: 'xlsx' | 'csv' = 'xlsx'): void {
  const sampleRow = {
    ruangan: 'SW1',
    hari: 'Senin',
    jam_mulai: '07:30',
    jam_selesai: '11:30',
    mata_kuliah: 'Contoh Praktikum Pemrograman',
    kelas: '3A, 3B',
    semester: 3,
    angkatan: 2025,
    tahun_akademik: '2026/2027',
    semester_akademik: 'Ganjil',
    jenis: 'P',
    tim_dosen: 'DKW/RR',
    dosen_hadir: 'RR',
    gabungan: 'Ya',
    tetap: 'Tidak',
  };
  const ws = XLSX.utils.json_to_sheet([sampleRow]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template_Jadwal_SW');
  if (format === 'csv') {
    XLSX.writeFile(wb, 'template-jadwal-sw-silabsmi.csv', { bookType: 'csv' });
  } else {
    XLSX.writeFile(wb, 'template-jadwal-sw-silabsmi.xlsx');
  }
}
