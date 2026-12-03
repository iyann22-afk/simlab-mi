import { beforeEach, describe, expect, it, vi } from 'vitest';

const { supabaseMock } = vi.hoisted(() => ({
  supabaseMock: {
    rpc: vi.fn(),
    from: vi.fn(),
  },
}));

vi.mock('../../lib/supabase', () => ({ supabase: supabaseMock }));

import { fetchPublicSchedules } from '../publicData';

const scheduleRow = {
  id: 'schedule-1',
  laboratory_id: 'lab-sw1',
  activity_type: 'praktikum',
  title: 'Praktikum',
  course_name: 'Pemrograman',
  class_name: '3A',
  lecturer_name: 'Dosen',
  schedule_date: '2026-12-03',
  start_time: '08:00:00',
  end_time: '10:00:00',
  location_detail: null,
  status: 'terjadwal',
};

function configureLegacyQueries() {
  const scheduleQuery = {
    select: vi.fn(),
    neq: vi.fn(),
    eq: vi.fn(),
    gte: vi.fn(),
    order: vi.fn(),
    limit: vi.fn(),
  };
  for (const method of [
    scheduleQuery.select,
    scheduleQuery.neq,
    scheduleQuery.eq,
    scheduleQuery.gte,
    scheduleQuery.order,
  ]) {
    method.mockReturnValue(scheduleQuery);
  }
  scheduleQuery.limit.mockResolvedValue({ data: [scheduleRow], error: null });

  const laboratoriesQuery = {
    select: vi.fn(),
    eq: vi.fn(),
    order: vi.fn(),
  };
  laboratoriesQuery.select.mockReturnValue(laboratoriesQuery);
  laboratoriesQuery.eq.mockReturnValue(laboratoriesQuery);
  laboratoriesQuery.order.mockResolvedValue({
    data: [{ id: 'lab-sw1', code: 'SW1', name: 'Laboratorium Software 1', is_active: true }],
    error: null,
  });

  supabaseMock.from.mockImplementation((table: string) =>
    table === 'schedules' ? scheduleQuery : laboratoriesQuery
  );
  return { scheduleQuery };
}

describe('fetchPublicSchedules schema compatibility', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uses the curated RPC when it is available', async () => {
    supabaseMock.rpc.mockResolvedValue({ data: [scheduleRow], error: null });

    await expect(fetchPublicSchedules()).resolves.toEqual([scheduleRow]);
    expect(supabaseMock.from).not.toHaveBeenCalled();
  });

  it('falls back to legacy public columns only when the RPC is missing', async () => {
    supabaseMock.rpc.mockResolvedValue({
      data: null,
      error: { code: 'PGRST202', message: 'Function not found' },
    });
    const { scheduleQuery } = configureLegacyQueries();

    const rows = await fetchPublicSchedules(6, true, 'lab-sw1');

    expect(rows).toMatchObject([{ ...scheduleRow, laboratory: { code: 'SW1' } }]);
    expect(scheduleQuery.select).toHaveBeenCalledWith(
      'id, laboratory_id, activity_type, title, course_name, class_name, lecturer_name, schedule_date, start_time, end_time, location_detail, status'
    );
    expect(scheduleQuery.eq).toHaveBeenCalledWith('laboratory_id', 'lab-sw1');
    expect(scheduleQuery.gte).toHaveBeenCalledWith(
      'schedule_date',
      new Date().toISOString().slice(0, 10)
    );
  });

  it('does not fall back for other RPC errors', async () => {
    const error = { code: '42501', message: 'Permission denied' };
    supabaseMock.rpc.mockResolvedValue({ data: null, error });

    await expect(fetchPublicSchedules()).rejects.toBe(error);
    expect(supabaseMock.from).not.toHaveBeenCalled();
  });
});
