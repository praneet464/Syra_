import { useSyncExternalStore } from "react";
import { staffHubService, type StaffHubState } from "./staffhub-service";

export function useStaffHub() {
  const state: StaffHubState = useSyncExternalStore(
    (callback) => staffHubService.subscribe(callback),
    () => staffHubService.getState(),
    () => staffHubService.getState(),
  );

  const defaultUser = {
    id: "usr-admin",
    name: "Admin User",
    email: "admin@staffhub.enterprise",
    role: "admin" as const,
    points: 2500,
    department: "Administration & Leadership",
    designation: "System Administrator",
  };

  const currentUser =
    (state.users && state.users.find((u) => u.id === state.currentUserId)) ||
    (state.users && state.users[0]) ||
    defaultUser;
  const isAdmin = currentUser?.role === "admin";
  const isManager = currentUser?.role === "manager";
  const canManageTasks = isAdmin || isManager;

  return {
    ...state,
    currentUser,
    isAdmin,
    isManager,
    canManageTasks,
    // Service actions
    setCurrentUser: (userId: string) => staffHubService.setCurrentUser(userId),
    createTask: staffHubService.createTask.bind(staffHubService),
    updateTask: staffHubService.updateTask.bind(staffHubService),
    deleteTask: staffHubService.deleteTask.bind(staffHubService),
    createGoal: staffHubService.createGoal.bind(staffHubService),
    updateGoal: staffHubService.updateGoal.bind(staffHubService),
    deleteGoal: staffHubService.deleteGoal.bind(staffHubService),
    createLink: staffHubService.createLink.bind(staffHubService),
    updateLink: staffHubService.updateLink.bind(staffHubService),
    deleteLink: staffHubService.deleteLink.bind(staffHubService),
    redeemReward: staffHubService.redeemReward.bind(staffHubService),
    createReward: staffHubService.createReward.bind(staffHubService),
    updateReward: staffHubService.updateReward.bind(staffHubService),
    deleteReward: staffHubService.deleteReward.bind(staffHubService),
    updateRedemptionStatus: staffHubService.updateRedemptionStatus.bind(staffHubService),
    setMonthlyRedeemCode: staffHubService.setMonthlyRedeemCode.bind(staffHubService),
    resetToSeed: staffHubService.resetToSeed.bind(staffHubService),
  };
}
