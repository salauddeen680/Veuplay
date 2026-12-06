"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  updateProfile,
  sendPasswordResetEmail,
} from "firebase/auth";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  onSnapshot,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db, googleProvider, isFirebaseConfigured } from "./firebase";
import { showToast } from "./showToast";

const AuthContext = createContext(null);

function generateSessionId() {
  return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

async function checkAdminAccess(fbUser) {
  try {
    const idToken = await fbUser.getIdToken();
    const response = await fetch("/api/auth/check-admin", {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!response.ok) return false;
    const data = await response.json();
    return data.isAdmin === true;
  } catch {
    return false;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  const subscribeToDeviceLock = useCallback((uid, localSessionId) => {
    if (!db) return () => {};
    const userRef = doc(db, "users", uid);
    return onSnapshot(
      userRef,
      (snap) => {
        if (!snap.exists()) return;
        const activeSessionId = snap.data().activeSessionId;
        if (activeSessionId && localSessionId && activeSessionId !== localSessionId) {
          showToast({
            title: "Session Ended",
            description: "Logged out because your account was opened on another device.",
            variant: "destructive",
          });
          if (auth) signOut(auth);
          localStorage.removeItem("veuplay_session_id");
        }
      },
      (err) => console.warn("Device lock snapshot error:", err.message)
    );
  }, []);

  const ensureUserDoc = useCallback(async (fbUser) => {
    if (!db) return null;
    const userRef = doc(db, "users", fbUser.uid);
    const snap = await getDoc(userRef);

    if (!snap.exists()) {
      const newSessionId = generateSessionId();
      const profile = {
        uid: fbUser.uid,
        email: fbUser.email || "",
        name: fbUser.displayName || fbUser.email?.split("@")[0] || "Viewer",
        photoURL: fbUser.photoURL || "",
        role: "user",
        activeSessionId: newSessionId,
        createdAt: serverTimestamp(),
      };
      await setDoc(userRef, profile);
      localStorage.setItem("veuplay_session_id", newSessionId);
      return profile;
    }

    const existing = snap.data();
    const claimSessionId = generateSessionId();
    await updateDoc(userRef, { activeSessionId: claimSessionId });
    localStorage.setItem("veuplay_session_id", claimSessionId);
    return { ...existing, activeSessionId: claimSessionId };
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setLoading(false);
      return;
    }

    let unsubSnapshot = null;
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setUserProfile(null);
        setIsAdmin(false);
        if (unsubSnapshot) unsubSnapshot();
        unsubSnapshot = null;
        setLoading(false);
        return;
      }

      try {
        const profile = await ensureUserDoc(fbUser);
        const adminAccess = await checkAdminAccess(fbUser);
        const localSessionId = localStorage.getItem("veuplay_session_id");
        setUser(fbUser);
        setUserProfile(profile);
        setIsAdmin(adminAccess);
        if (unsubSnapshot) unsubSnapshot();
        unsubSnapshot = subscribeToDeviceLock(fbUser.uid, localSessionId);
      } catch (err) {
        console.warn("Auth bootstrap error:", err.message);
        setUser(fbUser);
        setUserProfile(null);
        setIsAdmin(false);
      } finally {
        setLoading(false);
      }
    });

    return () => {
      unsub();
      if (unsubSnapshot) unsubSnapshot();
    };
  }, [ensureUserDoc, subscribeToDeviceLock]);

  const loginWithEmail = useCallback(async (email, password) => {
    if (!isFirebaseConfigured || !auth) throw new Error("Authentication is not configured");
    const cred = await signInWithEmailAndPassword(auth, email, password);
    return cred.user;
  }, []);

  const signupWithEmail = useCallback(async (email, password, name) => {
    if (!isFirebaseConfigured || !auth) throw new Error("Authentication is not configured");
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    if (name) await updateProfile(cred.user, { displayName: name });
    return cred.user;
  }, []);

  const loginWithGoogle = useCallback(async () => {
    if (!isFirebaseConfigured || !auth) throw new Error("Authentication is not configured");
    const cred = await signInWithPopup(auth, googleProvider);
    return cred.user;
  }, []);

  const resetPassword = useCallback(async (email) => {
    if (!isFirebaseConfigured || !auth) throw new Error("Authentication is not configured");
    await sendPasswordResetEmail(auth, email);
  }, []);

  const logout = useCallback(async () => {
    if (!isFirebaseConfigured || !auth) return;
    await signOut(auth);
    localStorage.removeItem("veuplay_session_id");
    setIsAdmin(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile,
        loading,
        isAdmin,
        loginWithEmail,
        signupWithEmail,
        loginWithGoogle,
        resetPassword,
        logout,
        isFirebaseConfigured,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
