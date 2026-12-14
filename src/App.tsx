import { useRef, useCallback, useEffect } from 'react';
import { PhaserGame, IPhaserGameRef } from "./game/PhaserGame";
import { EventBus } from './game/EventBus';
import { KEYBOARD_SHORTCUTS, resolveMenuShortcut } from './game/keyboardShortcuts';
import WalletManager from './web3/WalletManager';
import { normalizeWeb3Error } from './web3/errorNormalizer';
import { validateBetAmountInput } from './web3/inputValidation';
import { useAppDispatch, useAppSelector } from './store/hooks';
import { selectIsFormDisabled } from './store/selectors';
import { walletConnected } from './store/walletSlice';
import { setBetAmount, clearBetAmount, setGameInProgress, setTxProcessing, setValidationMessage } from './store/betSlice';
import { showToast, clearToast } from './store/uiSlice';

const CROAKQuestContractAddress = '0xae685dbbf74a5684d25ee24d00ff33ac38b7b362';
const CROAKTokenAddress = '0xaCb54d07cA167934F57F829BeE2cC665e1A5ebEF';
const efrogsNFTAddress = '0x194395587d7b169e63eaf251e86b1892fa8f1960';

const walletManager = new WalletManager();

function App() {
    const dispatch = useAppDispatch();
    // UI state lives in the Redux store (src/store/*) instead of local
    // useState, so any component can read or update it consistently.
    const betAmount = useAppSelector((state) => state.bet.betAmount);
    const isConnected = useAppSelector((state) => state.wallet.isConnected);
    const isGameInProgress = useAppSelector((state) => state.bet.isGameInProgress);
    const isTxProcessing = useAppSelector((state) => state.bet.isTxProcessing);
    const validationMessage = useAppSelector((state) => state.bet.validationMessage);
    const efrogsNFTBodyBase = useAppSelector((state) => state.wallet.efrogsNFTBodyBase);
    const toast = useAppSelector((state) => state.ui.toast);
    const isFormDisabled = useAppSelector(selectIsFormDisabled);

    // The Play Now button is enabled exactly when a bet can be placed.
    // Keyboard shortcuts honour the same condition (see keyboardShortcuts.ts).
    const canPlay = !isFormDisabled;

    const connectWallet = async () => {
        dispatch(clearToast());
        try {
            await walletManager.connectWallet();
            await walletManager.initializeContracts(CROAKQuestContractAddress, CROAKTokenAddress, efrogsNFTAddress);
            const bodyBase = await walletManager.getBodyBaseProperty(efrogsNFTAddress);
            dispatch(walletConnected(bodyBase));
        } catch (error: any) {
            const normalized = error?.isUserRejection !== undefined ? error : normalizeWeb3Error(error);
            dispatch(showToast({
                type: normalized.isUserRejection ? 'info' : 'error',
                message: normalized.message || "Failed to connect wallet."
            }));
        }
    };

    const changeScene = async () => {
        // Guard the keyboard path too: Enter in the bet field submits the
        // form even when the Play button is disabled, so re-check here.
        if (!canPlay) {
            return;
        }

        const validation = validateBetAmountInput(betAmount);

        if (!validation.valid) {
            dispatch(setValidationMessage(validation.error));
            return;
        }

        const betAmountInt = validation.amount;

        dispatch(setValidationMessage(''));
        dispatch(clearToast());
        dispatch(setGameInProgress(true));
        dispatch(setTxProcessing(true));

        try {
            const onTxSent = () => {
                const scene = phaserRef.current?.scene;
                // Start game optimistically
                if (scene && scene.scene.key !== 'Game') {
                    scene.changeScene(null, efrogsNFTBodyBase, true);
                } else if (scene) {
                    scene.resetGame(null, efrogsNFTBodyBase, true);
                }
                dispatch(clearBetAmount());
            };

            const tx = await walletManager.placeBet(betAmountInt, onTxSent);
            const hasPlayerWon = tx.won;

            const scene = phaserRef.current?.scene;
            if (scene && scene.scene.key === 'Game') {
                scene.resolveOptimisticBet(hasPlayerWon);
            } else if (scene) {
                // If for some reason we are not in Game scene yet, we call changeScene with actual result
                scene.changeScene(hasPlayerWon, efrogsNFTBodyBase, false);
            }

        } catch (error: any) {
            const scene = phaserRef.current?.scene;
            if (scene && scene.scene.key === 'Game') {
                scene.cancelOptimisticBet();
            } else {
                dispatch(setGameInProgress(false));
            }

            const normalized = error?.isUserRejection !== undefined ? error : normalizeWeb3Error(error);
            dispatch(showToast({
                type: normalized.isUserRejection ? 'info' : 'error',
                message: normalized.message || "Failed to place a bet."
            }));
        } finally {
            dispatch(setTxProcessing(false));
        }
    };

    // Enter in the bet amount field submits the play form.
    const handlePlaySubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        void changeScene();
    };

    // References to the PhaserGame component (game and scene are exposed)
    const phaserRef = useRef<IPhaserGameRef>(null);
    const pendingRecoveryResultRef = useRef<{ won: boolean } | null>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    // Move focus from the game canvas into the first enabled menu control.
    const focusMenuControls = useCallback(() => {
        const firstEnabledControl = menuRef.current?.querySelector<HTMLElement>(
            'button:not([disabled]), input:not([disabled])'
        );
        firstEnabledControl?.focus();
    }, []);

    const handlePendingTxRecovery = useCallback((recovered: { won: boolean; amount?: string }) => {
        dispatch(showToast({
            type: recovered.won ? 'success' : 'info',
            message: `Recovered transaction! Bet result: ${recovered.won ? 'WON' : 'LOST'}${recovered.amount ? ` (${recovered.amount} $CROAK)` : ''}.`
        }));

        const scene = phaserRef.current?.scene;
        if (scene) {
            if (scene.scene.key !== 'Game') {
                scene.changeScene(recovered.won, efrogsNFTBodyBase, false);
            } else {
                scene.resetGame(recovered.won, efrogsNFTBodyBase, false);
            }
        } else {
            pendingRecoveryResultRef.current = { won: recovered.won };
        }
    }, [efrogsNFTBodyBase, dispatch]);

    // Event emitted from the PhaserGame component
    const currentScene = useCallback((sceneKey: string) => {
        dispatch(setGameInProgress(sceneKey === 'Game'));
        if (pendingRecoveryResultRef.current) {
            const result = pendingRecoveryResultRef.current;
            pendingRecoveryResultRef.current = null;
            const scene = phaserRef.current?.scene;
            if (scene) {
                if (scene.scene.key !== 'Game') {
                    scene.changeScene(result.won, efrogsNFTBodyBase, false);
                } else {
                    scene.resetGame(result.won, efrogsNFTBodyBase, false);
                }
            }
        }
    }, [efrogsNFTBodyBase, dispatch]);

    const gameOver = useCallback(() => {
        dispatch(setGameInProgress(false));
    }, [dispatch]);

    // Escape dismisses the notification toast without a mouse.
    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (resolveMenuShortcut(event, 'document', { canPlay, hasToast: toast !== null }) === 'dismiss-toast') {
                dispatch(clearToast());
            }
        };

        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [canPlay, toast, dispatch]);

    useEffect(() => {
        const handleBalanceChange = (player: string) => {
            console.log(`Wallet balance changed for ${player}`);
            // In a real app, we might trigger a balance refresh here
        };

        const handleRewardPayout = ({ player, amount }: { player: string, amount: bigint }) => {
            console.log(`Reward payout of ${amount} to ${player}`);
            // In a real app, we might show a celebration UI or notification
        };

        EventBus.on('wallet-balance-changed', handleBalanceChange);
        EventBus.on('reward-payout', handleRewardPayout);

        return () => {
            EventBus.removeListener('wallet-balance-changed', handleBalanceChange);
            EventBus.removeListener('reward-payout', handleRewardPayout);
        };
    }, []);

    useEffect(() => {
        const checkPendingTx = async () => {
            try {
                const recovered = await walletManager.recoverPendingTransaction();
                if (recovered) {
                    handlePendingTxRecovery(recovered);
                }
            } catch (error) {
                console.error("Error checking pending transaction:", error);
            }
        };

        checkPendingTx();
    }, [isConnected, handlePendingTxRecovery]);

    return (
        <div id="app">
            <PhaserGame ref={phaserRef} currentActiveScene={currentScene} onGameOver={gameOver} onGameCanvasActivate={focusMenuControls} />
            <div id="menu" ref={menuRef}>
                <h3>How to Play</h3>
                <ol>
                    <li>Connect your wallet</li>
                    <li>Choose the amount of $CROAK tokens you want to bet for a chance to win a percentage of the accumulated funds</li>
                    <li>Try your luck!</li>
                </ol>
                <h3>Important Notice</h3>
                <p>
                    This is a <b>demo project</b> built for the Linea Dev Cook-Off challenge. For more details, visit this <a href="https://github.com/username-anthony-is-not-available/CROAK-Quest-Efrogs-Journey" target="_blank" rel="noopener noreferrer" className="menu-link">GitHub repository</a>.
                </p>
                <h3>Start Playing</h3>
                <button className="form-element" onClick={connectWallet} disabled={isConnected}>
                    {isConnected ? "Wallet Connected" : "Connect Wallet"}
                </button>
                <form onSubmit={handlePlaySubmit}>
                    <input
                        type="text"
                        inputMode="numeric"
                        className="form-element"
                        aria-label="Bet amount in CROAK tokens"
                        aria-describedby={
                            validationMessage
                                ? "keyboard-shortcuts bet-amount-error"
                                : "keyboard-shortcuts"
                        }
                        aria-invalid={Boolean(validationMessage)}
                        placeholder="Enter $CROAK Amount"
                        value={betAmount}
                        onChange={(e) => {
                            if (validationMessage) {
                                dispatch(setValidationMessage(''));
                            }
                            dispatch(setBetAmount(e.target.value));
                        }}
                        disabled={isFormDisabled}
                    />
                    {validationMessage && (
                        <p id="bet-amount-error" role="alert" style={{ color: 'red' }}>
                            {validationMessage}
                        </p>
                    )}
                    <button type="submit" className="form-element" disabled={isFormDisabled}>
                        {isTxProcessing ? (
                            <span className="btn-loading-container">
                                <span className="spinner" aria-hidden="true"></span>
                                Processing...
                            </span>
                        ) : (
                            "Play Now"
                        )}
                    </button>
                </form>
                {toast && (
                    <div className={`toast toast-${toast.type}`} role="alert">
                        <span>{toast.message}</span>
                        <button type="button" className="toast-close-btn" onClick={() => dispatch(clearToast())} aria-label="Close notification">&times;</button>
                    </div>
                )}
                <h3>Keyboard Shortcuts</h3>
                <ul id="keyboard-shortcuts" className="keyboard-shortcuts">
                    {KEYBOARD_SHORTCUTS.map((shortcut) => (
                        <li key={shortcut.action}>
                            <kbd>{shortcut.keys}</kbd> — {shortcut.description}
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    )
}

export default App

