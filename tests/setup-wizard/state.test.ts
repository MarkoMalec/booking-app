import assert from "node:assert/strict";
import test from "node:test";
import {
  applySetupWizardAction,
  EMPTY_SETUP_WIZARD_STATE,
  isSetupWizardActive,
  setupWizardStateFrom,
  type SetupWizardState,
} from "../../src/lib/setup-wizard/state.js";

const AT = new Date("2026-08-31T09:00:00.000Z");

void test("a business that never touched the guide gets it switched on", () => {
  const state = setupWizardStateFrom(null);
  assert.deepEqual(state, EMPTY_SETUP_WIZARD_STATE);
  assert.equal(isSetupWizardActive(state), true);
});

void test("a stored state round-trips", () => {
  const stored: SetupWizardState = {
    dismissedAt: null,
    completedAt: "2026-08-30T12:00:00.000Z",
    skippedSteps: ["kontakt"],
    lastStepId: "smjene",
  };
  assert.deepEqual(setupWizardStateFrom(stored), stored);
  assert.equal(isSetupWizardActive(stored), false);
});

void test("an unknown step id is dropped rather than wedging the whole state", () => {
  const state = setupWizardStateFrom({
    dismissedAt: null,
    completedAt: null,
    skippedSteps: ["kontakt", "korak-koji-vise-ne-postoji"],
    lastStepId: "korak-koji-vise-ne-postoji",
  });
  assert.deepEqual(state.skippedSteps, ["kontakt"]);
  assert.equal(state.lastStepId, null);
  assert.equal(isSetupWizardActive(state), true);
});

void test("garbage falls open, never closed", () => {
  for (const value of ["nonsense", 42, [], undefined]) {
    assert.equal(isSetupWizardActive(setupWizardStateFrom(value)), true);
  }
});

void test("skipping is idempotent and reversible", () => {
  const once = applySetupWizardAction(
    EMPTY_SETUP_WIZARD_STATE,
    { action: "skip", stepId: "izgled" },
    AT,
  );
  const twice = applySetupWizardAction(
    once,
    { action: "skip", stepId: "izgled" },
    AT,
  );
  assert.deepEqual(twice.skippedSteps, ["izgled"]);

  const undone = applySetupWizardAction(
    twice,
    { action: "unskip", stepId: "izgled" },
    AT,
  );
  assert.deepEqual(undone.skippedSteps, []);
});

void test("closing and finishing both take the guide out of the menu", () => {
  const dismissed = applySetupWizardAction(
    EMPTY_SETUP_WIZARD_STATE,
    { action: "dismiss" },
    AT,
  );
  assert.equal(isSetupWizardActive(dismissed), false);

  const completed = applySetupWizardAction(
    EMPTY_SETUP_WIZARD_STATE,
    { action: "complete" },
    AT,
  );
  assert.equal(isSetupWizardActive(completed), false);
  assert.equal(completed.completedAt, AT.toISOString());
});

void test("finishing does not overwrite the first completion date", () => {
  const first = applySetupWizardAction(
    EMPTY_SETUP_WIZARD_STATE,
    { action: "complete" },
    AT,
  );
  const again = applySetupWizardAction(
    first,
    { action: "complete" },
    new Date("2026-12-01T00:00:00.000Z"),
  );
  assert.equal(again.completedAt, AT.toISOString());
});

void test("re-opening clears both marks, not just the one that was set last", () => {
  const closedAndFinished: SetupWizardState = {
    dismissedAt: AT.toISOString(),
    completedAt: AT.toISOString(),
    skippedSteps: ["kontakt"],
    lastStepId: "usluge",
  };
  const reopened = applySetupWizardAction(
    closedAndFinished,
    { action: "reopen" },
    AT,
  );
  assert.equal(isSetupWizardActive(reopened), true);
  // Progress survives: turning the guide back on is not starting over.
  assert.deepEqual(reopened.skippedSteps, ["kontakt"]);
  assert.equal(reopened.lastStepId, "usluge");
});

void test("resuming remembers the last step without changing visibility", () => {
  const state = applySetupWizardAction(
    EMPTY_SETUP_WIZARD_STATE,
    { action: "progress", stepId: "djelatnici" },
    AT,
  );
  assert.equal(state.lastStepId, "djelatnici");
  assert.equal(isSetupWizardActive(state), true);
});
