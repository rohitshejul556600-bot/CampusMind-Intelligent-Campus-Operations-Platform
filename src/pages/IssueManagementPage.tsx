import { useDeferredValue, useMemo, useState } from 'react';
import { ArrowUpDown, Download, GitMerge, Search } from 'lucide-react';
import {
  CATEGORIES,
  DEPARTMENTS,
  ISSUE_STATUSES,
  URGENCY_LEVELS,
  type CampusIssue,
} from '../types/campus';
import { serializeIssuesToCsv } from '../utils/issueFormatting';
import { filterAndSortIssues, type IssueSortOrder } from '../utils/issueFilters';
import { DataOriginLabel, PriorityLabel, StatusLabel } from '../components/StatusIndicator';

interface IssueManagementPageProps {
  issues: CampusIssue[];
  onSelectIssue: (issue: CampusIssue) => void;
}

export function IssueManagementPage({ issues, onSelectIssue }: IssueManagementPageProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [locationFilter, setLocationFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [departmentFilter, setDepartmentFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [originFilter, setOriginFilter] = useState<'ALL' | 'user' | 'sample'>('ALL');
  const [sortBy, setSortBy] = useState<IssueSortOrder>('newest');

  const deferredSearch = useDeferredValue(searchTerm);

  const locations = useMemo(() => {
    return [...new Set(issues.map((i) => i.location))].sort();
  }, [issues]);

  const filteredIssues = useMemo(
    () =>
      filterAndSortIssues(issues, {
        searchTerm: deferredSearch,
        categoryFilter,
        locationFilter,
        priorityFilter,
        departmentFilter,
        statusFilter,
        originFilter,
        sortBy,
      }),
    [
      issues,
      deferredSearch,
      categoryFilter,
      locationFilter,
      priorityFilter,
      departmentFilter,
      statusFilter,
      originFilter,
      sortBy,
    ]
  );

  function resetFilters() {
    setSearchTerm('');
    setCategoryFilter('ALL');
    setLocationFilter('ALL');
    setPriorityFilter('ALL');
    setDepartmentFilter('ALL');
    setStatusFilter('ALL');
    setOriginFilter('ALL');
    setSortBy('newest');
  }

  function handleExportCsv() {
    const csv = serializeIssuesToCsv(filteredIssues);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `campusmind-issues-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      {/* Filter Controls */}
      <section className="blueprint-panel p-5 space-y-4 bg-[#F7F7F5]" aria-label="Search and filter issues">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#4A4A46] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search campus issues"
              aria-controls="issues-directory-table"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by title, ID, building, or description..."
              className="w-full bg-[#FFFFFF] border border-[#3A3A38]/25 rounded-[2px] pl-10 pr-4 py-2 text-sm text-[#161816]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="sort-issues" className="sr-only">
              Sort issues
            </label>
            <div className="inline-flex items-center gap-2 bg-[#FFFFFF] border border-[#3A3A38]/25 rounded-[2px] px-3 py-2">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#4A4A46]" aria-hidden="true" />
              <select
                id="sort-issues"
                aria-controls="issues-directory-table"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as IssueSortOrder)}
                className="bg-transparent font-mono-data text-[10px] uppercase tracking-[0.06em] font-semibold text-[#161816] focus:outline-none"
              >
                <option value="newest">Sort: Newest First</option>
                <option value="oldest">Sort: Oldest First</option>
                <option value="priority">Sort: Highest Priority Score</option>
              </select>
            </div>

            <button
              type="button"
              onClick={resetFilters}
              className="blueprint-btn px-3.5 py-2 font-mono-data text-[10px] uppercase tracking-[0.08em] font-semibold cursor-pointer whitespace-nowrap"
            >
              Reset Filters
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredIssues.length === 0}
              className="blueprint-btn inline-flex items-center gap-1.5 px-3.5 py-2 font-mono-data text-[10px] uppercase tracking-[0.08em] font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="bg-[#FFFFFF] border border-[#3A3A38]/25 rounded-[2px] px-3 py-2 text-xs text-[#161816]"
          >
            <option value="ALL">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by location"
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="bg-[#FFFFFF] border border-[#3A3A38]/25 rounded-[2px] px-3 py-2 text-xs text-[#161816]"
          >
            <option value="ALL">All Locations</option>
            {locations.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="bg-[#FFFFFF] border border-[#3A3A38]/25 rounded-[2px] px-3 py-2 text-xs text-[#161816]"
          >
            <option value="ALL">All Priorities</option>
            {URGENCY_LEVELS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by department"
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="bg-[#FFFFFF] border border-[#3A3A38]/25 rounded-[2px] px-3 py-2 text-xs text-[#161816]"
          >
            <option value="ALL">All Departments</option>
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-[#FFFFFF] border border-[#3A3A38]/25 rounded-[2px] px-3 py-2 text-xs text-[#161816]"
          >
            <option value="ALL">All Statuses</option>
            {ISSUE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by data origin"
            value={originFilter}
            onChange={(e) => setOriginFilter(e.target.value as 'ALL' | 'user' | 'sample')}
            className="bg-[#FFFFFF] border border-[#3A3A38]/25 rounded-[2px] px-3 py-2 text-xs text-[#161816]"
          >
            <option value="ALL">All Origins</option>
            <option value="user">User Submitted</option>
            <option value="sample">Sample Data</option>
          </select>
        </div>
      </section>

      {/* Issues Table */}
      <section className="blueprint-panel overflow-hidden bg-[#F7F7F5]" aria-label="Campus issues directory">
        <div className="px-5 py-3 border-b border-[#3A3A38]/20 flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A4A46]">
          <span
            aria-live="polite"
            className="font-mono-data text-[11px] font-semibold text-[#1A3C2B]"
          >
            Showing {filteredIssues.length} of {issues.length} total records
          </span>
          <span className="font-mono-data text-[10px] uppercase tracking-[0.06em]">
            Select an issue title or Inspect action to update status, department, notes, or duplicates
          </span>
        </div>

        {filteredIssues.length === 0 ? (
          <div className="p-10 text-center font-mono-data text-xs text-[#4A4A46] bg-[#FFFFFF]">
            No campus issues match your current search or filter criteria.
          </div>
        ) : (
          <div className="overflow-x-auto bg-[#FFFFFF]">
            <table
              id="issues-directory-table"
              aria-label="Campus issues directory"
              className="w-full text-left border-collapse text-xs"
            >
              <thead>
                <tr className="border-b border-[#3A3A38]/20 bg-[#F7F7F5] text-[#4A4A46]">
                  <th scope="col" className="py-3 px-4 font-mono-data text-[10px] uppercase tracking-[0.08em]">
                    Issue
                  </th>
                  <th scope="col" className="py-3 px-3 font-mono-data text-[10px] uppercase tracking-[0.08em]">
                    Location &amp; Category
                  </th>
                  <th scope="col" className="py-3 px-3 font-mono-data text-[10px] uppercase tracking-[0.08em]">
                    Department
                  </th>
                  <th scope="col" className="py-3 px-3 font-mono-data text-[10px] uppercase tracking-[0.08em]">
                    Priority
                  </th>
                  <th scope="col" className="py-3 px-3 font-mono-data text-[10px] uppercase tracking-[0.08em]">
                    Status
                  </th>
                  <th scope="col" className="py-3 px-4 font-mono-data text-[10px] uppercase tracking-[0.08em] text-right">
                    Created
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#3A3A38]/15">
                {filteredIssues.map((issue) => (
                  <tr
                    key={issue.id}
                    className="hover:bg-[#F7F7F5] focus-within:bg-[#F7F7F5] transition-colors"
                  >
                    <td className="py-3 px-4 max-w-sm">
                      <div className="flex flex-wrap items-center gap-2 text-[10px] text-[#4A4A46] mb-0.5">
                        <span className="font-mono-data font-semibold text-[#1A3C2B]">{issue.id}</span>
                        <span aria-hidden="true">/</span>
                        <DataOriginLabel origin={issue.dataOrigin} />
                        {issue.duplicateReviewStatus === 'pending_review' && (
                          <>
                            <span aria-hidden="true">/</span>
                            <span className="font-mono-data text-[#7C4A03] font-semibold inline-flex items-center gap-1">
                              <GitMerge className="w-3 h-3" aria-hidden="true" />
                              Duplicate Flag
                            </span>
                          </>
                        )}
                      </div>
                      <button
                        type="button"
                        aria-label={`Inspect issue ${issue.id}: ${issue.title}`}
                        onClick={() => onSelectIssue(issue)}
                        className="font-semibold text-[#161816] hover:text-[#1A3C2B] hover:underline truncate block max-w-full text-left cursor-pointer"
                      >
                        {issue.title}
                      </button>
                    </td>
                    <td className="py-3 px-3 text-[#161816]">
                      <p className="font-medium">{issue.location}</p>
                      <p className="text-[#4A4A46] text-[11px]">{issue.category}</p>
                    </td>
                    <td className="py-3 px-3 font-medium text-[#161816]">
                      {issue.assignedDepartment}
                    </td>
                    <td className="py-3 px-3">
                      <PriorityLabel priority={issue.priority} score={issue.priorityScore} />
                    </td>
                    <td className="py-3 px-3">
                      <StatusLabel status={issue.status} />
                    </td>
                    <td className="py-3 px-4 text-right font-mono-data text-[#4A4A46] whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2.5">
                        <span>{new Date(issue.createdAt).toLocaleDateString()}</span>
                        <button
                          type="button"
                          aria-label={`Open details for ${issue.id}`}
                          onClick={() => onSelectIssue(issue)}
                          className="blueprint-btn px-2 py-1 text-[10px] uppercase tracking-[0.06em] font-semibold cursor-pointer"
                        >
                          Inspect
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
