import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase/client';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import type { UserProfile } from '../types';
import { BLUEPRINT_CONSTRAINTS, clampString } from '../validation/constraints';

export interface AuditPayload {
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  details?: string;
}

export async function recordAuditLog(actor: UserProfile, payload: AuditPayload): Promise<void> {
  const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `audit_logs/${logId}`;
  try {
    const docData: Record<string, unknown> = {
      action: clampString(payload.action, 64),
      entityType: clampString(payload.entityType, 64),
      entityId: clampString(payload.entityId, 128) || 'system',
      summary: clampString(payload.summary, BLUEPRINT_CONSTRAINTS.auditSummary.maxLength),
      actorUid: actor.uid,
      actorEmail: clampString(actor.email, BLUEPRINT_CONSTRAINTS.email.maxLength),
      actorName: clampString(actor.displayName || actor.email, BLUEPRINT_CONSTRAINTS.displayName.maxLength),
      actorRole: actor.role,
      timestamp: serverTimestamp(),
    };
    if (payload.details && payload.details.trim().length > 0) {
      docData.details = clampString(payload.details, BLUEPRINT_CONSTRAINTS.auditDetails.maxLength);
    }
    await setDoc(doc(db, 'audit_logs', logId), docData);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
