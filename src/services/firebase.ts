import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  FIELD_LIMITS,
  isIssueClosedOrResolved,
  type CampusIssue,
  type DepartmentConfig,
  type DepartmentName,
  type IssueHistoryEntry,
  type IssueStatus,
  type OperationalNotification,
} from '../types/campus';
import {
  buildIssueNotificationPayload,
  buildIssueUpdateAuditSummary,
} from '../utils/issueFormatting';
import {
  db,
  generateSafeId,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from './firebaseClient';
import {
  mapDepartmentDoc,
  mapHistoryDoc,
  mapIssueDoc,
  mapNotificationDoc,
} from './firestoreMappers';

export {
  db,
  generateSafeId,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
};

const FIRESTORE_QUERY_LIMITS = {
  issues: 100,
  departments: 10,
  history: 100,
  notifications: 30,
  sampleCleanupBatch: 50,
} as const;

export async function fetchWorkspaceData(): Promise<{
  issues: CampusIssue[];
  departments: DepartmentConfig[];
  history: IssueHistoryEntry[];
  notifications: OperationalNotification[];
}> {
  try {
    const [issuesSnap, deptsSnap, historySnap, notifSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, 'issues'),
          orderBy('createdAt', 'desc'),
          limit(FIRESTORE_QUERY_LIMITS.issues)
        )
      ),
      getDocs(query(collection(db, 'departments'), limit(FIRESTORE_QUERY_LIMITS.departments))),
      getDocs(
        query(
          collection(db, 'issueHistory'),
          orderBy('createdAt', 'desc'),
          limit(FIRESTORE_QUERY_LIMITS.history)
        )
      ),
      getDocs(
        query(
          collection(db, 'notifications'),
          orderBy('createdAt', 'desc'),
          limit(FIRESTORE_QUERY_LIMITS.notifications)
        )
      ),
    ]);

    return {
      issues: issuesSnap.docs.map((d) => mapIssueDoc(d.data())),
      departments: deptsSnap.docs.map((d) => mapDepartmentDoc(d.data())),
      history: historySnap.docs.map((d) => mapHistoryDoc(d.data())),
      notifications: notifSnap.docs.map((d) => mapNotificationDoc(d.data())),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'issues');
  }
}

export async function fetchWorkspaceSeedFlag(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'system', 'workspace'));
    return snap.exists() && Boolean(snap.data()?.seeded);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'system/workspace');
  }
}

