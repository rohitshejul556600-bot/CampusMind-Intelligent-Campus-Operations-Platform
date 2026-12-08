// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IssueDetailModal } from '../src/components/IssueDetailModal.tsx';
import { AppShell } from '../src/layouts/AppShell.tsx';
import { AiIntelligencePage } from '../src/pages/AiIntelligencePage.tsx';
import { CampusAnalyticsPage } from '../src/pages/CampusAnalyticsPage.tsx';
import { DepartmentOperationsPage } from '../src/pages/DepartmentOperationsPage.tsx';
import { IssueManagementPage } from '../src/pages/IssueManagementPage.tsx';
import { OverviewPage } from '../src/pages/OverviewPage.tsx';
import { ReportIssuePage } from '../src/pages/ReportIssuePage.tsx';
import { SettingsPage } from '../src/pages/SettingsPage.tsx';
import type {
  CampusIssue,
  DepartmentConfig,
  IssueHistoryEntry,
  OperationalNotification,
} from '../src/types/campus.ts';

const MOCK_DEPTS: DepartmentConfig[] = [
  {
    id: 'dept_it_support',
    name: 'IT Support',
    leadTitle: 'Campus Network Lead',
    slaHours: 8,
    coverageAreas: ['Wi-Fi', 'AV'],
    updatedAt: '2026-12-07T00:00:00Z',
  },
  {
    id: 'dept_infrastructure',
    name: 'Infrastructure',
    leadTitle: 'Facilities Civil Engineer',
    slaHours: 24,
    coverageAreas: ['HVAC', 'Plumbing'],
    updatedAt: '2026-12-07T00:00:00Z',
  },
];

const MOCK_ISSUES: CampusIssue[] = [
  {
    id: 'iss_test_1',
    title: 'Library Wi-Fi dropping in silent study wing',
    description: 'Frequent packet loss on 3rd floor study desks.',
    location: 'Central Library',
    category: 'Internet and Wi-Fi',
    reportedCategory: 'Internet and Wi-Fi',
    urgency: 'High',
    affectedScope: 'Entire Floor',
    priority: 'High',
    priorityScore: 66,
    priorityRationale: 'Score 66/100 (High)',
    status: 'Assigned',
    assignedDepartment: 'IT Support',
    recommendedDepartment: 'IT Support',
    aiSummary: 'Library Wi-Fi instability on 3rd floor.',
    aiRecommendation: 'Inspect AP uplink switch.',
    analysisSource: 'fallback',
    duplicateCandidates: [
      {
        issueId: 'sample_test_2',
        title: 'Ceiling water leak in Main Lecture Complex',
        location: 'Main Lecture Complex',
        status: 'Resolved',
        similarity: 0.71,
      },
    ],
    duplicateReviewStatus: 'pending_review',
    resolutionNotes: '',
    dataOrigin: 'user',
    createdAt: '2026-12-07T10:00:00Z',
    updatedAt: '2026-12-07T10:00:00Z',
  },
  {
    id: 'sample_test_2',
    title: 'Ceiling water leak in Main Lecture Complex',
    description: 'Water dripping near east aisle seats.',
    location: 'Main Lecture Complex',
    category: 'Infrastructure',
    reportedCategory: 'Infrastructure',
    urgency: 'Medium',
    affectedScope: 'Classroom / Lab',
    priority: 'Medium',
    priorityScore: 47,
    priorityRationale: 'Score 47/100 (Medium)',
    status: 'Closed',
    assignedDepartment: 'Infrastructure',
    recommendedDepartment: 'Infrastructure',
    aiSummary: 'Ceiling leak in Hall 102.',
    aiRecommendation: 'Shut isolation valve.',
    analysisSource: 'fallback',
    duplicateCandidates: [],
    duplicateReviewStatus: 'none',
    resolutionNotes: 'Repaired.',
    dataOrigin: 'sample',
    createdAt: '2026-12-06T10:00:00Z',
    updatedAt: '2026-12-06T12:00:00Z',
    resolvedAt: '2026-12-06T12:00:00Z',
  },
];

