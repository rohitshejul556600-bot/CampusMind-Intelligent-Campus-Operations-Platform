import type { CampusIssue } from '../types/campus';

export type IssueSortOrder = 'newest' | 'oldest' | 'priority';

export interface IssueFilterCriteria {
  searchTerm: string;
  categoryFilter: string;
  locationFilter: string;
  priorityFilter: string;
  departmentFilter: string;
  statusFilter: string;
  originFilter: 'ALL' | 'user' | 'sample';
  sortBy: IssueSortOrder;
}

/**
 * Applies multi-facet filtering and stable sorting over campus issues without mutating the source array.
 */
export function filterAndSortIssues(
  issues: CampusIssue[],
  criteria: IssueFilterCriteria
): CampusIssue[] {
  const q = criteria.searchTerm.trim().toLowerCase();

  const filtered = issues.filter((issue) => {
    if (criteria.categoryFilter !== 'ALL' && issue.category !== criteria.categoryFilter) {
      return false;
    }
    if (criteria.locationFilter !== 'ALL' && issue.location !== criteria.locationFilter) {
      return false;
    }
    if (criteria.priorityFilter !== 'ALL' && issue.priority !== criteria.priorityFilter) {
      return false;
    }
    if (
      criteria.departmentFilter !== 'ALL' &&
      issue.assignedDepartment !== criteria.departmentFilter
    ) {
      return false;
    }
    if (criteria.statusFilter !== 'ALL' && issue.status !== criteria.statusFilter) {
      return false;
    }
    if (criteria.originFilter !== 'ALL' && issue.dataOrigin !== criteria.originFilter) {
      return false;
    }

    if (q) {
      const hay =
        `${issue.id} ${issue.title} ${issue.description} ${issue.location} ${issue.assignedDepartment}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return filtered.sort((a, b) => {
    if (criteria.sortBy === 'priority') return b.priorityScore - a.priorityScore;
    const tA = new Date(a.createdAt).getTime();
    const tB = new Date(b.createdAt).getTime();
    return criteria.sortBy === 'oldest' ? tA - tB : tB - tA;
  });
}
