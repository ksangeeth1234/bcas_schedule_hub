import React, { useEffect, useState } from 'react';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  signOut as firebaseSignOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  limit,
} from 'firebase/firestore';
import { Plus, ShieldCheck, Trash2, UserPlus, X } from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';
import { recordAuditLog } from '../core/audit/auditService';
import { useAuth } from '../core/auth/AuthContext';
import { db } from '../core/firebase/client';
import { handleFirestoreError, OperationType } from '../core/firebase/errors';
import type { UserInvite, UserProfile, UserRole } from '../core/types';
import {
  BLUEPRINT_CONSTRAINTS,
  clampString,
  normalizeEmailToDocId,
} from '../core/validation/constraints';
import { ConfirmDialog } from '../components/shared/ConfirmDialog';
import { useToast } from '../components/shared/ToastContext';

const ROLE_DESCRIPTIONS: Record<Exclude<UserRole, 'pending'>, string> = {
  admin: 'Full access: manage users, records, master data, reports, backups, audit logs & settings.',
  data_manager: 'Create, edit & delete records; report access configurable separately.',
  edit_only: 'Create, edit & delete late-arrival lines. Cannot delete master data, generate reports, or manage settings.',
  view_only: 'Read-only access to permitted records. Cannot create, edit, delete, or generate reports.',
};

async function provisionEmailPasswordAuthUser(
  email: string,
  password: string,
  displayName: string
): Promise<string | null> {
  const secondaryApp = initializeApp(firebaseConfig, `provision_${Date.now()}`);
  const secondaryAuth = getAuth(secondaryApp);
  try {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
    await updateProfile(cred.user, { displayName });
    const uid = cred.user.uid;
    await firebaseSignOut(secondaryAuth);
    return uid;
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    if (code === 'auth/email-already-in-use') {
      return null;
    }
    throw err;
  } finally {
    await deleteApp(secondaryApp).catch(() => {});
  }
}

