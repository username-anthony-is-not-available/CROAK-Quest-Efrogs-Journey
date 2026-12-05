import { configureStore } from '@reduxjs/toolkit';
import walletReducer from './walletSlice.ts';
import betReducer from './betSlice.ts';
import uiReducer from './uiSlice.ts';

// Single Redux store for the app (issue #52). Phaser keeps its own
// internal game state; this store owns the React UI state that used to
// live as scattered useState hooks in App: wallet, betting flow, toasts.
export const store = configureStore({
    reducer: {
        wallet: walletReducer,
        bet: betReducer,
        ui: uiReducer,
    },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
