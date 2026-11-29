import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { QuestionStatus } from "@/lib/validations/question";

interface WorkspaceState {
  activeQuestionId: string | null;
  activeTab: "notes" | "lmr" | "formula";
  isSnipMode: boolean;
  zoomLevel: number;
}

const initialState: WorkspaceState = {
  activeQuestionId: null,
  activeTab: "notes",
  isSnipMode: false,
  zoomLevel: 110,
};

export const workspaceSlice = createSlice({
  name: "workspace",
  initialState,
  reducers: {
    setActiveQuestionId: (state, action: PayloadAction<string | null>) => {
      state.activeQuestionId = action.payload;
    },
    setActiveTab: (
      state,
      action: PayloadAction<"notes" | "lmr" | "formula">
    ) => {
      state.activeTab = action.payload;
    },
    setSnipMode: (state, action: PayloadAction<boolean>) => {
      state.isSnipMode = action.payload;
    },
    toggleSnipMode: (state) => {
      state.isSnipMode = !state.isSnipMode;
    },
    setZoomLevel: (state, action: PayloadAction<number>) => {
      state.zoomLevel = action.payload;
    },
    zoomIn: (state) => {
      state.zoomLevel = Math.min(200, state.zoomLevel + 15);
    },
    zoomOut: (state) => {
      state.zoomLevel = Math.max(60, state.zoomLevel - 15);
    },
    resetWorkspace: () => initialState,
  },
});

export const {
  setActiveQuestionId,
  setActiveTab,
  setSnipMode,
  toggleSnipMode,
  setZoomLevel,
  zoomIn,
  zoomOut,
  resetWorkspace,
} = workspaceSlice.actions;

export default workspaceSlice.reducer;
