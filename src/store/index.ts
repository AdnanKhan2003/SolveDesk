import { configureStore } from "@reduxjs/toolkit";
import workspaceReducer from "./slices/workspace-slice";

export const store = configureStore({
  reducer: {
    workspace: workspaceReducer,
  },
  devTools: process.env.NODE_ENV !== "production",
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
