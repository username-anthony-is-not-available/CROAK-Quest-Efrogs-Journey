import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';

// Wallet connection state, previously held in App's local useState.
// efrogsNFTBodyBase is the Efrogs NFT "body base" trait of the connected
// wallet, used to pick the frog skin when the Game scene starts.
export interface WalletState {
    isConnected: boolean;
    efrogsNFTBodyBase: string;
}

const initialState: WalletState = {
    isConnected: false,
    efrogsNFTBodyBase: '',
};

const walletSlice = createSlice({
    name: 'wallet',
    initialState,
    reducers: {
        // Payload is the Efrogs NFT body base fetched after connecting.
        walletConnected(state, action: PayloadAction<string>) {
            state.isConnected = true;
            state.efrogsNFTBodyBase = action.payload;
        },
        walletDisconnected(state) {
            state.isConnected = false;
            state.efrogsNFTBodyBase = '';
        },
    },
});

export const { walletConnected, walletDisconnected } = walletSlice.actions;
export default walletSlice.reducer;
