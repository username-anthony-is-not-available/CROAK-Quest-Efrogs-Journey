# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Keyboard navigation for game controls (#48): Enter in the bet amount field places the bet, Escape dismisses notifications, Enter/Space on the focused game canvas moves focus to the menu controls, and a visible focus outline marks the focused control. The shortcuts are documented in the menu and in `src/game/keyboardShortcuts.ts`.
- Chainlink VRF integration in `CroakQuestEfrogsJourney` smart contract replacing pseudo-randomness with provably fair, verifiable on-chain randomness.
- Asynchronous two-step betting workflow: request dispatched upon `bet()` emitting `BetRequested` and fulfilled via `fulfillRandomWords()` callback emitting `Bet`.
- Attacker contract unit tests to guarantee that contracts cannot query or conditionally exploit bet outcomes in the same block.
