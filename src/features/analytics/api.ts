import type { Analytics, Dashboard } from "@/lib/types";
import { baseApi } from "@/store/base-api";

export const analyticsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getDashboard: build.query<Dashboard, void>({
      query: () => "/admin/dashboard",
      providesTags: ["Dashboard"],
    }),
    /** `from` and `to` are India days, both included. */
    getAnalytics: build.query<Analytics, { from: string; to: string }>({
      query: (range) => ({ url: "/admin/analytics", params: range }),
      // Whatever changes stock changes these.
      providesTags: ["Dashboard", "Ledger"],
    }),
  }),
});

export const { useGetDashboardQuery, useGetAnalyticsQuery } = analyticsApi;
