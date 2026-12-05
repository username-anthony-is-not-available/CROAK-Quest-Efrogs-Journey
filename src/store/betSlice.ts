import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';

// Betting / game-flow state, previously held in App's local useState.
// betAmount stays a string because the input is a free-text $CROAK amount
// that is only parsed (parseInt) when the player presses Play Now.
export interface BetState {
    betAmount: string;
    isGameInProgress: boolean;
    isTxProcessing: boolean;
    validationMessage: string;
}

const initialState: BetState = {
    betAmount: '',
    isGameInProgress: false,
    isTxProcessing: false,
    validationMessage: '',
};

const betSlice = createSlice({
    name: 'bet',
    initialState,
    reducers: {
        setBetAmount(state, action: PayloadAction<string>) {
            state.betAmount = action.payload;
        },
        clearBetAmount(state) {
            state.betAmount = '';
        },
        setGameInProgress(state, action: PayloadAction<boolean>) {
            state.isGameInProgress = action.payload;
        },
        setTxProcessing(state, action: PayloadAction<boolean>) {
            state.isTxProcessing = action.payload;
        },
        setValidationMessage(state, action: PayloadAction<string>) {
            state.validationMessage = action.payload;
        },
    },
});

export const {
    setBetAmount,
    clearBetAmount,
    setGameInProgress,
    setTxProcessing,
    setValidationMessage,
} = betSlice.actions;
export default betSlice.reducer;
