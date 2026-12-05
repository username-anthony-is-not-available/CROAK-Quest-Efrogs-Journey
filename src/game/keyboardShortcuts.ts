/**
 * Keyboard navigation for the CROAK Quest game controls.
 *
 * The game itself (Phaser scene) plays automatically once a bet is placed,
 * so the keyboard-operable surface is the React menu: connect wallet, bet
 * amount, play, and notifications. This module is intentionally pure and
 * DOM-free so its key mapping can be unit tested without a browser:
 * given a key event, where it came from, and the current menu state, it
 * resolves to a single menu action (or null when the key does nothing).
 */

/** Actions the keyboard can trigger in the menu. */
export type MenuShortcutAction = 'play' | 'dismiss-toast' | 'focus-menu';

/** Where a key event originated. */
export type ShortcutSource = 'bet-input' | 'game-canvas' | 'document';

/** The menu state that gates shortcuts (mirrors the Play button's guards). */
export interface MenuShortcutState {
    /** True when the Play Now button is enabled. */
    canPlay: boolean;
    /** True when a notification toast is currently visible. */
    hasToast: boolean;
}

/** The only key-event fields the resolver reads (modifiers are optional). */
export type KeyEventLike = Pick<KeyboardEvent, 'key'> &
    Partial<Pick<KeyboardEvent, 'ctrlKey' | 'metaKey' | 'altKey'>>;

/**
 * Resolve a key event to a menu action, or null when the key does nothing.
 *
 * Rules:
 * - Modified keys (Ctrl/Cmd/Alt) never trigger a shortcut, so typing and
 *   browser/OS shortcuts keep working.
 * - Enter in the bet amount field plays, but only when the Play button is
 *   enabled (`canPlay`), so a stray Enter can never place a bet while the
 *   wallet is disconnected, a game is running, or a transaction is pending.
 * - Escape dismisses the notification toast, but only while one is shown.
 * - Enter or Space on the focused game canvas moves focus into the menu
 *   controls, giving keyboard users a way forward from the canvas.
 */
export function resolveMenuShortcut(
    event: KeyEventLike,
    source: ShortcutSource,
    state: MenuShortcutState
): MenuShortcutAction | null {
    if (event.ctrlKey || event.metaKey || event.altKey) {
        return null;
    }

    if (source === 'bet-input' && event.key === 'Enter') {
        return state.canPlay ? 'play' : null;
    }

    if (source === 'document' && event.key === 'Escape') {
        return state.hasToast ? 'dismiss-toast' : null;
    }

    if (source === 'game-canvas' && (event.key === 'Enter' || event.key === ' ')) {
        return 'focus-menu';
    }

    return null;
}

/** One row of the keyboard-shortcuts help shown in the menu. */
export interface KeyboardShortcutHelp {
    /** The keys to press, as shown to the player. */
    keys: string;
    /** The action id; 'tab' is native browser navigation, the rest are resolved by {@link resolveMenuShortcut}. */
    action: MenuShortcutAction | 'tab';
    /** What the shortcut does. */
    description: string;
}

/**
 * The documented shortcuts, rendered as the help list in the menu.
 * Keep this in sync with {@link resolveMenuShortcut}: every resolver action
 * must appear here exactly once.
 */
export const KEYBOARD_SHORTCUTS: readonly KeyboardShortcutHelp[] = [
    {
        keys: 'Tab / Shift+Tab',
        action: 'tab',
        description: 'Move between the game controls'
    },
    {
        keys: 'Enter',
        action: 'play',
        description: 'Place your bet and play (from the bet amount field)'
    },
    {
        keys: 'Escape',
        action: 'dismiss-toast',
        description: 'Dismiss the notification'
    },
    {
        keys: 'Enter / Space',
        action: 'focus-menu',
        description: 'Move from the game canvas to the game controls'
    }
];
