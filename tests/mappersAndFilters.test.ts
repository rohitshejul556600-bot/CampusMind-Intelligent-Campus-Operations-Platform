import { describe, expect, it } from 'vitest';
import {
  mapDepartmentDoc,
  mapHistoryDoc,
  mapIssueDoc,
  mapNotificationDoc,
  timestampToIso,
} from '../src/services/firestoreMappers.ts';
import { computeDailyTrends, computeRecurringClusters } from '../src/utils/analytics.ts';
import { filterAndSortIssues } from '../src/utils/issueFilters.ts';
import type { CampusIssue } from '../src/types/campus.ts';

function makeIssue(overrides: Partial<CampusIssue> = {}): CampusIssue {
  return {
    id: 'iss_1',
    title: 'Library Wi-Fi outage',
    description: 'Eduroam disconnects on 3rd floor.',
    location: 'Central Library',
    category: 'Internet and Wi-Fi',
    reportedCategory: 'Internet and Wi-Fi',
    urgency: 'High',
    affectedScope: 'Entire Floor',
    priority: 'High',
    priorityScore: 68,
    priorityRationale: 'Score 68/100',
    status: 'Assigned',
    assignedDepartment: 'IT Support',
    recommendedDepartment: 'IT Support',
    aiSummary: 'Wi-Fi outage in library.',
    aiRecommendation: 'Check uplink.',
    analysisSource: 'fallback',
    duplicateCandidates: [],
    duplicateReviewStatus: 'none',
    resolutionNotes: '',
    dataOrigin: 'user',
    createdAt: '2026-12-07T10:00:00Z',
    updatedAt: '2026-12-07T10:00:00Z',
    ...overrides,
  };
}

