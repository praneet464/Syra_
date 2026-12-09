import React, { createContext, useContext, useState, useEffect } from "react";

export interface UserProfile {
  name: string;
  email: string;
  department: string;
  phone: string;
  sid: string;
}

const DEFAULT_PROFILE: UserProfile = {
  name: "Guest",
  email: "",
  department: "Engineering",
  phone: "",
  sid: "",
};

interface RewardsContextType {
  coins: number;
  setCoins: React.Dispatch<React.SetStateAction<number>>;
  addCoins: (amount: number) => void;
  resetCoins: () => void;
  profile: UserProfile;
  updateProfile: (updated: Partial<UserProfile>) => void;
  firstName: string;
  initials: string;
}

const RewardsContext = createContext<RewardsContextType | undefined>(undefined);

const COINS_STORAGE_KEY = "staffhub_rewards_coins_v1";
const PROFILE_STORAGE_KEY = "staffhub_rewards_profile_v1";

export function CoinsProvider({ children }: { children: React.ReactNode }) {
  const [coins, setCoins] = useState<number>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem(COINS_STORAGE_KEY);
        if (saved !== null) {
          const parsed = Number(saved);
          if (!isNaN(parsed)) return parsed;
        }
      } catch {
        // Fallback
      }
    }
    return 0;
  });

  const [profile, setProfile] = useState<UserProfile>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem(PROFILE_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          return { ...DEFAULT_PROFILE, ...parsed };
        }
      } catch {
        // Fallback
      }
    }
    return DEFAULT_PROFILE;
  });

  useEffect(() => {
    try {
      localStorage.setItem(COINS_STORAGE_KEY, String(coins));
    } catch {
      // ignore
    }
  }, [coins]);

  useEffect(() => {
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // ignore
    }
  }, [profile]);

  const addCoins = (amount: number) => {
    setCoins((prev) => Math.max(0, prev + amount));
  };

  const resetCoins = () => {
    setCoins(0);
  };

  const updateProfile = (updated: Partial<UserProfile>) => {
    setProfile((prev) => ({
      ...prev,
      ...updated,
      sid: DEFAULT_PROFILE.sid, // S.ID is read-only
    }));
  };

  const firstName = profile.name.trim().split(" ")[0] || "User";

  const initials =
    profile.name
      .trim()
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0])
      .join("")
      .toUpperCase() || "U";

  return (
    <RewardsContext.Provider
      value={{
        coins,
        setCoins,
        addCoins,
        resetCoins,
        profile,
        updateProfile,
        firstName,
        initials,
      }}
    >
      {children}
    </RewardsContext.Provider>
  );
}

export function useCoins() {
  const context = useContext(RewardsContext);
  if (!context) {
    return {
      coins: 0,
      setCoins: () => {},
      addCoins: () => {},
      resetCoins: () => {},
      profile: DEFAULT_PROFILE,
      updateProfile: () => {},
      firstName: "Guest",
      initials: "G",
    };
  }
  return context;
}
