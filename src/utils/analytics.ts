import {
  CATEGORIES,
  DEPARTMENTS,
  isIssueClosedOrResolved,
  isIssueOpen,
  type CampusIssue,
  type DepartmentConfig,
} from '../types/campus';

export interface IssueSlaStatus {
  isOpen: boolean;
  ageHours: number;
  slaHours: number;
  breached: boolean;
  hoursRemaining: number;
}

export function computeIssueSlaStatus(
  issue: CampusIssue,
  slaHours: number,
  referenceNowMs = Date.now()
): IssueSlaStatus {
  const safeSla = Math.max(1, Number(slaHours) || 12);
  const createdMs = new Date(issue.createdAt).getTime();
  const open = isIssueOpen(issue.status);
  const endMs =
    !open && issue.resolvedAt
      ? new Date(issue.resolvedAt).getTime()
      : referenceNowMs;
  const ageHours = Number.isFinite(createdMs)
    ? Math.max(0, Number(((endMs - createdMs) / (1000 * 60 * 60)).toFixed(1)))
    : 0;
  const hoursRemaining = Number((safeSla - ageHours).toFixed(1));
  return {
    isOpen: open,
    ageHours,
    slaHours: safeSla,
    breached: open && ageHours > safeSla,
    hoursRemaining,
  };
}

export interface CampusMetricsSummary {
  totalReports: number;
  userReports: number;
  sampleReports: number;
  pendingIssues: number;
  inProgressIssues: number;
  resolvedIssues: number;
  criticalIssues: number;
  duplicateFlags: number;
  avgResolutionHours: number | null;
}

function computeResolvedDurationHours(issue: CampusIssue): number | null {
  if (!issue.resolvedAt) {
    return null;
  }
  const start = Date.parse(issue.createdAt);
  const end = Date.parse(issue.resolvedAt);
  if (!Number.isFinite(start) || !Number.isFinite(end)) {
    return null;
  }
  return Math.max(0.1, (end - start) / (1000 * 60 * 60));
}

export function computeCampusMetrics(issues: CampusIssue[]): CampusMetricsSummary {
  let userReports = 0;
  let sampleReports = 0;
  let pendingIssues = 0;
  let inProgressIssues = 0;
  let resolvedIssues = 0;
  let criticalIssues = 0;
  let duplicateFlags = 0;
  let resolvedDurationSum = 0;
  let resolvedDurationCount = 0;

  for (const issue of issues) {
    if (issue.dataOrigin === 'user') {
      userReports += 1;
    } else {
      sampleReports += 1;
    }

    if (isIssueClosedOrResolved(issue.status)) {
      resolvedIssues += 1;
      const hrs = computeResolvedDurationHours(issue);
      if (hrs !== null) {
        resolvedDurationSum += hrs;
        resolvedDurationCount += 1;
      }
    } else {
      if (issue.status === 'In Progress') {
        inProgressIssues += 1;
      } else {
        pendingIssues += 1;
      }
      if (issue.priority === 'Critical') {
        criticalIssues += 1;
      }
    }

    if (
      issue.duplicateReviewStatus === 'pending_review' &&
      issue.duplicateCandidates.length > 0
    ) {
      duplicateFlags += 1;
    }
  }

  const avgResolutionHours =
    resolvedDurationCount > 0
      ? Number((resolvedDurationSum / resolvedDurationCount).toFixed(1))
      : null;

  return {
    totalReports: issues.length,
    userReports,
    sampleReports,
    pendingIssues,
    inProgressIssues,
    resolvedIssues,
    criticalIssues,
    duplicateFlags,
    avgResolutionHours,
  };
}

export function computeCategoryBreakdown(issues: CampusIssue[]) {
  const map = new Map<string, { category: string; total: number; open: number; resolved: number }>();
  for (const cat of CATEGORIES) {
    map.set(cat, { category: cat, total: 0, open: 0, resolved: 0 });
  }
  for (const issue of issues) {
    const entry = map.get(issue.category) ?? {
      category: issue.category,
      total: 0,
      open: 0,
      resolved: 0,
    };
    entry.total += 1;
    if (isIssueClosedOrResolved(issue.status)) {
      entry.resolved += 1;
    } else {
      entry.open += 1;
    }
    map.set(issue.category, entry);
  }
  return [...map.values()].filter((e) => e.total > 0).sort((a, b) => b.total - a.total);
}

