import { BARRIERS, BARRIER_RULE_VERSION, suggestFor } from "../barriers";

test("there are the eight barriers from the brief", () => {
  expect([...BARRIERS].sort()).toEqual(
    [
      "unclear",
      "too_large",
      "fear",
      "unpleasant",
      "distracted",
      "missing_resource",
      "need_rest",
      "other",
    ].sort(),
  );
});

test.each(BARRIERS)("%s: first pick gives its usual suggestion", (barrier) => {
  const s = suggestFor(barrier, null);
  expect(s).not.toBeNull();
  expect(s?.isRepeat).toBe(false);
  expect(s?.ruleVersion).toBe(BARRIER_RULE_VERSION);
});

test.each(BARRIERS)(
  "%s twice in a row: a different suggestion that can be dismissed",
  (barrier) => {
    const first = suggestFor(barrier, null);
    const second = suggestFor(barrier, {
      barrier,
      suggestion: first!.id,
    });
    expect(second?.id).not.toBe(first?.id);
    expect(second?.isRepeat).toBe(true);
    expect(second?.dismissTo).toBe(first?.id);
  },
);

test.each(BARRIERS)("%s three in a row: differs from the last one", (barrier) => {
  const first = suggestFor(barrier, null)!;
  const second = suggestFor(barrier, { barrier, suggestion: first.id })!;
  const third = suggestFor(barrier, { barrier, suggestion: second.id })!;
  expect(third.id).not.toBe(second.id);
  expect(third.isRepeat).toBe(true);
  expect(third.dismissTo).toBe(second.id);
});

test("a different barrier last time gives the usual suggestion", () => {
  const s = suggestFor("fear", {
    barrier: "unclear",
    suggestion: "visible_output",
  });
  expect(s?.isRepeat).toBe(false);
});

test("same barrier but the last suggestion is unknown: still changes it", () => {
  const usual = suggestFor("fear", null);
  const s = suggestFor("fear", { barrier: "fear", suggestion: null });
  expect(s?.id).not.toBe(usual?.id);
  expect(s?.isRepeat).toBe(true);
});

test("skipping gives no suggestion, even twice in a row", () => {
  expect(suggestFor(null, null)).toBeNull();
  expect(suggestFor(null, { barrier: null, suggestion: null })).toBeNull();
});

test("the same input always gives the same answer", () => {
  expect(suggestFor("unclear", null)).toEqual(suggestFor("unclear", null));
});
