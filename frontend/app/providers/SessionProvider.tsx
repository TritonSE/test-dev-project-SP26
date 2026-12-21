"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import SessionStatusModal from "./SessionStatusModal";

type SessionMember = {
  _id: string;
  name: string;
  team: string;
  isPVP: boolean;
  photoUrl: string | null;
};

type SessionContextValue = {
  member: SessionMember | null;
  isLoading: boolean;
  error: string | null;
  setMember: (member: SessionMember | null) => void;
};

type SessionMemberResponse = {
  success: boolean;
  member: SessionMember;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();
  const [member, setMember] = useState<SessionMember | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const initialLoadStarted = useRef(false);

  const loadMember = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/config/session-member", {
        credentials: "include",
      });

      if (response.status === 401) {
        setMember(null);
        return;
      }

      if (!response.ok) {
        throw new Error(`Session lookup failed with status ${response.status}`);
      }

      const data = (await response.json()) as SessionMemberResponse;
      if (
        !data.success ||
        !data.member?._id ||
        !data.member.name ||
        !data.member.team ||
        typeof data.member.isPVP !== "boolean" ||
        (data.member.photoUrl !== null && typeof data.member.photoUrl !== "string")
      ) {
        throw new Error("Session lookup returned an invalid member");
      }

      setMember(data.member);
    } catch (loadError) {
      console.error("Unable to load session member:", loadError);
      setError("We couldn't load your session. Check your connection and try again.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (pathname === "/session-preview") return;
    if (initialLoadStarted.current) return;
    initialLoadStarted.current = true;
    void loadMember();
  }, [loadMember, pathname]);

  const contextValue = useMemo(
    () => ({ member, isLoading, error, setMember }),
    [member, isLoading, error],
  );

  return (
    <SessionContext.Provider value={contextValue}>
      {children}
      {(isLoading || error) && pathname !== "/session-preview" && (
        <SessionStatusModal
          error={error ?? undefined}
          onRetry={() => void loadMember()}
          status={isLoading ? "loading" : "error"}
        />
      )}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const context = useContext(SessionContext);

  if (!context) {
    throw new Error("useSession must be used within a SessionProvider");
  }

  return context;
}