export function computeDepartmentStats(
  issues: CampusIssue[],
  departments: DepartmentConfig[]
) {
  const deptMap = new Map(departments.map((d) => [d.name, d]));
  const groupedIssues = new Map<string, CampusIssue[]>();

  for (const issue of issues) {
    const list = groupedIssues.get(issue.assignedDepartment);
    if (list) {
      list.push(issue);
    } else {
      groupedIssues.set(issue.assignedDepartment, [issue]);
    }
  }

  const referenceNowMs = Date.now();

  return DEPARTMENTS.map((deptName) => {
    const deptIssues = groupedIssues.get(deptName) ?? [];
    const config = deptMap.get(deptName);
    const slaHours = config?.slaHours ?? 12;

    let pending = 0;
    let inProgress = 0;
    let resolved = 0;
    let criticalOpen = 0;
    let slaBreaches = 0;

    for (const issue of deptIssues) {
      if (isIssueClosedOrResolved(issue.status)) {
        resolved += 1;
      } else {
        if (issue.status === 'In Progress') {
          inProgress += 1;
        } else {
          pending += 1;
        }
        if (issue.priority === 'Critical') {
          criticalOpen += 1;
        }
        if (computeIssueSlaStatus(issue, slaHours, referenceNowMs).breached) {
          slaBreaches += 1;
        }
      }
    }

    const total = deptIssues.length;
    const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;

    return {
      department: deptName,
      shortName: deptName
        .replace(' Maintenance', '')
        .replace(' Management', ''),
      total,
      pending,
      inProgress,
      resolved,
      openTotal: pending + inProgress,
      criticalOpen,
      slaBreaches,
      resolutionRate,
      slaHours,
      leadTitle: config?.leadTitle ?? 'Department Duty Lead',
      configId: config?.id ?? '',
    };
  });
}

export function computeLocationHotspots(issues: CampusIssue[]) {
  const map = new Map<
    string,
    { location: string; total: number; open: number; critical: number; topCategory: string; categories: Record<string, number> }
  >();

  for (const issue of issues) {
    const existing = map.get(issue.location) ?? {
      location: issue.location,
      total: 0,
      open: 0,
      critical: 0,
      topCategory: issue.category,
      categories: {},
    };
    existing.total += 1;
    if (isIssueOpen(issue.status)) {
      existing.open += 1;
    }
    if (issue.priority === 'Critical' || issue.priority === 'High') {
      existing.critical += 1;
    }
    existing.categories[issue.category] = (existing.categories[issue.category] ?? 0) + 1;
    map.set(issue.location, existing);
  }

  for (const locationEntry of map.values()) {
    let topCategory = locationEntry.topCategory;
    let maxCount = -1;
    for (const [category, count] of Object.entries(locationEntry.categories)) {
      if (count > maxCount) {
        maxCount = count;
        topCategory = category;
      }
    }
    locationEntry.topCategory = topCategory;
  }

  return [...map.values()].sort((a, b) => b.total - a.total);
}

export interface RecurringCluster {
  location: string;
  category: string;
  count: number;
  openCount: number;
  latest: CampusIssue;
}

/**
 * Identifies buildings experiencing repeated incidents (>= 2 reports) in the same infrastructure category.
 */
export function computeRecurringClusters(issues: CampusIssue[]): RecurringCluster[] {
  const clusterMap = new Map<string, RecurringCluster>();

  for (const issue of issues) {
    const normalizedLoc = issue.location.trim().toLowerCase();
    const key = `${normalizedLoc}::${issue.category}`;
    const existing = clusterMap.get(key) ?? {
      location: issue.location.trim(),
      category: issue.category,
      count: 0,
      openCount: 0,
      latest: issue,
    };
    existing.count += 1;
    if (isIssueOpen(issue.status)) {
      existing.openCount += 1;
    }
    const issueMs = Date.parse(issue.createdAt);
    const latestMs = Date.parse(existing.latest.createdAt);
    if (Number.isFinite(issueMs) && (!Number.isFinite(latestMs) || issueMs > latestMs)) {
      existing.latest = issue;
    }
    clusterMap.set(key, existing);
  }

  return [...clusterMap.values()]
    .filter((cluster) => cluster.count >= 2)
    .sort((a, b) => b.count - a.count);
}

function toLocalDayKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function computeDailyTrends(issues: CampusIssue[], referenceNowMs = Date.now()) {
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const buckets = new Map<string, { label: string; submitted: number; resolved: number; unresolved: number }>();

  const today = new Date(referenceNowMs);
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    const key = toLocalDayKey(d);
    buckets.set(key, {
      label: `${dayNames[d.getDay()]} ${d.getDate()}`,
      submitted: 0,
      resolved: 0,
      unresolved: 0,
    });
  }

  for (const issue of issues) {
    const createdDate = new Date(issue.createdAt);
    if (!Number.isFinite(createdDate.getTime())) continue;
    const createdKey = toLocalDayKey(createdDate);
    const bucket = buckets.get(createdKey);
    if (bucket) {
      bucket.submitted += 1;
      if (isIssueClosedOrResolved(issue.status)) {
        bucket.resolved += 1;
      } else {
        bucket.unresolved += 1;
      }
    }
  }

  return [...buckets.values()];
}
