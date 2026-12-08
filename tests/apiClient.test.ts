import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  analyzeIssueViaApi,
  fetchApiHealth,
  validateTransitionViaApi,
} from '../src/services/apiClient.ts';

describe('apiClient timeout and payload behavior', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('aborts slow API requests via AbortController and raises a clear timeout error', async () => {
    vi.useFakeTimers();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          const signal = init?.signal;
          signal?.addEventListener('abort', () => {
            const abortErr = new Error('The operation was aborted.');
            abortErr.name = 'AbortError';
            reject(abortErr);
          });
        })
    );

    const pending = fetchApiHealth();
    const assertion = expect(pending).rejects.toThrow(
      'Request timed out while waiting for the server.'
    );
    await vi.advanceTimersByTimeAsync(10_500);
    await assertion;
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('forwards issueId and duplicate link metadata to /api/issues/validate-transition', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ valid: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const res = await validateTransitionViaApi({
      issueId: 'iss_42',
      currentStatus: 'Assigned',
      nextStatus: 'Under Review',
      assignedDepartment: 'IT Support',
      resolutionNotes: 'Confirmed duplicate report.',
      duplicateReviewStatus: 'linked_duplicate',
      linkedDuplicateId: 'iss_10',
    });

    expect(res).toEqual({ valid: true });
    const [, init] = fetchSpy.mock.calls[0];
    expect(JSON.parse(String(init?.body))).toMatchObject({
      issueId: 'iss_42',
      duplicateReviewStatus: 'linked_duplicate',
      linkedDuplicateId: 'iss_10',
    });
  });

  it('aborts stalled AI analysis requests after the AI timeout window', async () => {
    vi.useFakeTimers();
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const abortErr = new Error('Aborted');
            abortErr.name = 'AbortError';
            reject(abortErr);
          });
        })
    );

    const pending = analyzeIssueViaApi({
      title: 'Delayed lab fan',
      description: 'Exhaust fan making loud grinding noise.',
      location: 'Science & Research Lab',
      category: 'Laboratory',
      urgency: 'High',
      affectedScope: 'Classroom / Lab',
      existingIssues: [],
    });
    const assertion = expect(pending).rejects.toThrow(
      'Request timed out while waiting for the server.'
    );
    await vi.advanceTimersByTimeAsync(22_500);
    await assertion;
  });
});
