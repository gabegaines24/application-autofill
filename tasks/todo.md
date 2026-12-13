# Multi-Portal Application Support

## Plan

- [x] Map adapter contract, host guards, fixtures, and package checks.
- [x] Add Oracle Candidate Experience in fixture-first slices.
- [x] Add SmartRecruiters from captured shadow-root markup.
- [x] Add Jobvite from captured Angular form markup.
- [ ] Add further portals only after concrete markup evidence.

## Loop results

- Oracle commits: `8fdabe8a102a4af15a25f02172aa2621ec1417f9`, `f0e78f358cb1513f8733db85482d0b745ffd7f649`, `92566088cf7a86b78e40614e6ed49e00765a8e8c`.
- SmartRecruiters commit: `63f43e4e82dc043abf17d7a67f9c08ba77708d71`.
- Jobvite commits: `4b0191d2fee47cd171704f86fc2e2ebb01b16ca9`, `01cb71367f57b0c06b15e724384f10b02eda7ebd`.
- Each slice used red fixture baseline, smallest adapter change, focused green check, then commit.

## Final verification

- [x] Oracle focused fixtures pass.
- [x] SmartRecruiters focused fixture passes.
- [x] Jobvite focused fixture passes, including unknown-question yellow marking and no page advancement.
- [x] Manifest JSON, adapter syntax, and package listing pass.
- [x] Options-page suite passes in a clean run: 309 checks.
- [x] Existing fixture pages remain byte-for-byte identical to HEAD.
- [ ] Full corpus is clean: two pre-existing misses remain in `greenhouse-aiusage` and `rippling-apply`; focused reruns reproduce them.
- [x] No live application page was navigated or submitted.

## Next loop

- [ ] Add Oracle multi-step section evidence before changing transition behavior.
- [ ] Run manual live smoke tests on user-selected Oracle, SmartRecruiters, and Jobvite postings.
- [ ] Add shared custom-form primitives only after two unrelated portals prove the same pattern.
