import { ethers } from 'ethers';

/**
 * Maximum single bet amount accepted by the client UI and WalletManager.
 * Kept well below Number.MAX_SAFE_INTEGER so `amount.toString()` never emits
 * scientific notation when passed to `ethers.parseUnits`.
 */
export const MAX_BET_AMOUNT = 1_000_000_000_000;

const TX_HASH_REGEX = /^0x[a-fA-F0-9]{64}$/;
const POSITIVE_WHOLE_NUMBER_REGEX = /^\d+$/;

/**
 * Optional bounds checked alongside syntactic bet-input validation.
 */
export interface BetValidationOptions {
    /** Dynamic maximum bet allowed by the contract, in whole $CROAK tokens. */
    maxBet?: number;
    /** Player's current $CROAK balance, in whole $CROAK tokens. */
    balance?: number;
}

/**
 * Discriminated union returned by {@link validateBetAmountInput}.
 */
export type BetValidationResult =
    | { valid: true; amount: number }
    | { valid: false; error: string };

/**
 * Shape of a persisted pending transaction record in localStorage.
 */
export interface PendingTxRecord {
    txHash: string;
    amount: number;
    timestamp: number;
}

/**
 * Validates and parses a user-entered bet amount string.
 * Rejects empty input, non-numeric characters (e.g. `10abc`, `1e5`, `-5`, `1.5`),
 * values <= 0, unsafe/oversized numbers, and optional liquidity/balance bounds.
 *
 * @param rawInput - Raw string value from the bet amount input field.
 * @param options - Optional maxBet and balance limits to enforce.
 * @returns A {@link BetValidationResult} with either the parsed whole number or an error message.
 */
export function validateBetAmountInput(
    rawInput: string,
    options?: BetValidationOptions
): BetValidationResult {
    if (typeof rawInput !== 'string') {
        return { valid: false, error: 'Please enter a valid positive whole number.' };
    }

    const trimmed = rawInput.trim();
    if (trimmed.length === 0) {
        return { valid: false, error: 'Please enter an amount greater than 0 to play.' };
    }

    if (!POSITIVE_WHOLE_NUMBER_REGEX.test(trimmed)) {
        return { valid: false, error: 'Please enter a valid positive whole number.' };
    }

    const amount = Number(trimmed);
    if (!Number.isSafeInteger(amount) || amount > MAX_BET_AMOUNT) {
        return { valid: false, error: 'Bet amount is too large.' };
    }

    if (amount <= 0) {
        return { valid: false, error: 'Please enter an amount greater than 0 to play.' };
    }

    if (
        options?.maxBet !== undefined &&
        Number.isFinite(options.maxBet) &&
        options.maxBet > 0 &&
        amount > options.maxBet
    ) {
        return {
            valid: false,
            error: `Bet amount exceeds the maximum allowed (${options.maxBet} $CROAK).`
        };
    }

    if (
        options?.balance !== undefined &&
        Number.isFinite(options.balance) &&
        options.balance >= 0 &&
        amount > options.balance
    ) {
        return { valid: false, error: 'Bet amount exceeds your $CROAK balance.' };
    }

    return { valid: true, amount };
}

/**
 * Validates a numeric bet amount passed directly to Web3 transaction methods.
 *
 * @param amount - Numeric bet amount in whole $CROAK tokens.
 * @returns The validated bet amount.
 * @throws Error if the amount is not a positive safe integer within {@link MAX_BET_AMOUNT}.
 */
export function validatePositiveBetNumber(amount: number): number {
    if (
        typeof amount !== 'number' ||
        !Number.isFinite(amount) ||
        !Number.isSafeInteger(amount) ||
        amount <= 0 ||
        amount > MAX_BET_AMOUNT
    ) {
        throw new Error('Invalid bet amount: must be a positive whole number within safe bounds.');
    }

    return amount;
}

/**
 * Validates and checksums an Ethereum address string.
 *
 * @param address - Candidate Ethereum address.
 * @param label - Descriptive label used in error messages.
 * @returns The EIP-55 checksummed Ethereum address.
 * @throws Error if the address is missing or invalid.
 */
