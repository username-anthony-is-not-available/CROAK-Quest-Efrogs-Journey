import chai from "chai";
import { configureStore } from "@reduxjs/toolkit";
import { store } from "../src/store/index.ts";
import walletReducer, { walletConnected, walletDisconnected } from "../src/store/walletSlice.ts";
import betReducer, {
    setBetAmount,
    clearBetAmount,
    setGameInProgress,
    setTxProcessing,
    setValidationMessage,
} from "../src/store/betSlice.ts";
import uiReducer, { showToast, clearToast } from "../src/store/uiSlice.ts";
import { selectIsFormDisabled } from "../src/store/selectors.ts";

const { expect } = chai;

// A fresh store per test so tests never share state through the singleton.
function createTestStore() {
    return configureStore({
        reducer: {
            wallet: walletReducer,
            bet: betReducer,
            ui: uiReducer,
        },
    });
}

describe("Redux store (#52)", function () {
    it("starts with the same initial UI state App previously held in useState", function () {
        const testStore = createTestStore();
        const state = testStore.getState();

        expect(state.wallet.isConnected).to.be.false;
        expect(state.wallet.efrogsNFTBodyBase).to.equal("");
        expect(state.bet.betAmount).to.equal("");
        expect(state.bet.isGameInProgress).to.be.false;
        expect(state.bet.isTxProcessing).to.be.false;
        expect(state.bet.validationMessage).to.equal("");
        expect(state.ui.toast).to.be.null;
    });

    it("walletConnected marks the wallet connected and stores the Efrogs body base", function () {
        const testStore = createTestStore();

        testStore.dispatch(walletConnected("green"));

        expect(testStore.getState().wallet.isConnected).to.be.true;
        expect(testStore.getState().wallet.efrogsNFTBodyBase).to.equal("green");
    });

    it("walletDisconnected clears the connection and the body base", function () {
        const testStore = createTestStore();
        testStore.dispatch(walletConnected("green"));

        testStore.dispatch(walletDisconnected());

        expect(testStore.getState().wallet.isConnected).to.be.false;
        expect(testStore.getState().wallet.efrogsNFTBodyBase).to.equal("");
    });

    it("bet slice tracks the amount, progress flags and validation message", function () {
        const testStore = createTestStore();

        testStore.dispatch(setBetAmount("250"));
        expect(testStore.getState().bet.betAmount).to.equal("250");

        testStore.dispatch(setValidationMessage("Please enter an amount greater than 0 to play."));
        expect(testStore.getState().bet.validationMessage).to.equal(
            "Please enter an amount greater than 0 to play."
        );

        testStore.dispatch(setGameInProgress(true));
        testStore.dispatch(setTxProcessing(true));
        expect(testStore.getState().bet.isGameInProgress).to.be.true;
        expect(testStore.getState().bet.isTxProcessing).to.be.true;

        testStore.dispatch(clearBetAmount());
        expect(testStore.getState().bet.betAmount).to.equal("");
        testStore.dispatch(setValidationMessage(""));
        expect(testStore.getState().bet.validationMessage).to.equal("");
    });

    it("ui slice shows one toast at a time and clears it", function () {
        const testStore = createTestStore();

        testStore.dispatch(showToast({ type: "error", message: "Failed to connect wallet." }));
        expect(testStore.getState().ui.toast).to.deep.equal({
            type: "error",
            message: "Failed to connect wallet.",
        });

        // Showing a new toast replaces the previous one.
        testStore.dispatch(showToast({ type: "success", message: "Recovered transaction! Bet result: WON." }));
        expect(testStore.getState().ui.toast).to.deep.equal({
            type: "success",
            message: "Recovered transaction! Bet result: WON.",
        });

        testStore.dispatch(clearToast());
        expect(testStore.getState().ui.toast).to.be.null;
    });

    it("selectIsFormDisabled locks the form unless connected and idle", function () {
        const testStore = createTestStore();

        // Not connected: disabled even when idle.
        expect(selectIsFormDisabled(testStore.getState())).to.be.true;

        testStore.dispatch(walletConnected("green"));
        expect(selectIsFormDisabled(testStore.getState())).to.be.false;

        testStore.dispatch(setTxProcessing(true));
        expect(selectIsFormDisabled(testStore.getState())).to.be.true;
        testStore.dispatch(setTxProcessing(false));

        testStore.dispatch(setGameInProgress(true));
        expect(selectIsFormDisabled(testStore.getState())).to.be.true;
    });

    it("unknown actions leave the state unchanged (reducer purity)", function () {
        const testStore = createTestStore();
        testStore.dispatch(walletConnected("green"));
        const before = testStore.getState();

        testStore.dispatch({ type: "app/someUnknownAction" } as never);

        expect(testStore.getState()).to.deep.equal(before);
    });

    it("the exported singleton store is wired with all three slices", function () {
        store.dispatch(setBetAmount("100"));
        expect(store.getState().bet.betAmount).to.equal("100");
        expect(store.getState().wallet.isConnected).to.be.false;
        expect(store.getState().ui.toast).to.be.null;

        // Leave the singleton tidy for any other test file.
        store.dispatch(clearBetAmount());
    });
});
