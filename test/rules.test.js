// Rule engine tests — run with: node --test extensions/founder-focus/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, decide, matchSurface, inFocusWindow, overrideAllowed, mergeManaged } from "../src/rules.js";

const at = (h, m = 0) => new Date(2026, 11, 5, h, m, 0);
const freshState = () => ({ day: "2026-12-05", minutesUsed: 0, blockedCount: 0, overrideUntil: 0, log: [] });
const block = (url, when, state = freshState(), settings = DEFAULT_SETTINGS) =>
  decide(settings, url, state, when).block;

test("blocks Instagram Reels during a focus window", () => {
  assert.equal(block("https://www.instagram.com/reels/", at(12, 30)), true);
});

test("blocks YouTube Shorts during a focus window", () => {
  assert.equal(block("https://m.youtube.com/shorts/abc123", at(13, 0)), true);
});

test("never blocks long-form YouTube watch pages", () => {
  assert.equal(block("https://www.youtube.com/watch?v=abc123", at(13, 0)), false);
  assert.equal(block("https://m.youtube.com/watch?v=abc123", at(16, 0)), false);
});

test("does not block non-feed paths on Instagram profiles", () => {
  assert.equal(matchSurface("https://www.instagram.com/dafactorygirl/"), null);
});

test("blocks YouTube home feed but not channel pages", () => {
  assert.equal(block("https://www.youtube.com/", at(16, 30)), true);
  assert.equal(matchSurface("https://www.youtube.com/@historytwenty/videos"), null);
});

test("budget exhaustion blocks outside focus windows when feeds always-blocked is off", () => {
  const settings = { ...DEFAULT_SETTINGS, alwaysBlockFeeds: false, dailyBudgetMinutes: 10 };
  const state = { ...freshState(), minutesUsed: 10 };
  assert.equal(block("https://www.reddit.com/r/popular", at(21, 0), state, settings), true);
  const under = { ...freshState(), minutesUsed: 3 };
  assert.equal(block("https://www.reddit.com/r/popular", at(21, 0), under, settings), false);
});

test("respects an active override", () => {
  const state = { ...freshState(), overrideUntil: at(12, 45).getTime() };
  assert.equal(block("https://www.instagram.com/reels/", at(12, 30), state), false);
});

test("disabled setting blocks nothing", () => {
  const settings = { ...DEFAULT_SETTINGS, enabled: false };
  assert.equal(block("https://www.instagram.com/reels/", at(12, 30), freshState(), settings), false);
});

test("focus window parsing handles boundaries", () => {
  assert.equal(inFocusWindow(DEFAULT_SETTINGS, at(12, 0)), true);
  assert.equal(inFocusWindow(DEFAULT_SETTINGS, at(13, 59)), true);
  assert.equal(inFocusWindow(DEFAULT_SETTINGS, at(14, 0)), false);
  assert.equal(inFocusWindow(DEFAULT_SETTINGS, at(15, 30)), true);
  assert.equal(inFocusWindow(DEFAULT_SETTINGS, at(11, 59)), false);
});

test("host blocklist wins over allowlist", () => {
  const settings = { ...DEFAULT_SETTINGS, blockHosts: ["example.com"] };
  const d = decide(settings, "https://example.com/anything", freshState(), at(10, 0));
  assert.equal(d.block, true);
  assert.equal(d.reason, "blocklist");
});

test("hard mode ignores a stored override window", () => {
  const settings = { ...DEFAULT_SETTINGS, hardMode: true };
  const state = { ...freshState(), overrideUntil: at(12, 45).getTime() };
  assert.equal(block("https://www.instagram.com/reels/", at(12, 30), state, settings), true);
});

test("hard mode does not change when feeds are blocked", () => {
  // Outside focus windows with feeds always-blocked off and budget remaining,
  // hard mode must still allow the feed: it removes the override, not the rules.
  const settings = { ...DEFAULT_SETTINGS, hardMode: true, alwaysBlockFeeds: false };
  assert.equal(block("https://www.reddit.com/r/popular", at(21, 0), freshState(), settings), false);
});

test("overrideAllowed is false in hard mode and when overrides are off", () => {
  assert.equal(overrideAllowed({ ...DEFAULT_SETTINGS, hardMode: true }), false);
  assert.equal(overrideAllowed({ ...DEFAULT_SETTINGS, allowOverride: false }), false);
  assert.equal(overrideAllowed(DEFAULT_SETTINGS), true);
});

test("mergeManaged: locked policy value beats a user setting", () => {
  const merged = mergeManaged({ hardMode: false }, { hardMode: true, lockedSettings: ["hardMode"] });
  assert.equal(merged.hardMode, true);
  assert.deepEqual(merged._locked, ["hardMode"]);
});

test("mergeManaged: unlocked policy value only fills an unset user setting", () => {
  const merged = mergeManaged({}, { dailyBudgetMinutes: 5 });
  assert.equal(merged.dailyBudgetMinutes, 5);
  const userChose = mergeManaged({ dailyBudgetMinutes: 30 }, { dailyBudgetMinutes: 5 });
  assert.equal(userChose.dailyBudgetMinutes, 30);
});

test("mergeManaged: policy hardMode forces allowOverride off", () => {
  const merged = mergeManaged({ allowOverride: true }, { hardMode: true, lockedSettings: ["hardMode"] });
  assert.equal(merged.allowOverride, false);
  assert.equal(overrideAllowed(merged), false);
});

test("mergeManaged: no managed storage means plain defaults", () => {
  const merged = mergeManaged(null, {});
  assert.equal(merged.hardMode, false);
  assert.deepEqual(merged._locked, []);
});

test("mergeManaged: unknown managed keys are ignored", () => {
  const merged = mergeManaged({}, { notASetting: 123 });
  assert.equal("notASetting" in merged, false);
});