describe('Firestore Mappers, Filter Engine & Analytics Clustering', () => {
  it('converts Firestore Timestamp-like objects, Dates, strings, and invalid values safely', () => {
    const duckTimestamp = { toDate: () => new Date('2026-12-07T08:30:00.000Z') };
    expect(timestampToIso(duckTimestamp)).toBe('2026-12-07T08:30:00.000Z');
    expect(timestampToIso(new Date('2026-12-06T12:00:00.000Z'))).toBe('2026-12-06T12:00:00.000Z');
    expect(timestampToIso('2026-12-05T09:00:00Z')).toBe('2026-12-05T09:00:00Z');

    const fallbackIso = timestampToIso({ invalid: true });
    expect(Number.isFinite(Date.parse(fallbackIso))).toBe(true);
  });

  it('maps raw Firestore issue, department, history, and notification documents with safe defaults', () => {
    const issue = mapIssueDoc({
      id: 'doc_99',
      title: 'Corridor power fault',
      description: 'Circuit tripped.',
      location: 'Engineering Block A',
      category: 'UnknownCat',
      reportedCategory: 'Electricity',
      urgency: 'Critical',
      affectedScope: 'Classroom / Lab',
      priority: 'Critical',
      priorityScore: 88,
      status: 'In Progress',
      assignedDepartment: 'Electrical Maintenance',
      recommendedDepartment: 'InvalidDept',
      duplicateCandidates: [
        {
          issueId: 'iss_prev',
          title: 'Prior outage',
          location: 'Engineering Block A',
          status: 'Assigned',
          similarity: 0.72,
        },
      ],
      dataOrigin: 'user',
      createdAt: '2026-12-07T10:00:00Z',
      updatedAt: '2026-12-07T11:00:00Z',
    });

    expect(issue.id).toBe('doc_99');
    expect(issue.category).toBe('Other');
    expect(issue.reportedCategory).toBe('Electricity');
    expect(issue.assignedDepartment).toBe('Electrical Maintenance');
    expect(issue.recommendedDepartment).toBe('Electrical Maintenance');
    expect(issue.duplicateCandidates).toHaveLength(1);
    expect(issue.dataOrigin).toBe('user');

    const dept = mapDepartmentDoc({
      id: 'dept_it',
      name: 'IT Support',
      leadTitle: 'Network Lead',
      slaHours: 6,
      coverageAreas: ['Wi-Fi', 123],
      updatedAt: '2026-12-07T00:00:00Z',
    });
    expect(dept.coverageAreas).toEqual(['Wi-Fi']);
    expect(dept.slaHours).toBe(6);

    const history = mapHistoryDoc({
      id: 'h_1',
      issueId: 'doc_99',
      action: 'Status Changed',
      toStatus: 'In Progress',
      department: 'Electrical Maintenance',
      note: 'Crew dispatched.',
      createdAt: '2026-12-07T11:05:00Z',
    });
    expect(history.actorLabel).toBe('Campus Operations Admin');

    const notif = mapNotificationDoc({
      id: 'n_1',
      issueId: 'doc_99',
      title: 'Critical Alert',
      message: 'Power fault detected.',
      severity: 'unknown',
      department: 'Electrical Maintenance',
      read: true,
    });
    expect(notif.severity).toBe('info');
    expect(notif.read).toBe(true);
  });

  it('filters across all facets and sorts without mutating the original issue array', () => {
    const source: CampusIssue[] = [
      makeIssue({
        id: 'iss_old_low',
        title: 'Lobby bulb out',
        location: 'North Residence Hall',
        category: 'Electricity',
        priority: 'Low',
        priorityScore: 22,
        status: 'Submitted',
        assignedDepartment: 'Electrical Maintenance',
        dataOrigin: 'sample',
        createdAt: '2026-12-01T10:00:00Z',
      }),
      makeIssue({
        id: 'iss_mid_crit',
        title: 'Lab fume hood alarm',
        location: 'Science & Research Lab',
        category: 'Laboratory',
        priority: 'Critical',
        priorityScore: 92,
        status: 'Assigned',
        assignedDepartment: 'Laboratory Management',
        dataOrigin: 'user',
        createdAt: '2026-12-04T10:00:00Z',
      }),
      makeIssue({
        id: 'iss_new_med',
        title: 'Projector cable frayed',
        location: 'Main Lecture Complex',
        category: 'Classroom equipment',
        priority: 'Medium',
        priorityScore: 48,
        status: 'Resolved',
        assignedDepartment: 'IT Support',
        dataOrigin: 'user',
        createdAt: '2026-12-07T10:00:00Z',
      }),
    ];

    const originalOrder = source.map((i) => i.id);

    const byPriority = filterAndSortIssues(source, {
      searchTerm: '',
      categoryFilter: 'ALL',
      locationFilter: 'ALL',
      priorityFilter: 'ALL',
      departmentFilter: 'ALL',
      statusFilter: 'ALL',
      originFilter: 'ALL',
      sortBy: 'priority',
    });
    expect(byPriority.map((i) => i.id)).toEqual(['iss_mid_crit', 'iss_new_med', 'iss_old_low']);
    expect(source.map((i) => i.id)).toEqual(originalOrder);

    const byOldest = filterAndSortIssues(source, {
      searchTerm: '',
      categoryFilter: 'ALL',
      locationFilter: 'ALL',
      priorityFilter: 'ALL',
      departmentFilter: 'ALL',
      statusFilter: 'ALL',
      originFilter: 'ALL',
      sortBy: 'oldest',
    });
    expect(byOldest.map((i) => i.id)).toEqual(['iss_old_low', 'iss_mid_crit', 'iss_new_med']);

    const narrowed = filterAndSortIssues(source, {
      searchTerm: 'fume',
      categoryFilter: 'Laboratory',
      locationFilter: 'Science & Research Lab',
      priorityFilter: 'Critical',
      departmentFilter: 'Laboratory Management',
      statusFilter: 'Assigned',
      originFilter: 'user',
      sortBy: 'newest',
    });
    expect(narrowed.map((i) => i.id)).toEqual(['iss_mid_crit']);
  });

  it('computes recurring problem clusters case-insensitively and tracks deterministic daily trends', () => {
    const clustered = [
      makeIssue({
        id: 'c1',
        location: ' Central Library ',
        category: 'Internet and Wi-Fi',
        status: 'Assigned',
        createdAt: '2026-12-06T09:00:00Z',
      }),
      makeIssue({
        id: 'c2',
        location: 'central library',
        category: 'Internet and Wi-Fi',
        status: 'Resolved',
        createdAt: '2026-12-07T15:00:00Z',
      }),
      makeIssue({
        id: 'c3',
        location: 'North Residence Hall',
        category: 'Safety',
        status: 'Submitted',
        createdAt: '2026-12-07T11:00:00Z',
      }),
    ];

    const clusters = computeRecurringClusters(clustered);
    expect(clusters).toHaveLength(1);
    expect(clusters[0].count).toBe(2);
    expect(clusters[0].openCount).toBe(1);
    expect(clusters[0].latest.id).toBe('c2');

    const refNowMs = new Date('2026-12-07T20:00:00Z').getTime();
    const trends = computeDailyTrends(
      [
        ...clustered,
        makeIssue({ id: 'bad_date', createdAt: 'not-a-valid-date' }),
      ],
      refNowMs
    );
    expect(trends).toHaveLength(7);
    const totalSubmitted = trends.reduce((sum, day) => sum + day.submitted, 0);
    const totalResolved = trends.reduce((sum, day) => sum + day.resolved, 0);
    const totalUnresolved = trends.reduce((sum, day) => sum + day.unresolved, 0);
    expect(totalSubmitted).toBe(3);
    expect(totalResolved).toBe(1);
    expect(totalUnresolved).toBe(2);
  });

  it('clamps out-of-range or NaN numbers and coerces malformed enums and duplicate candidates', () => {
    const sanitizedIssue = mapIssueDoc({
      id: 'iss_corrupt',
      title: 'Corrupted payload',
      description: 'Testing bounds',
      location: 'Central Library',
      affectedScope: 'Entire Campus Wing (Invalid)',
      priorityScore: 'not-a-number',
      duplicateReviewStatus: 'invalid_flag',
      duplicateCandidates: [
        null,
        { issueId: '', title: 'Missing ID', similarity: 0.9 },
        {
          issueId: 'iss_dup_ok',
          title: 'Valid Candidate',
          similarity: 1.8,
          status: 'NotARealStatus',
          location: '  Central Library  ',
        },
      ],
    });

    expect(sanitizedIssue.affectedScope).toBe('Classroom / Lab');
    expect(sanitizedIssue.priorityScore).toBe(0);
    expect(sanitizedIssue.duplicateReviewStatus).toBe('none');
    expect(sanitizedIssue.duplicateCandidates).toEqual([
      {
        issueId: 'iss_dup_ok',
        title: 'Valid Candidate',
        similarity: 1,
        location: 'Central Library',
      },
    ]);

    const highClamped = mapIssueDoc({ priorityScore: 240 });
    expect(highClamped.priorityScore).toBe(100);

    const sanitizedDept = mapDepartmentDoc({
      id: 'dept_x',
      name: 'Unknown',
      slaHours: 9999,
    });
    expect(sanitizedDept.name).toBe('Administration');
    expect(sanitizedDept.slaHours).toBe(720);

    const nanDept = mapDepartmentDoc({
      id: 'dept_y',
      slaHours: 'invalid',
    });
    expect(nanDept.slaHours).toBe(12);
  });
});
