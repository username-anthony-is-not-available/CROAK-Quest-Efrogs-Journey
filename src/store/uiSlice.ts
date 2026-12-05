import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';

// Notification toast state, previously held in App's local useState.
// Only one toast is shown at a time; showing a new one replaces the old.
export type ToastType = 'info' | 'error' | 'success';

export interface NotificationToast {
    type: ToastType;
    message: string;
}

export interface UiState {
    toast: NotificationToast | null;
}

const initialState: UiState = {
    toast: null,
};

const uiSlice = createSlice({
    name: 'ui',
    initialState,
    reducers: {
        showToast(state, action: PayloadAction<NotificationToast>) {
            state.toast = action.payload;
        },
        clearToast(state) {
            state.toast = null;
        },
    },
});

export const { showToast, clearToast } = uiSlice.actions;
export default uiSlice.reducer;
