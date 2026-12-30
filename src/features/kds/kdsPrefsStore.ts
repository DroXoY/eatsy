import { create } from "zustand";
import { persist } from "zustand/middleware";

interface KdsPrefsState {
  soundEnabled: boolean;
  toggleSound: () => void;
  setSoundEnabled: (enabled: boolean) => void;
}

export const useKdsPrefsStore = create<KdsPrefsState>()(
  persist(
    (set) => ({
      soundEnabled: true,
      toggleSound: () => set((state) => ({ soundEnabled: !state.soundEnabled })),
      setSoundEnabled: (enabled) => set({ soundEnabled: enabled }),
    }),
    {
      name: "eatsy-kds-prefs-v1",
    },
  ),
);
