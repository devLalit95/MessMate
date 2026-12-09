import { create } from 'zustand';

export const useAuthStore = create((set) => ({
  user: null,
  isLoggingOut: false,
  setUser: (user) => set({ user }),
  clearUser: () => set({ user: null, isLoggingOut: false }),
  setLoggingOut: (isLoggingOut) => set({ isLoggingOut }),
}));
