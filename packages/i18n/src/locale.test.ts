import { describe, expect, it } from "vitest";
import { directionFor, pickPlural, pickPluralByCount, pluralCategory } from "./locale";

describe("directionFor", () => {
  it("is ltr for English", () => {
    expect(directionFor("en")).toBe("ltr");
  });

  it("is rtl for Hebrew", () => {
    expect(directionFor("he")).toBe("rtl");
  });
});

describe("pluralCategory", () => {
  it("treats 1 as one in both locales", () => {
    expect(pluralCategory("en", 1)).toBe("one");
    expect(pluralCategory("he", 1)).toBe("one");
  });

  it("treats 2 as two only in Hebrew", () => {
    expect(pluralCategory("en", 2)).toBe("other");
    expect(pluralCategory("he", 2)).toBe("two");
  });

  it("treats other counts as other", () => {
    expect(pluralCategory("en", 5)).toBe("other");
    expect(pluralCategory("he", 5)).toBe("other");
  });
});

describe("pickPlural", () => {
  const forms = { one: "{count} vote", other: "{count} votes" };

  it("picks one for a count of 1", () => {
    expect(pickPlural("en", 1, forms)).toBe("{count} vote");
  });

  it("falls back to other when two has no form", () => {
    expect(pickPlural("he", 2, forms)).toBe("{count} votes");
  });

  it("uses a two form when supplied", () => {
    expect(pickPlural("he", 2, { ...forms, two: "{count} pair" })).toBe("{count} pair");
  });
});

describe("pickPluralByCount", () => {
  const forms = { one: "{count} vote", other: "{count} votes" };

  it("picks one for a count of 1", () => {
    expect(pickPluralByCount(1, forms)).toBe("{count} vote");
  });

  it("falls back to other for 2 when no two form exists", () => {
    expect(pickPluralByCount(2, forms)).toBe("{count} votes");
  });

  it("uses a two form for a count of 2 when supplied", () => {
    expect(pickPluralByCount(2, { ...forms, two: "{count} pair" })).toBe("{count} pair");
  });

  it("picks other for larger counts", () => {
    expect(pickPluralByCount(5, forms)).toBe("{count} votes");
  });
});


describe("Russian cardinals", () => {
  it.each([[0,"many"],[1,"one"],[2,"few"],[4,"few"],[5,"many"],[11,"many"],[12,"many"],[14,"many"],[21,"one"],[22,"few"],[25,"many"],[101,"one"],[1.5,"other"],[-31,"one"]] as const)("%s uses %s", (count, category) => {
    expect(pluralCategory("ru", count)).toBe(category);
  });
  it("uses locale-aware and dictionary-only paths consistently", () => {
    const forms = { one: "{count} голос", few: "{count} голоса", many: "{count} голосов", other: "{count} голоса" };
    for (const count of [0,1,2,4,5,11,12,14,21,22,25,101,1.5,-31]) {
      expect(pickPluralByCount(count, forms)).toBe(pickPlural("ru", count, forms));
    }
  });
});
