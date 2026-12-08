import { createSlice } from "@reduxjs/toolkit";

export type UiState = {
  /** The session ended while the admin was working: ReauthDialog is open over the current page. */
  reauthRequired: boolean;
};

const initialState: UiState = { reauthRequired: false };

export const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    reauthRequired: (state) => {
      state.reauthRequired = true;
    },
    reauthCompleted: (state) => {
      state.reauthRequired = false;
    },
  },
});

export const { reauthRequired, reauthCompleted } = uiSlice.actions;