export function validateEthereumAddress(address: string, label = 'Address'): string {
    if (typeof address !== 'string') {
        throw new Error(`Invalid ${label}: expected a valid Ethereum address.`);
    }

    const trimmed = address.trim();
    if (!ethers.isAddress(trimmed)) {
        throw new Error(`Invalid ${label}: expected a valid Ethereum address.`);
    }

    return ethers.getAddress(trimmed);
}

/**
 * Validates and normalizes an NFT `tokenURI` before fetching metadata.
 * Only `https://`, `http://`, and `ipfs://` URIs are permitted; dangerous schemes
 * such as `javascript:` or `data:` are rejected.
 *
 * @param tokenURI - Raw tokenURI returned by an ERC-721 contract.
 * @returns A safe HTTP(S) URL suitable for `fetch`.
 * @throws Error if the URI is empty, malformed, or uses a disallowed protocol.
 */
export function sanitizeTokenMetadataUrl(tokenURI: string): string {
    if (typeof tokenURI !== 'string') {
        throw new Error('Invalid token URI.');
    }

    const trimmed = tokenURI.trim();
    if (trimmed.length === 0) {
        throw new Error('Invalid token URI.');
    }

    if (trimmed.startsWith('ipfs://')) {
        // Parse the path segment by segment instead of concatenating it
        // raw: a tokenURI like ipfs://../admin would otherwise escape
        // the /ipfs/ gateway prefix, and ?, # or whitespace would be
        // smuggled into the fetched URL unencoded.
        const segments = trimmed
            .slice('ipfs://'.length)
            .split('/')
            .filter((segment) => segment.length > 0);
        // ipfs://ipfs/<cid> is a common doubled-prefix form.
        if (segments[0] === 'ipfs') {
            segments.shift();
        }
        if (segments.length === 0) {
            throw new Error('Invalid IPFS token URI.');
        }
        for (const segment of segments) {
            let decoded: string;
            try {
                decoded = decodeURIComponent(segment);
            } catch {
                throw new Error('Invalid IPFS token URI.');
            }
            if (
                decoded === '.' ||
                decoded === '..' ||
                /[\s?#\\]/.test(decoded)
            ) {
                throw new Error('Invalid IPFS token URI.');
            }
        }
        const ipfsPath = segments.map(encodeURIComponent).join('/');
        return `https://ipfs.io/ipfs/${ipfsPath}`;
    }

    let parsed: URL;
    try {
        parsed = new URL(trimmed);
    } catch {
        throw new Error('Invalid token URI.');
    }

    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        throw new Error(`Unsupported token URI protocol: ${parsed.protocol}`);
    }

    return parsed.toString();
}

/**
 * Validates a parsed JSON object loaded from `localStorage` for pending transaction recovery.
 *
 * @param data - Unknown parsed JSON value from `localStorage`.
 * @returns A validated {@link PendingTxRecord}, or `null` if malformed or tampered.
 */
/**
 * How far a pending record's timestamp may lie in the future (clock
 * skew between write and read) before it is treated as tampered. A
 * far-future timestamp would otherwise never age past the recovery
 * TTL, so the stale record would be retried forever.
 */
export const MAX_PENDING_TX_CLOCK_SKEW_MS = 5 * 60 * 1000;

export function validatePendingTxRecord(
    data: unknown,
    now: number = Date.now()
): PendingTxRecord | null {
    if (data === null || typeof data !== 'object') {
        return null;
    }

    const candidate = data as Record<string, unknown>;
    const { txHash, amount, timestamp } = candidate;

    if (typeof txHash !== 'string' || !TX_HASH_REGEX.test(txHash)) {
        return null;
    }

    // Same bounds as a freshly validated bet: records are only ever
    // written with a validated whole-number amount, so anything else
    // (fractional, unsafe, above MAX_BET_AMOUNT) is tampered.
    if (
        typeof amount !== 'number' ||
        !Number.isSafeInteger(amount) ||
        amount <= 0 ||
        amount > MAX_BET_AMOUNT
    ) {
        return null;
    }

    if (
        typeof timestamp !== 'number' ||
        !Number.isFinite(timestamp) ||
        timestamp <= 0 ||
        timestamp > now + MAX_PENDING_TX_CLOCK_SKEW_MS
    ) {
        return null;
    }

    return { txHash, amount, timestamp };
}