export const UserManagementPage: React.FC = () => {
  const { userProfile } = useAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [invites, setInvites] = useState<UserInvite[]>([]);
  const [loading, setLoading] = useState(true);

  // Add/Invite User modal
  const [modalOpen, setModalOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [initialPassword, setInitialPassword] = useState('');
  const [role, setRole] = useState<Exclude<UserRole, 'pending'>>('edit_only');
  const [canGenerateReports, setCanGenerateReports] = useState(false);
  const [saving, setSaving] = useState(false);

  const [deletingInvite, setDeletingInvite] = useState<UserInvite | null>(null);
  const [deletingUser, setDeletingUser] = useState<UserProfile | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  useEffect(() => {
    const unsubUsers = onSnapshot(
      query(collection(db, 'users'), limit(200)),
      (snap) => {
        setUsers(snap.docs.map((d) => d.data() as UserProfile));
        setLoading(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users')
    );

    const unsubInvites = onSnapshot(
      query(collection(db, 'user_invites'), limit(200)),
      (snap) => {
        setInvites(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<UserInvite, 'id'>),
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'user_invites')
    );

    return () => {
      unsubUsers();
      unsubInvites();
    };
  }, []);

  const handleCreateOrUpdateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile) return;

    const cleanEmail = clampString(email.toLowerCase(), BLUEPRINT_CONSTRAINTS.email.maxLength);
    const cleanName = clampString(
      displayName || cleanEmail.split('@')[0],
      BLUEPRINT_CONSTRAINTS.displayName.maxLength
    );
    if (!cleanEmail.includes('@')) {
      showToast('error', 'Invalid email', 'Please enter a valid campus email.');
      return;
    }
    if (initialPassword && initialPassword.length < 6) {
      showToast('error', 'Weak password', 'Initial password must be at least 6 characters.');
      return;
    }

    const effectiveReports = role === 'admin' ? true : role === 'data_manager' ? canGenerateReports : false;
    const inviteId = normalizeEmailToDocId(cleanEmail);

    setSaving(true);
    try {
      const existingInvite = invites.find((i) => i.id === inviteId);
      if (existingInvite) {
        await updateDoc(doc(db, 'user_invites', inviteId), {
          email: cleanEmail,
          displayName: cleanName,
          role,
          canGenerateReports: effectiveReports,
          active: true,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'user_invites', inviteId), {
          email: cleanEmail,
          displayName: cleanName,
          role,
          canGenerateReports: effectiveReports,
          active: true,
          createdBy: userProfile.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      // Optionally provision live Email/Password account if password provided
      let provisionedUid: string | null = null;
      if (initialPassword.trim().length >= 6) {
        provisionedUid = await provisionEmailPasswordAuthUser(
          cleanEmail,
          initialPassword,
          cleanName
        );
        if (provisionedUid) {
          await setDoc(doc(db, 'users', provisionedUid), {
            uid: provisionedUid,
            email: cleanEmail,
            displayName: cleanName,
            role,
            canGenerateReports: effectiveReports,
            active: true,
            createdBy: userProfile.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }

      // Sync existing signed-in user record if present
      const matchedUser = users.find((u) => u.email.toLowerCase() === cleanEmail);
      if (matchedUser && matchedUser.uid !== provisionedUid) {
        await updateDoc(doc(db, 'users', matchedUser.uid), {
          role,
          canGenerateReports: effectiveReports,
          active: true,
          updatedAt: serverTimestamp(),
        });
      }

      await recordAuditLog(userProfile, {
        action: existingInvite ? 'PERMISSION_CHANGED' : 'USER_CREATED',
        entityType: 'user_invites',
        entityId: inviteId,
        summary: `${existingInvite ? 'Updated' : 'Assigned'} ${role} role for ${cleanEmail}`,
        details: `Report access: ${effectiveReports ? 'Enabled' : 'Disabled'}${
          provisionedUid ? ' · Login account provisioned' : ''
        }`,
      });

      showToast(
        'success',
        'User permissions saved',
        provisionedUid
          ? `${cleanEmail} account created with ${role} permissions.`
          : `${cleanEmail} assigned ${role} permissions.`
      );
      setModalOpen(false);
      setEmail('');
      setDisplayName('');
      setInitialPassword('');
    } catch (err) {
      showToast(
        'error',
        'Save failed',
        err instanceof Error ? err.message : 'Unable to save user.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateUserRole = async (
    target: UserProfile,
    newRole: Exclude<UserRole, 'pending'>,
    reportsAllowed: boolean,
    active: boolean
  ) => {
    if (!userProfile) return;
    if (target.uid === userProfile.uid && newRole !== 'admin') {
      showToast('warning', 'Action blocked', 'You cannot remove your own Admin privileges.');
      return;
    }

    const effectiveReports =
      newRole === 'admin' ? true : newRole === 'data_manager' ? reportsAllowed : false;

    try {
      await updateDoc(doc(db, 'users', target.uid), {
        role: newRole,
        canGenerateReports: effectiveReports,
        active,
        updatedAt: serverTimestamp(),
      });

      const inviteId = normalizeEmailToDocId(target.email);
      const existingInvite = invites.find((i) => i.id === inviteId);
      if (existingInvite) {
        await updateDoc(doc(db, 'user_invites', inviteId), {
          email: target.email.toLowerCase(),
          displayName: target.displayName,
          role: newRole,
          canGenerateReports: effectiveReports,
          active,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'user_invites', inviteId), {
          email: target.email.toLowerCase(),
          displayName: target.displayName,
          role: newRole,
          canGenerateReports: effectiveReports,
          active,
          createdBy: userProfile.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await recordAuditLog(userProfile, {
        action: 'PERMISSION_CHANGED',
        entityType: 'users',
        entityId: target.uid,
        summary: `Updated ${target.email} -> role: ${newRole}, active: ${active}, reports: ${effectiveReports}`,
      });

      showToast('success', 'Permissions updated', `${target.displayName} updated.`);
    } catch (err) {
      showToast(
        'error',
        'Update failed',
        err instanceof Error ? err.message : 'Unable to update user permissions.'
      );
    }
  };

  const handleDeleteInvite = async () => {
    if (!userProfile || !deletingInvite) return;
    try {
      await deleteDoc(doc(db, 'user_invites', deletingInvite.id));
      await recordAuditLog(userProfile, {
        action: 'USER_INVITE_REMOVED',
        entityType: 'user_invites',
        entityId: deletingInvite.id,
        summary: `Removed invite for ${deletingInvite.email}`,
      });
      showToast('success', 'Invite removed', deletingInvite.email);
      setDeletingInvite(null);
    } catch (err) {
      showToast(
        'error',
        'Delete failed',
        err instanceof Error ? err.message : 'Unable to remove invite.'
      );
    }
  };

  const handleDeleteUser = async () => {
    if (!userProfile || !deletingUser) return;
    if (deletingUser.uid === userProfile.uid) {
      showToast('error', 'Action blocked', 'You cannot delete your own active account.');
      setDeletingUser(null);
      return;
    }

    setDeletingBusy(true);
    try {
      await deleteDoc(doc(db, 'users', deletingUser.uid));
      await recordAuditLog(userProfile, {
        action: 'USER_DELETED',
        entityType: 'users',
        entityId: deletingUser.uid,
        summary: `Deleted campus account record for ${deletingUser.displayName} (${deletingUser.email})`,
      });
      showToast('success', 'User removed', `${deletingUser.displayName} was removed.`);
      setDeletingUser(null);
    } catch (err) {
      showToast(
        'error',
        'Delete failed',
        err instanceof Error ? err.message : 'Unable to delete user record.'
      );
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            User & Role Management
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Assign Google-authenticated staff roles enforced by Firestore security rules
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0F2D52] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163d6e] transition-colors whitespace-nowrap shrink-0"
        >
          <UserPlus className="h-4 w-4" />
          Add / Authorize User
        </button>
      </div>

      {/* Role Reference Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {(Object.keys(ROLE_DESCRIPTIONS) as Exclude<UserRole, 'pending'>[]).map((r) => (
          <div key={r} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-bold text-[#0F2D52] capitalize">
              {r.replace('_', ' ')}
            </p>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              {ROLE_DESCRIPTIONS[r]}
            </p>
          </div>
        ))}
      </div>

      {/* Active Registered Users */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="font-display text-sm font-bold text-slate-900">
            Registered Campus Accounts ({users.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Staff Member</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Assigned Role</th>
                <th className="py-3 px-4">Report Access</th>
                <th className="py-3 px-4">Account Status</th>
                <th className="py-3 px-4 text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    Loading user directory...
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const isSelf = u.uid === userProfile?.uid;
                  const roleValue = u.role === 'pending' ? 'view_only' : u.role;
                  return (
                    <tr key={u.uid} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {u.displayName} {isSelf && <span className="text-slate-400">(You)</span>}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{u.email}</td>
                      <td className="py-3 px-4">
                        <select
                          disabled={isSelf}
                          value={u.role}
                          onChange={(e) => {
                            const nextRole = e.target.value as Exclude<UserRole, 'pending'>;
                            void handleUpdateUserRole(u, nextRole, u.canGenerateReports, true);
                          }}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 disabled:bg-slate-100"
                        >
                          {u.role === 'pending' && <option value="pending">Pending Approval</option>}
                          <option value="admin">Admin</option>
                          <option value="data_manager">Data Manager</option>
                          <option value="edit_only">Edit Only</option>
                          <option value="view_only">View Only</option>
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        {u.role === 'admin' ? (
                          <span className="text-emerald-700 font-semibold">Full Reports</span>
                        ) : u.role === 'data_manager' ? (
                          <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={u.canGenerateReports}
                              onChange={(e) =>
                                void handleUpdateUserRole(
                                  u,
                                  roleValue,
                                  e.target.checked,
                                  u.active
                                )
                              }
                              className="rounded border-slate-300 text-[#0F2D52]"
                            />
                            <span>Allow Reports</span>
                          </label>
                        ) : (
                          <span className="text-slate-400">Restricted</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() =>
                            void handleUpdateUserRole(
                              u,
                              roleValue,
                              u.canGenerateReports,
                              !u.active
                            )
                          }
                          className={`rounded-md px-2.5 py-1 text-xs font-semibold border transition-colors disabled:opacity-50 ${
                            u.active
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : 'border-amber-200 bg-amber-50 text-amber-800'
                          }`}
                        >
                          {u.active ? 'Active' : u.role === 'pending' ? 'Approve Access' : 'Suspended'}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => setDeletingUser(u)}
                          className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 disabled:pointer-events-none"
                          aria-label={`Delete account ${u.email}`}
                          title={isSelf ? 'Cannot delete current session account' : 'Delete user record'}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pre-Authorized Invites */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="font-display text-sm font-bold text-slate-900">
            Pre-Authorized Staff Email Directory ({invites.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4">Email</th>
                <th className="py-2.5 px-4">Name</th>
                <th className="py-2.5 px-4">Pre-Assigned Role</th>
                <th className="py-2.5 px-4">Reports</th>
                <th className="py-2.5 px-4 text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invites.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    No pending or pre-authorized email invitations.
                  </td>
                </tr>
              ) : (
                invites.map((inv) => (
                  <tr key={inv.id}>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{inv.email}</td>
                    <td className="py-2.5 px-4 text-slate-700">{inv.displayName}</td>
                    <td className="py-2.5 px-4 capitalize text-slate-700">
                      {inv.role.replace('_', ' ')}
                    </td>
                    <td className="py-2.5 px-4">
                      {inv.canGenerateReports ? 'Enabled' : 'Disabled'}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setDeletingInvite(inv)}
                        className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        aria-label={`Delete invite for ${inv.email}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add User Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#0F2D52]" />
                <h2 className="font-display text-base font-bold text-slate-900">
                  Authorize Campus User
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreateOrUpdateInvite(e)} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Campus Staff Email *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="staff@bcas.lk"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Staff Display Name *
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Academic Coordinator"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Initial Login Password (optional, min 6 chars)
                </label>
                <input
                  type="password"
                  minLength={6}
                  value={initialPassword}
                  onChange={(e) => setInitialPassword(e.target.value)}
                  placeholder="Leave blank if user activates own password"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Permission Role *
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as Exclude<UserRole, 'pending'>)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="admin">Admin (Full Access)</option>
                  <option value="data_manager">Data Manager (Create, Edit, Delete)</option>
                  <option value="edit_only">Edit Only (Create & Edit)</option>
                  <option value="view_only">View Only (Read Only)</option>
                </select>
                <p className="mt-1.5 text-[11px] text-slate-500">{ROLE_DESCRIPTIONS[role]}</p>
              </div>

              {role === 'data_manager' && (
                <label className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs font-medium text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={canGenerateReports}
                    onChange={(e) => setCanGenerateReports(e.target.checked)}
                    className="rounded border-slate-300 text-[#0F2D52]"
                  />
                  <span>Grant access to generate & export reports</span>
                </label>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2D52] px-4 py-2 text-sm font-semibold text-white hover:bg-[#163d6e] disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  {saving ? 'Saving...' : 'Save Authorization'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deletingInvite}
        title="Remove User Authorization"
        description={
          deletingInvite
            ? `Remove pre-authorization for ${deletingInvite.email}?`
            : ''
        }
        confirmLabel="Remove"
        onConfirm={() => void handleDeleteInvite()}
        onCancel={() => setDeletingInvite(null)}
      />

      <ConfirmDialog
        open={!!deletingUser}
        title="Delete Campus Account Record"
        description={
          deletingUser
            ? `Remove ${deletingUser.displayName} (${deletingUser.email}) from Registered Campus Accounts?`
            : ''
        }
        confirmLabel="Delete Account"
        variant="danger"
        busy={deletingBusy}
        onConfirm={() => void handleDeleteUser()}
        onCancel={() => setDeletingUser(null)}
      />
    </div>
  );
};
