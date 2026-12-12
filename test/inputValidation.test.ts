import chai from "chai";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
    MAX_BET_AMOUNT,
    sanitizeTokenMetadataUrl,
    validateBetAmountInput,
    validateEthereumAddress,
    validatePendingTxRecord,
    validatePositiveBetNumber,
} from "../src/web3/inputValidation.ts";

const { expect } = chai;

describe("Client-side Input Validation (#56)", function () {
    describe("validateBetAmountInput", function () {
        it("accepts valid positive whole numbers and trims whitespace", function () {
            expect(validateBetAmountInput("1")).to.deep.equal({ valid: true, amount: 1 });
            expect(validateBetAmountInput("  250  ")).to.deep.equal({ valid: true, amount: 250 });
            expect(validateBetAmountInput(String(MAX_BET_AMOUNT))).to.deep.equal({
                valid: true,
                amount: MAX_BET_AMOUNT,
            });
        });

        it("rejects empty or whitespace-only inputs", function () {
            expect(validateBetAmountInput("")).to.deep.equal({
                valid: false,
                error: "Please enter an amount greater than 0 to play.",
            });
            expect(validateBetAmountInput("   ")).to.deep.equal({
                valid: false,
                error: "Please enter an amount greater than 0 to play.",
            });
        });

        it("rejects zero values", function () {
            expect(validateBetAmountInput("0")).to.deep.equal({
                valid: false,
                error: "Please enter an amount greater than 0 to play.",
            });
            expect(validateBetAmountInput("000")).to.deep.equal({
                valid: false,
                error: "Please enter an amount greater than 0 to play.",
            });
        });

        it("rejects negative numbers, decimals, scientific notation, hex, and injection strings", function () {
            const invalidInputs = [
                "-5",
                "+10",
                "1.5",
                "10abc",
                "1e5",
                "0x10",
                "<script>alert(1)</script>",
                "Infinity",
                "NaN",
            ];

            for (const input of invalidInputs) {
                const result = validateBetAmountInput(input);
                expect(result.valid, `Expected "${input}" to be rejected`).to.be.false;
            }
        });

        it("rejects amounts exceeding MAX_BET_AMOUNT", function () {
            const result = validateBetAmountInput(String(MAX_BET_AMOUNT + 1));
            expect(result).to.deep.equal({
                valid: false,
                error: "Bet amount is too large.",
            });
        });

        it("enforces optional maxBet and balance limits", function () {
            expect(validateBetAmountInput("50", { maxBet: 25 })).to.deep.equal({
                valid: false,
                error: "Bet amount exceeds the maximum allowed (25 $CROAK).",
            });

            expect(validateBetAmountInput("50", { maxBet: 100, balance: 40 })).to.deep.equal({
                valid: false,
                error: "Bet amount exceeds your $CROAK balance.",
            });

            expect(validateBetAmountInput("25", { maxBet: 25, balance: 25 })).to.deep.equal({
                valid: true,
                amount: 25,
            });
        });
    });

    describe("validatePositiveBetNumber", function () {
        it("returns valid positive safe integers within MAX_BET_AMOUNT", function () {
            expect(validatePositiveBetNumber(1)).to.equal(1);
            expect(validatePositiveBetNumber(MAX_BET_AMOUNT)).to.equal(MAX_BET_AMOUNT);
        });

        it("throws for zero, negative, fractional, non-finite, or oversized numbers", function () {
            for (const bad of [0, -1, 1.5, NaN, Infinity, -Infinity, MAX_BET_AMOUNT + 1]) {
                expect(() => validatePositiveBetNumber(bad)).to.throw();
            }
        });
    });

    describe("validateEthereumAddress", function () {
        it("accepts and checksums valid Ethereum addresses", function () {
            const lower = "0xae685dbbf74a5684d25ee24d00ff33ac38b7b362";
            const checksummed = validateEthereumAddress(`  ${lower}  `, "contract");
            expect(checksummed).to.equal("0xAe685Dbbf74A5684d25eE24D00ff33ac38B7b362");
        });

        it("throws for malformed or empty addresses", function () {
            expect(() => validateEthereumAddress("", "contract")).to.throw("Invalid contract");
            expect(() => validateEthereumAddress("0x1234", "contract")).to.throw("Invalid contract");
            expect(() => validateEthereumAddress("not-an-address", "token")).to.throw("Invalid token");
        });
    });

    describe("sanitizeTokenMetadataUrl", function () {
        it("converts ipfs:// URIs to https://ipfs.io/ipfs/ gateway URLs", function () {
            expect(sanitizeTokenMetadataUrl("ipfs://QmTestHash/1.json")).to.equal(
                "https://ipfs.io/ipfs/QmTestHash/1.json"
            );
            expect(sanitizeTokenMetadataUrl("ipfs:///QmTestHash/1.json")).to.equal(
                "https://ipfs.io/ipfs/QmTestHash/1.json"
            );
        });

        it("permits https:// and http:// URLs", function () {
            expect(sanitizeTokenMetadataUrl("https://example.com/meta/1.json")).to.equal(
                "https://example.com/meta/1.json"
            );
        });

        it("rejects dangerous or malformed URIs", function () {
            for (const bad of [
                "",
                "ipfs://",
                "javascript:alert(1)",
                "data:text/html,<script>alert(1)</script>",
                "file:///etc/passwd",
                "not a url",
            ]) {
                expect(() => sanitizeTokenMetadataUrl(bad)).to.throw();
            }
        });
    });

    describe("validatePendingTxRecord", function () {
        const validHash = "0x" + "ab".repeat(32);

        it("returns a typed record for valid pending transaction payloads", function () {
            const record = validatePendingTxRecord({
                txHash: validHash,
                amount: 100,
                timestamp: 1700000000000,
            });
            expect(record).to.deep.equal({
                txHash: validHash,
                amount: 100,
                timestamp: 1700000000000,
            });
        });

        it("returns null for tampered or malformed payloads", function () {
            expect(validatePendingTxRecord(null)).to.be.null;
            expect(validatePendingTxRecord("string")).to.be.null;
            expect(validatePendingTxRecord({ txHash: "0x1234", amount: 10, timestamp: 1 })).to.be.null;
            expect(validatePendingTxRecord({ txHash: validHash, amount: -5, timestamp: 1 })).to.be.null;
            expect(validatePendingTxRecord({ txHash: validHash, amount: 10, timestamp: 0 })).to.be.null;
        });
    });

    describe("App.tsx wiring", function () {
        it("uses validateBetAmountInput instead of raw parseInt", function () {
            const appSource = readFileSync(resolve(process.cwd(), "src/App.tsx"), "utf8");
            expect(appSource).to.include("validateBetAmountInput");
            expect(appSource).to.not.include("parseInt(betAmount");
            expect(appSource).to.include("aria-invalid");
        });
    });
});
