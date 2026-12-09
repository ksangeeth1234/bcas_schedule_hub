import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, googleProvider } from '../firebase/client';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import type { UserInvite, UserProfile, UserRole } from '../types';
import {
  BLUEPRINT_CONSTRAINTS,
  BOOTSTRAPPED_ADMIN_EMAILS,
  BOOTSTRAPPED_USER_EMAIL,
  clampString,
  normalizeEmailToDocId,
} from '../validation/constraints';

interface AuthPermissions {
  isAdmin: boolean;
  canEditRecords: boolean;
  canDeleteRecords: boolean;
  canDeleteLateArrivals: boolean;
  canGenerateReports: boolean;
  canManageUsers: boolean;
  canAccessBackup: boolean;
  canViewAuditLogs: boolean;
  canManageSettings: boolean;
}

interface AuthContextValue {
  firebaseUser: User | null;
  userProfile: UserProfile | null;
  authReady: boolean;
  loadingProfile: boolean;
  authError: string | null;
  emailProviderNotEnabled: boolean;
  permissions: AuthPermissions;
  signInWithEmailPassword: (email: string, password: string) => Promise<void>;
  registerWithEmailPassword: (email: string, password: string, displayName?: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const DEFAULT_PERMISSIONS: AuthPermissions = {
  isAdmin: false,
  canEditRecords: false,
  canDeleteRecords: false,
  canDeleteLateArrivals: false,
  canGenerateReports: false,
  canManageUsers: false,
  canAccessBackup: false,
  canViewAuditLogs: false,
  canManageSettings: false,
};

function computePermissions(profile: UserProfile | null): AuthPermissions {
  if (!profile || !profile.active || profile.role === 'pending') {
    return DEFAULT_PERMISSIONS;
  }
  const isAdmin = profile.role === 'admin';
  const isDataManager = profile.role === 'data_manager';
  const isEditOnly = profile.role === 'edit_only';

  return {
    isAdmin,
    canEditRecords: isAdmin || isDataManager || isEditOnly,
    canDeleteRecords: isAdmin || isDataManager,
    canDeleteLateArrivals: isAdmin || isDataManager || isEditOnly,
    canGenerateReports: isAdmin || (isDataManager && profile.canGenerateReports),
    canManageUsers: isAdmin,
    canAccessBackup: isAdmin,
    canViewAuditLogs: isAdmin,
    canManageSettings: isAdmin,
  };
}

function getFirebaseAuthErrorCode(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return String((error as { code?: unknown }).code || '');
  }
  return '';
}

function formatFriendlyAuthError(error: unknown): string {
  const code = getFirebaseAuthErrorCode(error);
  switch (code) {
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
    case 'auth/configuration-not-found':
      return 'Email/Password sign-in is not yet enabled in Firebase Authentication Console. Please enable Email/Password under Authentication -> Sign-in method.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please verify your campus credentials.';
    case 'auth/email-already-in-use':
      return 'An account already exists for this email. Try signing in with your password.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid campus email address.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a moment and try again.';
    default:
      return error instanceof Error ? error.message : 'Authentication failed.';
  }
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [emailProviderNotEnabled, setEmailProviderNotEnabled] = useState(false);

  useEffect(() => {
    let unsubscribeProfile: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = null;
      }

      setFirebaseUser(user);
      setAuthError(null);

      if (!user) {
        setUserProfile(null);
        setLoadingProfile(false);
        setAuthReady(true);
        return;
      }

      setLoadingProfile(true);
      try {
        const userRef = doc(db, 'users', user.uid);
        let existingSnap = await getDoc(userRef);

        const userEmail = (user.email || '').trim().toLowerCase();
        const isBootstrappedAdmin = BOOTSTRAPPED_ADMIN_EMAILS.includes(userEmail);
        const isBootstrappedUser = userEmail === BOOTSTRAPPED_USER_EMAIL;

        if (!existingSnap.exists()) {
          let assignedRole: UserRole = 'pending';
          let canGenerateReports = false;
          let active = false;
          let inviteDisplayName = '';

          if (isBootstrappedAdmin) {
            assignedRole = 'admin';
            canGenerateReports = true;
            active = true;
          } else if (userEmail) {
            const inviteId = normalizeEmailToDocId(userEmail);
            try {
              const inviteSnap = await getDoc(doc(db, 'user_invites', inviteId));
              if (inviteSnap.exists()) {
                const inviteData = inviteSnap.data() as UserInvite;
                inviteDisplayName = inviteData.displayName || '';
                if (inviteData.active) {
                  assignedRole = inviteData.role;
                  canGenerateReports = inviteData.canGenerateReports;
                  active = true;
                }
              } else if (isBootstrappedUser) {
                assignedRole = 'edit_only';
                canGenerateReports = false;
                active = true;
              }
            } catch (inviteErr) {
              console.warn('Invite lookup skipped or failed:', inviteErr);
              if (isBootstrappedUser) {
                assignedRole = 'edit_only';
                canGenerateReports = false;
                active = true;
              }
            }
          }

          const fallbackName = isBootstrappedAdmin
            ? 'Campus Administrator'
            : isBootstrappedUser
            ? 'Campus Staff User'
            : userEmail.split('@')[0] || 'BCAS Staff';

          const newProfile: Record<string, unknown> = {
            uid: user.uid,
            email: clampString(
              userEmail || `${user.uid}@bcas.lk`,
              BLUEPRINT_CONSTRAINTS.email.maxLength
            ),
            displayName: clampString(
              user.displayName || inviteDisplayName || fallbackName,
              BLUEPRINT_CONSTRAINTS.displayName.maxLength
            ),
            role: assignedRole,
            canGenerateReports,
            active,
            createdBy: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (user.photoURL) {
            newProfile.photoURL = clampString(user.photoURL, 500);
          }

          try {
            await setDoc(userRef, newProfile);
            existingSnap = await getDoc(userRef);
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}`);
          }
        } else if (isBootstrappedAdmin) {
          const current = existingSnap.data() as UserProfile;
          if (current.role !== 'admin' || !current.active || !current.canGenerateReports) {
            await updateDoc(userRef, {
              role: 'admin',
              canGenerateReports: true,
              active: true,
              updatedAt: serverTimestamp(),
            });
          }
        }

        unsubscribeProfile = onSnapshot(
          userRef,
          (snap) => {
            if (snap.exists()) {
              setUserProfile(snap.data() as UserProfile);
            } else {
              setUserProfile(null);
            }
            setLoadingProfile(false);
            setAuthReady(true);
          },
          (error) => {
            handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
          }
        );
      } catch (error) {
        setAuthError(
          error instanceof Error ? error.message : 'Authentication initialization failed.'
        );
        setLoadingProfile(false);
        setAuthReady(true);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeProfile) unsubscribeProfile();
    };
  }, []);

  const signInWithEmailPassword = async (email: string, password: string) => {
    setAuthError(null);
    setEmailProviderNotEnabled(false);
    const cleanEmail = email.trim().toLowerCase();

    try {
      await signInWithEmailAndPassword(auth, cleanEmail, password);
    } catch (error) {
      const code = getFirebaseAuthErrorCode(error);
      if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
        setEmailProviderNotEnabled(true);
        const msg = formatFriendlyAuthError(error);
        setAuthError(msg);
        throw new Error(msg);
      }

      const isBootstrapPortalEmail =
        cleanEmail === 'admin@bcas.lk' || cleanEmail === BOOTSTRAPPED_USER_EMAIL;

      if (
        isBootstrapPortalEmail &&
        (code === 'auth/user-not-found' || code === 'auth/invalid-credential')
      ) {
        try {
          const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
          await updateProfile(cred.user, {
            displayName:
              cleanEmail === 'admin@bcas.lk' ? 'Campus Administrator' : 'Campus Staff User',
          });
          return;
        } catch (createError) {
          const createCode = getFirebaseAuthErrorCode(createError);
          if (
            createCode === 'auth/operation-not-allowed' ||
            createCode === 'auth/configuration-not-found'
          ) {
            setEmailProviderNotEnabled(true);
            const msg = formatFriendlyAuthError(createError);
            setAuthError(msg);
            throw new Error(msg);
          }
          if (createCode === 'auth/email-already-in-use') {
            const msg = 'Invalid email or password. Please verify your campus credentials.';
            setAuthError(msg);
            throw new Error(msg);
          }
          const msg = formatFriendlyAuthError(createError);
          setAuthError(msg);
          throw new Error(msg);
        }
      }

      const msg = formatFriendlyAuthError(error);
      setAuthError(msg);
      throw new Error(msg);
    }
  };

  const registerWithEmailPassword = async (
    email: string,
    password: string,
    displayName?: string
  ) => {
    setAuthError(null);
    setEmailProviderNotEnabled(false);
    const cleanEmail = email.trim().toLowerCase();

    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      if (displayName && displayName.trim().length > 0) {
        await updateProfile(cred.user, { displayName: displayName.trim() });
      }
    } catch (error) {
      const code = getFirebaseAuthErrorCode(error);
      if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
        setEmailProviderNotEnabled(true);
      }
      const msg = formatFriendlyAuthError(error);
      setAuthError(msg);
      throw new Error(msg);
    }
  };

  const signInWithGoogle = async () => {
    setAuthError(null);
    setEmailProviderNotEnabled(false);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Google sign-in failed.';
      setAuthError(msg);
      throw error;
    }
  };

  const signOut = async () => {
    setAuthError(null);
    await firebaseSignOut(auth);
  };

  const permissions = computePermissions(userProfile);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        userProfile,
        authReady,
        loadingProfile,
        authError,
        emailProviderNotEnabled,
        permissions,
        signInWithEmailPassword,
        registerWithEmailPassword,
        signInWithGoogle,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
