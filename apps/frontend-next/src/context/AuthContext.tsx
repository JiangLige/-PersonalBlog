'use client';

import React, { createContext, useContext, useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { getCurrentUser, getUserData } from "@/lib/firebase-auth";
import type { UserData } from "@/lib/firebase-auth";

interface AuthContextType {
  user: User | null;
  userData: UserData | null;
  loading: boolean;
  signOut: () => Promise<void>;
  refreshUserData: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const getStoredUserData = (): UserData | null => {
  try {
    const storedUser = typeof window !== 'undefined' ? localStorage.getItem("user") : null;
    if (!storedUser) return null;

    const parsed = JSON.parse(storedUser) as Record<string, unknown>;
    const displayName =
      (typeof parsed.displayName === "string" && parsed.displayName) ||
      (typeof parsed.username === "string" && parsed.username) ||
      (typeof parsed.name === "string" && parsed.name) ||
      null;
    const photoURL =
      (typeof parsed.photoURL === "string" && parsed.photoURL) ||
      (typeof parsed.avatar === "string" && parsed.avatar) ||
      null;
    const email = typeof parsed.email === "string" ? parsed.email : null;
    const uid =
      (typeof parsed.uid === "string" && parsed.uid) ||
      (typeof parsed.id === "string" && parsed.id) ||
      email ||
      "local-user";

    return {
      uid,
      email,
      displayName,
      photoURL,
      role: parsed.isAdmin ? "admin" : "user",
    };
  } catch (error) {
    console.error("Failed to parse local user data:", error);
    return null;
  }
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [userData, setUserData] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initAuth = async () => {
      try {
        const currentUser = await getCurrentUser();
        setUser(currentUser);
        if (currentUser) {
          const data = await getUserData(currentUser.uid);
          setUserData(data);
        } else {
          setUserData(getStoredUserData());
        }
      } catch (error) {
        console.error("Auth initialization error:", error);
        setUserData(getStoredUserData());
      } finally {
        setLoading(false);
      }
    };

    initAuth();
  }, []);

  const refreshUserData = async () => {
    if (user) {
      const data = await getUserData(user.uid);
      setUserData(data);
      return;
    }

    setUserData(getStoredUserData());
  };

  const signOut = async () => {
    if (user) {
      const { signOut: firebaseSignOut } = await import("@/lib/firebase-auth");
      await firebaseSignOut();
    }
    setUser(null);
    setUserData(null);
  };

  return (
    <AuthContext.Provider value={{ user, userData, loading, signOut, refreshUserData }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
