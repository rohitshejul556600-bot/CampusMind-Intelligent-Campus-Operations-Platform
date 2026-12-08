import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchApiHealth,
  type HealthStatus,
  validateTransitionViaApi,
} from '../services/apiClient';
import {
  clearSampleIssuesFromFirestore,
  createIssueRecord,
  fetchWorkspaceData,
  fetchWorkspaceSeedFlag,
  generateSafeId,
  markNotificationRead,
  testFirestoreConnection,
  updateDepartmentSla,
  updateIssueWorkflow,
} from '../services/firebase';
import { ensureDepartmentsExist, seedSampleCampusData } from '../services/sampleSeed';
import {
  FIELD_LIMITS,
  isIssueClosedOrResolved,
  type AffectedScope,
  type CampusIssue,
  type DepartmentConfig,
  type DepartmentName,
  type IssueAnalysisResponse,
  type IssueCategory,
  type IssueHistoryEntry,
  type IssueStatus,
  type OperationalNotification,
  type UrgencyLevel,
} from '../types/campus';
import {
  buildIssueNotificationPayload,
  buildIssueUpdateAuditSummary,
  buildSubmissionHistoryNote,
} from '../utils/issueFormatting';

export function useCampusOperations() {
  const [issues, setIssues] = useState<CampusIssue[]>([]);
  const [departments, setDepartments] = useState<DepartmentConfig[]>([]);
  const [history, setHistory] = useState<IssueHistoryEntry[]>([]);
  const [notifications, setNotifications] = useState<OperationalNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [firestoreOnline, setFirestoreOnline] = useState<boolean | null>(null);

  const initAttemptedRef = useRef(false);

  const loadData = useCallback(async (isInitial = false) => {
    if (isInitial) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    setError(null);

    try {
      const [connStatus, apiHealth] = await Promise.all([
        testFirestoreConnection(),
        fetchApiHealth().catch(() => null),
      ]);

      setFirestoreOnline(connStatus.connected);
      if (apiHealth) {
        setHealth(apiHealth);
      }

      if (!connStatus.connected) {
        throw new Error(connStatus.message);
      }

      let workspace = await fetchWorkspaceData();

      if (isInitial && workspace.issues.length === 0) {
        const alreadySeeded = await fetchWorkspaceSeedFlag();
        if (!alreadySeeded) {
          await seedSampleCampusData();
          workspace = await fetchWorkspaceData();
        } else if (workspace.departments.length === 0) {
          await ensureDepartmentsExist();
          workspace = await fetchWorkspaceData();
        }
      } else if (workspace.departments.length === 0) {
        await ensureDepartmentsExist();
        workspace = await fetchWorkspaceData();
      }

      setIssues(workspace.issues);
      setDepartments(workspace.departments);
      setHistory(workspace.history);
      setNotifications(workspace.notifications);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load campus workspace data.';
      setError(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (initAttemptedRef.current) return;
    initAttemptedRef.current = true;
    void loadData(true);
  }, [loadData]);

  const submitIssue = useCallback(
    async (params: {
      title: string;
      description: string;
      location: string;
      reportedCategory: IssueCategory;
      urgency: UrgencyLevel;
      affectedScope: AffectedScope;
      analysis: IssueAnalysisResponse;
      attachmentName?: string;
      attachmentMimeType?: string;
    }): Promise<CampusIssue> => {
      const issueId = generateSafeId('iss');
      const hasDuplicates = params.analysis.duplicateCandidates.length > 0;
      const historyNote = buildSubmissionHistoryNote(params.analysis);

      const newIssueCore: Omit<CampusIssue, 'createdAt' | 'updatedAt' | 'resolvedAt'> = {
        id: issueId,
        title: params.title.trim(),
        description: params.description.trim(),
        location: params.location.trim(),
        category: params.analysis.detectedCategory,
        reportedCategory: params.reportedCategory,
        urgency: params.urgency,
        affectedScope: params.affectedScope,
        priority: params.analysis.priority,
        priorityScore: params.analysis.priorityScore,
        priorityRationale: params.analysis.priorityRationale,
        status: 'Submitted',
        assignedDepartment: params.analysis.recommendedDepartment,
        recommendedDepartment: params.analysis.recommendedDepartment,
        aiSummary: params.analysis.conciseSummary,
        aiRecommendation: params.analysis.actionRecommendation,
        analysisSource: params.analysis.analysisSource,
        duplicateCandidates: params.analysis.duplicateCandidates,
        duplicateReviewStatus: hasDuplicates ? 'pending_review' : 'none',
        resolutionNotes: '',
        attachmentName: params.attachmentName,
        attachmentMimeType: params.attachmentMimeType,
        dataOrigin: 'user',
      };

      await createIssueRecord({
        issue: newIssueCore,
        historyNote,
      });

      const nowIso = new Date().toISOString();
      const createdIssue: CampusIssue = {
        ...newIssueCore,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const newHistoryEntry: IssueHistoryEntry = {
        id: generateSafeId('hist'),
        issueId,
        action: 'Issue Submitted',
        toStatus: createdIssue.status,
        department: createdIssue.assignedDepartment,
        note: historyNote,
        actorLabel: 'Campus Intake Portal',
        createdAt: nowIso,
      };

      setIssues((prev) => [createdIssue, ...prev]);
      setHistory((prev) => [newHistoryEntry, ...prev]);
      const notificationPayload = buildIssueNotificationPayload({
        id: generateSafeId('notif'),
        issueId,
        title: createdIssue.title,
        location: createdIssue.location,
        priority: createdIssue.priority,
        priorityScore: createdIssue.priorityScore,
        assignedDepartment: createdIssue.assignedDepartment,
        hasDuplicates,
      });
      if (notificationPayload) {
        setNotifications((prev) => [
          { ...notificationPayload, createdAt: nowIso },
          ...prev,
        ]);
      }

      return createdIssue;
    },
    []
  );

  const updateIssue = useCallback(
    async (params: {
      issue: CampusIssue;
      nextStatus: IssueStatus;
      nextDepartment: DepartmentName;
      resolutionNotes: string;
      duplicateReviewStatus?: CampusIssue['duplicateReviewStatus'];
      linkedDuplicateId?: string;
      actorLabel?: string;
    }): Promise<void> => {
      const resolvedReviewStatus =
        params.duplicateReviewStatus ?? params.issue.duplicateReviewStatus;
      const resolvedLinkedId =
        resolvedReviewStatus === 'linked_duplicate'
          ? params.linkedDuplicateId ?? params.issue.linkedDuplicateId
          : undefined;
      const isNoOp =
        params.issue.status === params.nextStatus &&
        params.issue.assignedDepartment === params.nextDepartment &&
        params.issue.resolutionNotes === params.resolutionNotes &&
        params.issue.duplicateReviewStatus === resolvedReviewStatus &&
        params.issue.linkedDuplicateId === resolvedLinkedId;

      if (isNoOp) {
        return;
      }

      const validation = await validateTransitionViaApi({
        issueId: params.issue.id,
        currentStatus: params.issue.status,
        nextStatus: params.nextStatus,
        assignedDepartment: params.nextDepartment,
        resolutionNotes: params.resolutionNotes,
        duplicateReviewStatus: params.duplicateReviewStatus,
        linkedDuplicateId: resolvedLinkedId,
      });

      if (!validation.valid) {
        throw new Error(validation.error || 'Status transition validation failed.');
      }

      await updateIssueWorkflow({
        issueId: params.issue.id,
        previousStatus: params.issue.status,
        nextStatus: params.nextStatus,
        previousDepartment: params.issue.assignedDepartment,
        nextDepartment: params.nextDepartment,
        resolutionNotes: params.resolutionNotes,
        duplicateReviewStatus: params.duplicateReviewStatus,
        linkedDuplicateId: resolvedLinkedId,
        actorLabel: params.actorLabel,
      });

      const nowIso = new Date().toISOString();
      const resolvedMark = isIssueClosedOrResolved(params.nextStatus);
      const audit = buildIssueUpdateAuditSummary({
        previousStatus: params.issue.status,
        nextStatus: params.nextStatus,
        previousDepartment: params.issue.assignedDepartment,
        nextDepartment: params.nextDepartment,
        resolutionNotes: params.resolutionNotes,
        duplicateReviewStatus: params.duplicateReviewStatus,
        linkedDuplicateId: resolvedLinkedId,
      });

      setIssues((prev) =>
        prev.map((item) => {
          if (item.id !== params.issue.id) return item;
          return {
            ...item,
            status: params.nextStatus,
            assignedDepartment: params.nextDepartment,
            resolutionNotes: params.resolutionNotes,
            duplicateReviewStatus: resolvedReviewStatus,
            linkedDuplicateId: resolvedLinkedId,
            updatedAt: nowIso,
            resolvedAt: resolvedMark ? nowIso : undefined,
          };
        })
      );

      setHistory((prev) => [
        {
          id: generateSafeId('hist'),
          issueId: params.issue.id,
          action: audit.action,
          fromStatus: params.issue.status,
          toStatus: params.nextStatus,
          department: params.nextDepartment,
          note: audit.note,
          actorLabel: params.actorLabel ?? 'Operations Admin',
          createdAt: nowIso,
        },
        ...prev,
      ]);
    },
    []
  );

  const dismissNotification = useCallback(async (notificationId: string) => {
    let previousReadState = false;
    setNotifications((prev) =>
      prev.map((n) => {
        if (n.id !== notificationId) return n;
        previousReadState = n.read;
        return { ...n, read: true };
      })
    );
    try {
      await markNotificationRead(notificationId);
    } catch (err) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, read: previousReadState } : n))
      );
      setError(
        err instanceof Error ? err.message : 'Unable to mark notification as acknowledged.'
      );
    }
  }, []);

  const saveDepartmentSettings = useCallback(
    async (departmentId: string, slaHours: number, leadTitle: string) => {
      const safeSla = Math.min(
        FIELD_LIMITS.slaHoursMax,
        Math.max(FIELD_LIMITS.slaHoursMin, Math.round(slaHours))
      );
      const boundedLeadTitle = leadTitle.slice(0, FIELD_LIMITS.leadTitleMax);
      await updateDepartmentSla(departmentId, safeSla, boundedLeadTitle);
      const nowIso = new Date().toISOString();
      setDepartments((prev) =>
        prev.map((d) =>
          d.id === departmentId
            ? {
                ...d,
                slaHours: safeSla,
                leadTitle: boundedLeadTitle,
                updatedAt: nowIso,
              }
            : d
        )
      );
    },
    []
  );

  const loadSampleDataset = useCallback(async () => {
    await seedSampleCampusData();
    await loadData(false);
  }, [loadData]);

  const clearSampleDataset = useCallback(async () => {
    await clearSampleIssuesFromFirestore();
    await loadData(false);
  }, [loadData]);

  const refreshWorkspace = useCallback(() => loadData(false), [loadData]);

  return {
    issues,
    departments,
    history,
    notifications,
    loading,
    refreshing,
    error,
    health,
    firestoreOnline,
    refreshWorkspace,
    submitIssue,
    updateIssue,
    dismissNotification,
    saveDepartmentSettings,
    loadSampleDataset,
    clearSampleDataset,
  };
}
