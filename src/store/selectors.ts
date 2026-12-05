import type { RootState } from './index';

// The Play Now button and the bet-amount input share one lock rule:
// disabled unless the wallet is connected and no game or transaction
// is in progress. Centralised here so the rule cannot drift between
// the two controls (see test/AppUI.test.ts for the same rule).
export const selectIsFormDisabled = (state: RootState): boolean =>
    !state.wallet.isConnected || state.bet.isGameInProgress || state.bet.isTxProcessing;