export async function createIssueRecord(params: {
  issue: Omit<CampusIssue, 'createdAt' | 'updatedAt' | 'resolvedAt'>;
  historyNote: string;
}): Promise<void> {
  const { issue, historyNote } = params;
  const issueRef = doc(db, 'issues', issue.id);
  const historyId = generateSafeId('hist');
  const historyRef = doc(db, 'issueHistory', historyId);

  const batch = writeBatch(db);

  const issuePayload: Record<string, unknown> = {
    id: issue.id,
    title: issue.title.slice(0, FIELD_LIMITS.titleMax),
    description: issue.description.slice(0, FIELD_LIMITS.descriptionMax),
    location: issue.location.slice(0, FIELD_LIMITS.locationMax),
    category: issue.category,
    reportedCategory: issue.reportedCategory,
    urgency: issue.urgency,
    affectedScope: issue.affectedScope,
    priority: issue.priority,
    priorityScore: issue.priorityScore,
    priorityRationale: issue.priorityRationale.slice(0, FIELD_LIMITS.priorityRationaleMax),
    status: issue.status,
    assignedDepartment: issue.assignedDepartment,
    recommendedDepartment: issue.recommendedDepartment,
    aiSummary: issue.aiSummary.slice(0, FIELD_LIMITS.aiSummaryMax),
    aiRecommendation: issue.aiRecommendation.slice(0, FIELD_LIMITS.aiRecommendationMax),
    analysisSource: issue.analysisSource,
    duplicateCandidates: issue.duplicateCandidates.slice(0, FIELD_LIMITS.maxDuplicateCandidates),
    duplicateReviewStatus: issue.duplicateReviewStatus,
    resolutionNotes: issue.resolutionNotes.slice(0, FIELD_LIMITS.resolutionNotesMax),
    dataOrigin: issue.dataOrigin,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (issue.attachmentName) {
    issuePayload.attachmentName = issue.attachmentName.slice(0, FIELD_LIMITS.attachmentNameMax);
  }
  if (issue.attachmentMimeType) {
    issuePayload.attachmentMimeType = issue.attachmentMimeType.slice(
      0,
      FIELD_LIMITS.attachmentMimeTypeMax
    );
  }

  batch.set(issueRef, issuePayload);

  batch.set(historyRef, {
    id: historyId,
    issueId: issue.id,
    action: 'Issue Submitted',
    toStatus: issue.status,
    department: issue.assignedDepartment,
    note: historyNote.slice(0, FIELD_LIMITS.historyNoteMax),
    actorLabel: 'Campus Intake Portal',
    createdAt: serverTimestamp(),
  });

  const notificationPayload = buildIssueNotificationPayload({
    id: generateSafeId('notif'),
    issueId: issue.id,
    title: issue.title,
    location: issue.location,
    priority: issue.priority,
    priorityScore: issue.priorityScore,
    assignedDepartment: issue.assignedDepartment,
    hasDuplicates: issue.duplicateCandidates.length > 0,
  });

  if (notificationPayload) {
    batch.set(doc(db, 'notifications', notificationPayload.id), {
      ...notificationPayload,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `issues/${issue.id}`);
  }
}

export async function updateIssueWorkflow(params: {
  issueId: string;
  previousStatus: IssueStatus;
  nextStatus: IssueStatus;
  previousDepartment: DepartmentName;
  nextDepartment: DepartmentName;
  resolutionNotes: string;
  duplicateReviewStatus?: CampusIssue['duplicateReviewStatus'];
  linkedDuplicateId?: string;
  actorLabel?: string;
}): Promise<void> {
  const issueRef = doc(db, 'issues', params.issueId);
  const historyId = generateSafeId('hist');
  const historyRef = doc(db, 'issueHistory', historyId);

  const batch = writeBatch(db);

  const updates: Record<string, unknown> = {
    status: params.nextStatus,
    assignedDepartment: params.nextDepartment,
    resolutionNotes: params.resolutionNotes.slice(0, FIELD_LIMITS.resolutionNotesMax),
    updatedAt: serverTimestamp(),
  };

  if (params.duplicateReviewStatus) {
    updates.duplicateReviewStatus = params.duplicateReviewStatus;
    if (params.duplicateReviewStatus !== 'linked_duplicate') {
      updates.linkedDuplicateId = deleteField();
    }
  }
  if (params.linkedDuplicateId && params.duplicateReviewStatus === 'linked_duplicate') {
    updates.linkedDuplicateId = params.linkedDuplicateId;
  }
  if (isIssueClosedOrResolved(params.nextStatus)) {
    updates.resolvedAt = serverTimestamp();
  } else if (isIssueClosedOrResolved(params.previousStatus)) {
    updates.resolvedAt = deleteField();
  }

  batch.update(issueRef, updates);

  const audit = buildIssueUpdateAuditSummary({
    previousStatus: params.previousStatus,
    nextStatus: params.nextStatus,
    previousDepartment: params.previousDepartment,
    nextDepartment: params.nextDepartment,
    resolutionNotes: params.resolutionNotes,
    duplicateReviewStatus: params.duplicateReviewStatus,
    linkedDuplicateId: params.linkedDuplicateId,
  });

  batch.set(historyRef, {
    id: historyId,
    issueId: params.issueId,
    action: audit.action,
    fromStatus: params.previousStatus,
    toStatus: params.nextStatus,
    department: params.nextDepartment,
    note: audit.note,
    actorLabel: params.actorLabel ?? 'Operations Admin',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `issues/${params.issueId}`);
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      read: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function updateDepartmentSla(
  departmentId: string,
  slaHours: number,
  leadTitle: string
): Promise<void> {
  const safeSla = Math.min(
    FIELD_LIMITS.slaHoursMax,
    Math.max(FIELD_LIMITS.slaHoursMin, Math.round(slaHours))
  );
  try {
    await updateDoc(doc(db, 'departments', departmentId), {
      slaHours: safeSla,
      leadTitle: leadTitle.slice(0, FIELD_LIMITS.leadTitleMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `departments/${departmentId}`);
  }
}

export async function clearSampleIssuesFromFirestore(): Promise<number> {
  try {
    const [sampleSnap, sampleHistSnap, sampleNotifSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, 'issues'),
          where('dataOrigin', '==', 'sample'),
          limit(FIRESTORE_QUERY_LIMITS.sampleCleanupBatch)
        )
      ),
      getDocs(
        query(
          collection(db, 'issueHistory'),
          where('actorLabel', '==', 'Workspace Seeder'),
          limit(FIRESTORE_QUERY_LIMITS.sampleCleanupBatch)
        )
      ),
      getDocs(
        query(
          collection(db, 'notifications'),
          where('id', '>=', 'notif_sample_'),
          where('id', '<=', 'notif_sample_\uf8ff'),
          limit(FIRESTORE_QUERY_LIMITS.sampleCleanupBatch)
        )
      ),
    ]);

    const batch = writeBatch(db);
    let deletedCount = 0;

    for (const d of sampleSnap.docs) {
      batch.delete(d.ref);
      deletedCount += 1;
    }
    for (const h of sampleHistSnap.docs) {
      batch.delete(h.ref);
    }
    for (const n of sampleNotifSnap.docs) {
      if (n.id.startsWith('notif_sample_')) {
        batch.delete(n.ref);
      }
    }

    batch.set(doc(db, 'system', 'workspace'), {
      seeded: true,
      sampleCount: 0,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return deletedCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'issues');
  }
}