const MOCK_HISTORY: IssueHistoryEntry[] = [
  {
    id: 'hist_1',
    issueId: 'iss_test_1',
    action: 'Issue Submitted',
    toStatus: 'Assigned',
    department: 'IT Support',
    note: 'Routed to IT Support.',
    actorLabel: 'Campus Intake Portal',
    createdAt: '2026-12-07T10:00:00Z',
  },
];

const MOCK_NOTIFICATIONS: OperationalNotification[] = [
  {
    id: 'notif_1',
    issueId: 'iss_test_1',
    title: 'High Priority Routing: Library Wi-Fi',
    message: 'Central Library routed to IT Support.',
    severity: 'warning',
    department: 'IT Support',
    read: false,
    createdAt: '2026-12-07T10:00:00Z',
  },
];

describe('CampusMind Frontend Components', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('validates empty fields on ReportIssuePage before submission', async () => {
    const onSubmit = vi.fn();
    const onNav = vi.fn();

    render(
      <ReportIssuePage
        existingIssues={MOCK_ISSUES}
        onSubmitIssue={onSubmit}
        onNavigate={onNav}
      />
    );

    const submitBtn = screen.getByRole('button', {
      name: /submit & run intelligent triage/i,
    });
    fireEvent.click(submitBtn);

    expect(
      await screen.findByText(/issue title must be at least 5 characters/i)
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('filters and searches issues in IssueManagementPage and opens issue on click', () => {
    const onSelect = vi.fn();

    render(
      <IssueManagementPage
        issues={MOCK_ISSUES}
        onSelectIssue={onSelect}
      />
    );

    expect(
      screen.getByText('Library Wi-Fi dropping in silent study wing')
    ).toBeInTheDocument();
    expect(
      screen.getByText('Ceiling water leak in Main Lecture Complex')
    ).toBeInTheDocument();

    const searchInput = screen.getByLabelText(/search campus issues/i);
    fireEvent.change(searchInput, { target: { value: 'Library' } });

    expect(
      screen.getByText('Library Wi-Fi dropping in silent study wing')
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Ceiling water leak in Main Lecture Complex')
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Library Wi-Fi dropping in silent study wing'));
    expect(onSelect).toHaveBeenCalledWith(MOCK_ISSUES[0]);
  });

  it('displays an accessible error alert when DepartmentOperationsPage quick transition fails', async () => {
    const failingTransition = vi.fn().mockRejectedValue(new Error('Network unavailable'));

    render(
      <DepartmentOperationsPage
        issues={MOCK_ISSUES}
        departments={MOCK_DEPTS}
        onSelectIssue={vi.fn()}
        onQuickTransition={failingTransition}
      />
    );

    const startBtn = screen.getByRole('button', { name: /start work/i });
    fireEvent.click(startBtn);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Network unavailable');
  });

  it('handles duplicate selection, Closed reopen hint, and Escape dismissal in IssueDetailModal', async () => {
    const onClose = vi.fn();
    const onSave = vi.fn().mockResolvedValue(undefined);

    const { rerender } = render(
      <IssueDetailModal
        issue={MOCK_ISSUES[0]}
        historyEntries={MOCK_HISTORY}
        slaHours={8}
        onClose={onClose}
        onSave={onSave}
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /link duplicate/i }));
    fireEvent.click(screen.getByRole('button', { name: /save operational update/i }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          issue: MOCK_ISSUES[0],
          duplicateReviewStatus: 'linked_duplicate',
          linkedDuplicateId: 'sample_test_2',
        })
      );
    });

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();

    rerender(
      <IssueDetailModal
        issue={MOCK_ISSUES[1]}
        historyEntries={MOCK_HISTORY}
        slaHours={24}
        onClose={onClose}
        onSave={onSave}
      />
    );
    expect(
      screen.getByText(/closed ticket: select "under review" to reopen/i)
    ).toBeInTheDocument();
  });

  it('filters OverviewPage KPIs by User Submitted vs Sample Only and exposes sr-only chart tables', () => {
    render(
      <OverviewPage
        issues={MOCK_ISSUES}
        departments={MOCK_DEPTS}
        history={MOCK_HISTORY}
        onSelectIssue={vi.fn()}
        onNavigate={vi.fn()}
      />
    );

    expect(screen.getByText(/Showing 2 records \(1 user-submitted · 1 labeled sample\)/i)).toBeInTheDocument();
    expect(screen.getByText('Reports by Category Summary')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'User Submitted' }));
    expect(screen.getByText(/Showing 1 records \(1 user-submitted · 0 labeled sample\)/i)).toBeInTheDocument();
  });

  it('handles SettingsPage SLA updates and sample dataset action errors cleanly', async () => {
    const onSaveDepartment = vi.fn().mockResolvedValue(undefined);
    const onLoadSampleData = vi.fn().mockResolvedValue(undefined);
    const onClearSampleData = vi.fn().mockRejectedValue(new Error('Clear denied'));

    render(
      <SettingsPage
        departments={MOCK_DEPTS}
        health={{
          status: 'ok',
          service: 'campusmind-api',
          aiProvider: 'gemini-4-hydrogen',
          geminiConfigured: true,
          timestamp: '2026-12-07T00:00:00Z',
        }}
        firestoreOnline={true}
        sampleCount={1}
        userCount={1}
        onSaveDepartment={onSaveDepartment}
        onLoadSampleData={onLoadSampleData}
        onClearSampleData={onClearSampleData}
      />
    );

    const saveButtons = screen.getAllByRole('button', { name: /^save$/i });
    const firstLeadInput = screen.getByLabelText(/lead title for it support/i);
    fireEvent.change(firstLeadInput, { target: { value: 'A' } });
    fireEvent.click(saveButtons[0]);
    expect(await screen.findByRole('status')).toHaveTextContent(/at least 2 characters/i);
    expect(onSaveDepartment).not.toHaveBeenCalled();

    fireEvent.change(firstLeadInput, { target: { value: 'Campus Network Lead' } });
    fireEvent.click(saveButtons[0]);
    await waitFor(() => {
      expect(onSaveDepartment).toHaveBeenCalledWith('dept_it_support', 8, 'Campus Network Lead');
    });

    fireEvent.click(screen.getByRole('button', { name: /clear sample records only/i }));
    expect(await screen.findByRole('status')).toHaveTextContent('Clear denied');
  });

  it('handles AppShell notification inspection, Escape closing, and mobile drawer accessibility', () => {
    const onDismiss = vi.fn();
    const onInspect = vi.fn();

    render(
      <AppShell
        activeView="overview"
        onNavigate={vi.fn()}
        onRefresh={vi.fn()}
        refreshing={false}
        notifications={MOCK_NOTIFICATIONS}
        onDismissNotification={onDismiss}
        onInspectIssueById={onInspect}
      >
        <div>Workspace Body</div>
      </AppShell>
    );

    fireEvent.click(screen.getByLabelText(/operational notifications \(1 unread\)/i));
    expect(screen.getByRole('region', { name: /operational notifications/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /high priority routing: library wi-fi/i }));
    expect(onInspect).toHaveBeenCalledWith('iss_test_1');

    fireEvent.click(screen.getByLabelText(/open navigation menu/i));
    expect(screen.getByRole('dialog', { name: /mobile navigation menu/i })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(
      screen.queryByRole('dialog', { name: /mobile navigation menu/i })
    ).not.toBeInTheDocument();
  });

  it('validates short assistant queries and opens referenced issue from AiIntelligencePage', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          answer: 'IT Support has 1 active assignment.',
          highlights: ['1 open issue in Central Library'],
          referencedIssueIds: ['iss_test_1'],
          source: 'fallback',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    const onSelectIssue = vi.fn();

    render(
      <AiIntelligencePage
        issues={MOCK_ISSUES}
        geminiConfigured={true}
        onSelectIssue={onSelectIssue}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /ask assistant/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/at least 3 characters/i);

    fireEvent.click(
      screen.getByRole('button', { name: /which department has the highest pending workload/i })
    );
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText('IT Support has 1 active assignment.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'iss_test_1' }));
    expect(onSelectIssue).toHaveBeenCalledWith(MOCK_ISSUES[0]);
  });

  it('renders CampusAnalyticsPage SLA insights, recurring clusters, and Inspect Latest callback', () => {
    const onSelectIssue = vi.fn();
    const clusteredIssues: CampusIssue[] = [
      MOCK_ISSUES[0],
      {
        ...MOCK_ISSUES[0],
        id: 'iss_cluster_2',
        title: 'Library 3rd floor Eduroam disconnects again',
        dataOrigin: 'sample',
      },
      MOCK_ISSUES[1],
    ];

    render(
      <CampusAnalyticsPage
        issues={clusteredIssues}
        departments={MOCK_DEPTS}
        onSelectIssue={onSelectIssue}
      />
    );

    expect(screen.getByText(/SLA & Resolution Pace/i)).toBeInTheDocument();
    expect(screen.getByText(/2 reports \(2 open\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /inspect latest/i }));
    expect(onSelectIssue).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /user submitted only/i }));
    expect(
      screen.getByText(/no multi-report clusters detected in this dataset scope yet/i)
    ).toBeInTheDocument();
  });

  it('triggers safe CSV download from IssueManagementPage and renders skip link in AppShell', () => {
    const createObjectURLMock = vi.fn(() => 'blob:mock-url');
    const revokeObjectURLMock = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: createObjectURLMock,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: revokeObjectURLMock,
    });
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    render(<IssueManagementPage issues={MOCK_ISSUES} onSelectIssue={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: /export csv/i }));
    expect(createObjectURLMock).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURLMock).toHaveBeenCalledWith('blob:mock-url');

    render(
      <AppShell
        activeView="overview"
        onNavigate={vi.fn()}
        onRefresh={vi.fn()}
        refreshing={false}
        notifications={[]}
        onDismissNotification={vi.fn()}
      >
        <div>Body</div>
      </AppShell>
    );
    expect(screen.getByRole('link', { name: /skip to main content/i })).toHaveAttribute(
      'href',
      '#main-content'
    );
  });

  it('verifies accessibility attributes, SLA blank-input editing, and timestamp ordering across UI views', async () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <IssueDetailModal
        issue={MOCK_ISSUES[0]}
        historyEntries={MOCK_HISTORY}
        slaHours={8}
        onClose={onClose}
        onSave={vi.fn()}
      />
    );

    const linkBtn = screen.getByRole('button', { name: /link duplicate/i });
    const keepSeparateBtn = screen.getByRole('button', { name: /keep separate/i });
    expect(linkBtn).toHaveAttribute('aria-pressed', 'false');
    expect(keepSeparateBtn).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(linkBtn);
    expect(linkBtn).toHaveAttribute('aria-pressed', 'true');
    expect(keepSeparateBtn).toHaveAttribute('aria-pressed', 'false');
    cleanup();

    render(
      <AppShell
        activeView="issues"
        onNavigate={vi.fn()}
        onRefresh={vi.fn()}
        refreshing={false}
        notifications={[]}
        onDismissNotification={vi.fn()}
      >
        <div>Body</div>
      </AppShell>
    );
    fireEvent.click(screen.getByLabelText(/open navigation menu/i));
    const drawer = screen.getByRole('dialog', { name: /mobile navigation menu/i });
    const activeDrawerBtn = drawer.querySelector('button[aria-current="page"]');
    expect(activeDrawerBtn).toHaveTextContent('Issue Management');
    cleanup();

    render(
      <ReportIssuePage
        existingIssues={MOCK_ISSUES}
        onSubmitIssue={vi.fn()}
        onNavigate={vi.fn()}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /submit & run intelligent triage/i }));
    const titleInput = screen.getByLabelText(/issue title/i);
    await waitFor(() => {
      expect(titleInput).toHaveAttribute('aria-invalid', 'true');
    });
    expect(titleInput.getAttribute('aria-describedby')).toContain('report-form-error');
    cleanup();

    const { container: tableContainer } = render(
      <IssueManagementPage issues={MOCK_ISSUES} onSelectIssue={vi.fn()} />
    );
    const colHeaders = tableContainer.querySelectorAll('th[scope="col"]');
    expect(colHeaders).toHaveLength(6);
    cleanup();

    const { container: overviewContainer } = render(
      <OverviewPage
        issues={MOCK_ISSUES}
        departments={MOCK_DEPTS}
        history={MOCK_HISTORY}
        onSelectIssue={vi.fn()}
        onNavigate={vi.fn()}
      />
    );
    expect(overviewContainer.querySelectorAll('th[scope="col"]').length).toBeGreaterThanOrEqual(11);
    cleanup();

    const onSaveDept = vi.fn().mockResolvedValue(undefined);
    render(
      <SettingsPage
        departments={MOCK_DEPTS}
        health={null}
        firestoreOnline={true}
        sampleCount={1}
        userCount={1}
        onSaveDepartment={onSaveDept}
        onLoadSampleData={vi.fn()}
        onClearSampleData={vi.fn()}
      />
    );
    const slaInput = screen.getByLabelText(/sla hours for it support/i) as HTMLInputElement;
    fireEvent.change(slaInput, { target: { value: '' } });
    expect(slaInput.value).toBe('');
    const saveButtons = screen.getAllByRole('button', { name: /^save$/i });
    fireEvent.click(saveButtons[0]);
    expect(await screen.findByRole('status')).toHaveTextContent(/between 1 and 720 hours/i);
    expect(onSaveDept).not.toHaveBeenCalled();

    fireEvent.change(slaInput, { target: { value: '12' } });
    fireEvent.click(saveButtons[0]);
    await waitFor(() => {
      expect(onSaveDept).toHaveBeenCalledWith('dept_it_support', 12, 'Campus Network Lead');
    });
    cleanup();

    const onSelectLatest = vi.fn();
    const unorderedCluster: CampusIssue[] = [
      { ...MOCK_ISSUES[0], id: 'older_first', createdAt: '2026-12-05T08:00:00Z' },
      { ...MOCK_ISSUES[0], id: 'newest_second', createdAt: '2026-12-07T18:00:00Z' },
    ];
    render(
      <CampusAnalyticsPage
        issues={unorderedCluster}
        departments={MOCK_DEPTS}
        onSelectIssue={onSelectLatest}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /inspect latest/i }));
    expect(onSelectLatest).toHaveBeenCalledWith(expect.objectContaining({ id: 'newest_second' }));
    void rerender;
  });

  it('focuses invalid input on validation error, rejects oversized/invalid attachments, and completes happy-path issue intake', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          detectedCategory: 'Internet and Wi-Fi',
          categoryChanged: false,
          priority: 'High',
          priorityScore: 70,
          priorityBreakdown: [
            { label: 'Urgency', points: 30, maxPoints: 40, detail: 'High urgency' },
          ],
          priorityRationale: 'Score 70/100 (High)',
          recommendedDepartment: 'IT Support',
          departmentReason: 'Campus wireless network belongs to IT Support.',
          conciseSummary: 'Library Wi-Fi outage across silent study wing.',
          actionRecommendation: 'Inspect uplink port on 3rd floor switch.',
          duplicateCandidates: [],
          safetyNotice: null,
          analysisSource: 'fallback',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const onSubmitIssue = vi.fn().mockResolvedValue(MOCK_ISSUES[0]);
    const onNavigate = vi.fn();

    render(
      <ReportIssuePage
        existingIssues={MOCK_ISSUES}
        onSubmitIssue={onSubmitIssue}
        onNavigate={onNavigate}
      />
    );

    const titleInput = screen.getByLabelText(/issue title/i);
    fireEvent.click(screen.getByRole('button', { name: /submit & run intelligent triage/i }));
    await waitFor(() => {
      expect(document.activeElement).toBe(titleInput);
    });

    const fileInput = document.querySelector('#issue-attachment') as HTMLInputElement;
    const badFile = new File(['<svg></svg>'], 'vector.svg', { type: 'image/svg+xml' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    expect(await screen.findByRole('alert')).toHaveTextContent(/jpeg, png, or webp/i);

    const bigFile = new File([new Uint8Array(2 * 1024 * 1024 + 50)], 'huge.png', {
      type: 'image/png',
    });
    fireEvent.change(fileInput, { target: { files: [bigFile] } });
    expect(await screen.findByRole('alert')).toHaveTextContent(/2 mb or smaller/i);

    fireEvent.change(titleInput, {
      target: { value: 'Eduroam access point offline in Central Library' },
    });
    fireEvent.change(screen.getByLabelText(/detailed description/i), {
      target: { value: 'All study carrels on floor 3 lost wireless signal at 9 AM.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /submit & run intelligent triage/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(onSubmitIssue).toHaveBeenCalledTimes(1);
    });

    expect(await screen.findByText(/persisted to firestore · iss_test_1/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /manage this issue/i }));
    expect(onNavigate).toHaveBeenCalledWith('issues');
  });

  it('switches DepartmentOperationsPage queues, shows live Start Work confirmation, and handles OverviewPage empty state', async () => {
    const onQuickTransition = vi.fn().mockResolvedValue(undefined);
    const onSelectIssue = vi.fn();

    render(
      <DepartmentOperationsPage
        issues={MOCK_ISSUES}
        departments={MOCK_DEPTS}
        onSelectIssue={onSelectIssue}
        onQuickTransition={onQuickTransition}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /start work/i }));
    expect(await screen.findByRole('status')).toHaveTextContent(/marked iss_test_1/i);

    fireEvent.click(screen.getByRole('button', { name: /infrastructure/i }));
    expect(screen.getByText(/infrastructure assigned queue \(1\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /manage sample_test_2/i }));
    expect(onSelectIssue).toHaveBeenCalledWith(MOCK_ISSUES[1]);
    cleanup();

    const onNavigate = vi.fn();
    render(
      <OverviewPage
        issues={[MOCK_ISSUES[0]]}
        departments={MOCK_DEPTS}
        history={MOCK_HISTORY}
        onSelectIssue={vi.fn()}
        onNavigate={onNavigate}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Sample Only' }));
    expect(screen.getByText(/no issues match the selected data filter/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /submit first issue/i }));
    expect(onNavigate).toHaveBeenCalledWith('report');
  });

  it('supports IssueDetailModal backdrop dismiss, focus trap wrap, save error alert, footer landmark, and live topology aria-label', async () => {
    const onClose = vi.fn();
    const onSave = vi.fn().mockRejectedValue(new Error('Resolution notes required.'));

    const { container } = render(
      <IssueDetailModal
        issue={MOCK_ISSUES[0]}
        historyEntries={MOCK_HISTORY}
        slaHours={8}
        onClose={onClose}
        onSave={onSave}
      />
    );

    const closeBtn = screen.getByRole('button', { name: /close issue details/i });
    const saveBtn = screen.getByRole('button', { name: /save operational update/i });

    saveBtn.focus();
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(document.activeElement).toBe(closeBtn);

    closeBtn.focus();
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(saveBtn);

    fireEvent.click(saveBtn);
    expect(await screen.findByRole('alert')).toHaveTextContent('Resolution notes required.');

    const backdrop = container.querySelector('[aria-hidden="true"].fixed.inset-0') as HTMLElement;
    fireEvent.click(backdrop);
    expect(onClose).toHaveBeenCalledTimes(1);
    cleanup();

    render(
      <AppShell
        activeView="overview"
        onNavigate={vi.fn()}
        onRefresh={vi.fn()}
        refreshing={false}
        notifications={[]}
        onDismissNotification={vi.fn()}
      >
        <AiIntelligencePage
          issues={MOCK_ISSUES}
          geminiConfigured={false}
          onSelectIssue={vi.fn()}
        />
      </AppShell>
    );

    expect(screen.getByRole('contentinfo')).toHaveTextContent(/campusmind/i);
    expect(
      screen.getByRole('img', { name: /campus operations dispatch topology graph: it \(1 open\)/i })
    ).toBeInTheDocument();
  });
});

