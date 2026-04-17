"use client";

import { createContext, useContext, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { COMPANY_KEY, REMEMBER_KEY, TOKEN_KEY, USER_KEY } from "@/lib/api";
import { AuthCompany, AuthUser, LoginResponse } from "@/lib/types";

type AuthContextValue = {
  token: string | null;
  user: AuthUser | null;
  company: AuthCompany | null;
  isAuthed: boolean;
  isReady: boolean;
  loginSuccess: (payload: LoginResponse, rememberMe: boolean) => void;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
const authListeners = new Set<() => void>();

type AuthSnapshot = {
  token: string | null;
  user: AuthUser | null;
  company: AuthCompany | null;
  isReady: boolean;
};

const serverAuthSnapshot: AuthSnapshot = {
  token: null,
  user: null,
  company: null,
  isReady: false,
};

let clientAuthSnapshot: AuthSnapshot = serverAuthSnapshot;

function getStoredValue(key: string) {
  return window.localStorage.getItem(key) || window.sessionStorage.getItem(key);
}

function parseStoredJson<T>(key: string) {
  const value = getStoredValue(key);
  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

function setStorage(rememberMe: boolean, key: string, value: string) {
  const longStore = window.localStorage;
  const shortStore = window.sessionStorage;
  if (rememberMe) {
    shortStore.removeItem(key);
    longStore.setItem(key, value);
  } else {
    longStore.removeItem(key);
    shortStore.setItem(key, value);
  }
}

function clearStorage() {
  [TOKEN_KEY, USER_KEY, COMPANY_KEY, REMEMBER_KEY].forEach((key) => {
    window.localStorage.removeItem(key);
    window.sessionStorage.removeItem(key);
  });
}

function emitAuthChange() {
  authListeners.forEach((listener) => listener());
}

function subscribeToAuth(listener: () => void) {
  authListeners.add(listener);

  if (typeof window !== "undefined") {
    window.addEventListener("storage", listener);
  }

  return () => {
    authListeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", listener);
    }
  };
}

function getServerAuthSnapshot(): AuthSnapshot {
  return serverAuthSnapshot;
}

function getClientAuthSnapshot(): AuthSnapshot {
  if (typeof window === "undefined") {
    return getServerAuthSnapshot();
  }

  const token = getStoredValue(TOKEN_KEY);
  if (!token) {
    const nextSnapshot = {
      token: null,
      user: null,
      company: null,
      isReady: true,
    };

    if (
      clientAuthSnapshot.token === nextSnapshot.token &&
      clientAuthSnapshot.user === nextSnapshot.user &&
      clientAuthSnapshot.company === nextSnapshot.company &&
      clientAuthSnapshot.isReady === nextSnapshot.isReady
    ) {
      return clientAuthSnapshot;
    }

    clientAuthSnapshot = nextSnapshot;
    return clientAuthSnapshot;
  }

  const nextSnapshot = {
    token,
    user: parseStoredJson<AuthUser>(USER_KEY),
    company: parseStoredJson<AuthCompany>(COMPANY_KEY),
    isReady: true,
  };

  if (
    clientAuthSnapshot.token === nextSnapshot.token &&
    JSON.stringify(clientAuthSnapshot.user) === JSON.stringify(nextSnapshot.user) &&
    JSON.stringify(clientAuthSnapshot.company) === JSON.stringify(nextSnapshot.company) &&
    clientAuthSnapshot.isReady === nextSnapshot.isReady
  ) {
    return clientAuthSnapshot;
  }

  clientAuthSnapshot = nextSnapshot;
  return clientAuthSnapshot;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { token, user, company, isReady } = useSyncExternalStore(
    subscribeToAuth,
    getClientAuthSnapshot,
    getServerAuthSnapshot,
  );
  const router = useRouter();

  const loginSuccess = (payload: LoginResponse, rememberMe: boolean) => {
    setStorage(rememberMe, TOKEN_KEY, payload.token);
    setStorage(rememberMe, USER_KEY, JSON.stringify(payload.user));
    setStorage(rememberMe, COMPANY_KEY, JSON.stringify(payload.company));
    setStorage(rememberMe, REMEMBER_KEY, String(rememberMe));
    emitAuthChange();
  };

  const logout = () => {
    clearStorage();
    emitAuthChange();
    router.replace("/login");
  };

  const value = {
    token,
    user,
    company,
    isAuthed: Boolean(token),
    isReady,
    loginSuccess,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
