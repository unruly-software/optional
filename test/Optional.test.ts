import {describe, it, expect, expectTypeOf} from 'vitest'
import {AbsentOptional, Optional, PresentOptional} from "../src";
import {AsyncOptional, PresentAsyncOptional} from "../src/AsyncOptional";
import {Result} from "@unruly-software/result";

describe("Optional", function () {
  it("creates from null", async function () {
    const o = Optional.of<string | null>(null);
    expect(o.orElse("notThere")).toEqual("notThere");
    expect(o.map((s) => s.repeat(2))).toEqual(Optional.of(null));
    expect(o.orGet(() => "hi")).toEqual("hi");
    expect(o.flatMap((s) => Optional.of(s))).toEqual(Optional.of(null));
    expect(JSON.stringify(o)).toEqual("null");
    expect(() =>
      o.orThrow(() => {
        throw Error("thrown");
      })
    ).toThrowErrorMatchingInlineSnapshot(`"thrown"`);
  });

  it("creates from an optional", async function () {
    const original = "from optional";
    const o = Optional.of(Optional.of<string | undefined>(original));

    expect(o.orElse("notThere")).toEqual(original);
    expect(o.map((s) => s.repeat(2))).toEqual(Optional.of(original.repeat(2)));
    expect(o.orGet(() => "hi")).toEqual(original);
    expect(o.flatMap((s) => Optional.of(s))).toEqual(Optional.of(original));
    expect(JSON.stringify(o)).toEqual(`"${original}"`);
    o.orThrow(() => {
      throw Error("optional should not have thrown");
    });
  });

  it("creates from a value", async function () {
    const original = "from optional";
    const o = Optional.of(original);

    expect(o.orElse("notThere")).toEqual(original);
    expect(o.map((s) => s.repeat(2))).toEqual(Optional.of(original.repeat(2)));
    expect(o.orGet(() => "hi")).toEqual(original);
    expect(o.flatMap((s) => Optional.of(s))).toEqual(Optional.of(original));
    expect(JSON.stringify(o)).toEqual(`"${original}"`);
    o.orThrow(() => {
      throw Error("optional should not have thrown");
    });
  });

  it("lets you zip other optionals", async function () {
    const optional = Optional.of(1);
    expect(optional.zip(Optional.empty())).toBeInstanceOf(AbsentOptional);
    expect(optional.zip(Optional.of(2)).orElse(null)).toEqual([1, 2]);

    expect(
      optional.zip(Optional.of(2), Optional.of(3), Optional.of(4)).orElse(null)
    ).toEqual([1, 2, 3, 4]);

    expect(
      optional.zip(Optional.of(2), Optional.empty(), Optional.of(4))
    ).toBeInstanceOf(AbsentOptional);

    expect(Optional.empty().zip(Optional.of(1))).toBeInstanceOf(AbsentOptional);

    expect(Optional.empty().zip(Optional.of(1))).toBeInstanceOf(AbsentOptional);

    const testType: Optional<["FIRST", "SECOND", "THIRD"]> = Optional.of(
      "FIRST" as const
    ).zip(Optional.of("SECOND" as const), Optional.of("THIRD" as const));

    expect(testType.get()).toEqual(["FIRST", "SECOND", "THIRD"]);
    const asyncTest: Optional<["FIRST", "SECOND", "THIRD", "FOURTH"]> =
      await Optional.of("FIRST" as const)
        .mapAsync(async (i) => i)
        .zip(
          Promise.resolve(Optional.of("SECOND" as const)),
          AsyncOptional.of(Promise.resolve("THIRD" as const)),
          Optional.of("FOURTH" as const)
        );

    expect(asyncTest.get()).toEqual(["FIRST", "SECOND", "THIRD", "FOURTH"]);
  });
});

describe("Async Optional", function () {
  const tests: [
    name: string,
    action: (opt: Optional<number>) => Promise<any>,
    nulled: (nulled: any) => any,
    present: (present: any) => any
  ][] = [
      [
        "maps to async then gets",
        async (opt) => opt.mapAsync(async (n) => n + 1).get(),
        (nulled) => expect(nulled).toBeInstanceOf(TypeError),
        (present) => expect(present).toEqual(2)
      ],

      [
        "maps to async then orElses",
        async (opt) => opt.mapAsync(async (n) => n + 1).orElse(3),
        (nulled) => expect(nulled).toEqual(3),
        (present) => expect(present).toEqual(2)
      ],

      [
        "maps to async then orGets",
        async (opt) => opt.mapAsync(async (n) => n + 1).orGet(() => 3),
        (nulled) => expect(nulled).toEqual(3),
        (present) => expect(present).toEqual(2)
      ],

      [
        "maps to async then back to sync and orElses",
        async (opt) =>
          await opt.mapAsync(async (n) => n + 1).then((o) => o.orElse(3)),
        (nulled) => expect(nulled).toEqual(3),
        (present) => expect(present).toEqual(2)
      ],

      [
        "maps to async then back to sync and back to async",
        async (opt) =>
          await opt
            .mapAsync(async (n) => n + 1)
            .then((o) => o.mapAsync(async (a) => a)),
        (nulled) => expect(nulled.orElse(3)).toEqual(3),
        (present) => expect(present.orElse(3)).toEqual(2)
      ],

      [
        "maps to async then back to sync and back to async",
        async (opt) =>
          await opt
            .mapAsync(async (n) => n + 1)
            .then((o) => o.mapAsync(async (a) => a)),
        (nulled) => expect(nulled).toBeInstanceOf(AbsentOptional),
        (present) => expect(present).toBeInstanceOf(PresentOptional)
      ],

      [
        "throws the first encountered error in the async chain",
        async (opt) =>
          await opt
            .mapAsync(async (n) => n + 1)
            .map(() => {
              throw new Error("throws this one if present");
            })
            .orThrow(() => new Error("does not throw me")),
        (nulled) => expect(nulled).toEqual(new Error("does not throw me")),
        (present) =>
          expect(present).toEqual(new Error("throws this one if present"))
      ],

      [
        "uses the kitchen sink of maps",
        async (opt) =>
          await opt
            .mapAsync(async (n) => n + 1)
            .flatMapAsync(async (x) => Optional.of(x + 1))
            .flatMapAsync((x) =>
              PresentAsyncOptional.fromPromise(Promise.resolve(x + 1))
            )
            .map((n) => n + 1)
            .flatMap((n) => Optional.of(n + 1))
            .orElse("not present"),
        (nulled) => expect(nulled).toEqual("not present"),
        (present) => expect(present).toEqual(6)
      ],

      [
        "uses the kitchen sink of maps",
        async (opt) =>
          await opt
            .mapAsync(async (n) => n + 1)
            .flatMapAsync(async (x) => Optional.of(x + 1))
            .flatMapAsync((x) =>
              PresentAsyncOptional.fromPromise(Promise.resolve(x + 1))
            )
            .map((n) => n + 1)
            .flatMap((n) => Optional.of(n + 1))
            .orElse("not present"),
        (nulled) => expect(nulled).toEqual("not present"),
        (present) => expect(present).toEqual(6)
      ],

      [
        "filters in",
        async (opt) =>
          await opt
            .mapAsync(async (n) => n + 1)
            .filter((v) => v === 2)
            .orElse("not present"),
        (nulled) => expect(nulled).toEqual("not present"),
        (present) => expect(present).toEqual(2)
      ],

      [
        "filters out",
        async (opt) =>
          await opt
            .mapAsync(async (n) => n + 1)
            .filter((v) => v !== 2)
            .orElse("not present"),
        (nulled) => expect(nulled).toEqual("not present"),
        (present) => expect(present).toEqual("not present")
      ],

      [
        "zips in other async values and optional values",
        async (opt) =>
          await opt
            .mapAsync(async (x) => x)
            .zip(
              Optional.of(2),
              AsyncOptional.of(Promise.resolve(3)),
              Promise.resolve(Optional.of(4))
            )
            .orElse("not present"),
        (nulled) => expect(nulled).toEqual("not present"),
        (present) => expect(present).toEqual([1, 2, 3, 4])
      ],

      [
        "rejects on any zip rejection",
        async (opt) =>
          await opt
            .mapAsync(async (x) => x)
            .zip(
              Optional.of(2),
              Promise.reject(new Error("not possible")),
              Promise.resolve(Optional.of(4))
            )
            .orElse("not present"),
        (nulled) => expect(nulled).toEqual(new Error("not possible")),
        (present) => expect(present).toEqual(new Error("not possible"))
      ],
      [
        "allows using orElse to perform fallback behaviour",
        async (opt) => await opt.orElse(Promise.resolve(2)),
        (nulled) => expect(nulled).toEqual(2),
        (present) => expect(present).toEqual(1)
      ],
      [
        "allows injecting a default value",
        async (opt) => await opt.defaultTo(666).orElse(),
        (nulled) => expect(nulled).toEqual(666),
        (present) => expect(present).toEqual(1)
      ],
      [
        "allows injecting a default value from a getter",
        async (opt) => await opt.defaultGet(() => 666).orElse(),
        (nulled) => expect(nulled).toEqual(666),
        (present) => expect(present).toEqual(1)
      ],
      [
        "allows injecting a default value from an async getter",
        async (opt) => await opt.defaultGetAsync(async () => 666).orElse(2),
        (nulled) => expect(nulled).toEqual(666),
        (present) => expect(present).toEqual(1)
      ],
      [
        "allows maybe injecting a default value (present)",
        async (opt) => await opt.defaultGetFlat(() => Optional.of(666)).orElse(2),
        (nulled) => expect(nulled).toBe(666),
        (present) => expect(present).toEqual(1)
      ],
      [
        "allows maybe injecting a default value (missing)",
        async (opt) => await opt.defaultGetFlat(() => Optional.empty()).orElse(2),
        (nulled) => expect(nulled).toBe(2),
        (present) => expect(present).toEqual(1)
      ]
    ];

  tests.forEach(([name, action, nulled, present]) => {
    it(`${name} with an Optional.of(1)`, async function () {
      const r = await Result.fromPromise(action(Optional.of(1)));
      present(r.getEither());
    });

    it(`${name} with an Optional.empty()`, async function () {
      const r = await Result.fromPromise(action(Optional.empty()));
      nulled(r.getEither());
    });

    it(`${name} with an AsyncOptional.of(1)`, async function () {
      const r = await Result.fromPromise(
        action(AsyncOptional.of(Promise.resolve(1)) as any)
      );
      present(r.getEither());
    });

    it(`${name} with an AsyncOptional.empty()`, async function () {
      const r = await Result.fromPromise(action(AsyncOptional.empty() as any));
      nulled(r.getEither());
    });
  });

  it("Can pick a field from an object", async () => {
    const result = await AsyncOptional.of(Promise.resolve({a: 1}))
      .pick("a")
      .orElse("not present");

    expect(result).toEqual(1);
  });

  it('handles invocation', async () => {
    const fromSync = Optional.invoke(() => 'a');
    expect(fromSync).toEqual(Optional.of('a'));
    const fromAsync = await AsyncOptional.invoke(async () => 'a');
    expect(await fromAsync).toEqual(Optional.of('a'));



  })
});

declare const value: string | null
declare const func: () => typeof value
declare const promise: Promise<typeof value>
declare const asyncFunc: () => typeof promise

declare const expectedAsync: AsyncOptional<string>
declare const expected: Optional<string>

declare const stringOrNumberAsync: AsyncOptional<string | number>
declare const stringOrNumber: Optional<string | number>

declare const obj: {present: string, maybe?: number | null}

class User {
  constructor(private userId: string) {}
}

describe('type tests', () => {


  // Go through each of the tests above and ensure the types are as expected
  it.skip('should infer types correctly', async () => {
    // empty
    expectTypeOf(AsyncOptional.empty<string>()).toEqualTypeOf<AsyncOptional<string>>()
    expectTypeOf(Optional.empty<string>()).toEqualTypeOf<Optional<string>>()

    // invoke
    expectTypeOf(AsyncOptional.invoke(asyncFunc)).toEqualTypeOf(expectedAsync)
    expectTypeOf(Optional.invoke(func)).toEqualTypeOf(expected)

    // of
    expectTypeOf(AsyncOptional.of(promise)).toEqualTypeOf(expectedAsync)
    expectTypeOf(Optional.of(value)).toEqualTypeOf(expected)

    // map
    expectTypeOf(expectedAsync.map(v => v.length)).toEqualTypeOf<AsyncOptional<number>>()
    expectTypeOf(expected.map(v => v.length)).toEqualTypeOf<Optional<number>>()

    // orGet
    expectTypeOf(expectedAsync.orGet(() => 1)).toEqualTypeOf<Promise<string | number>>()
    expectTypeOf(expected.orGet(() => 1)).toEqualTypeOf<string | number>()


    // flatMap
    expectTypeOf(expectedAsync.mapAsync(async v => v.length)).toEqualTypeOf<AsyncOptional<number>>()
    expectTypeOf(expected.mapAsync(async v => v.length)).toEqualTypeOf<AsyncOptional<number>>()

    // Promise handling
    expectTypeOf(await expectedAsync).toEqualTypeOf<Optional<string>>()
    expectTypeOf(await expected).toEqualTypeOf<Optional<string>>()
    expectedAsync.then((a) => {
      expectTypeOf(a).toEqualTypeOf<Optional<string>>()
      return a
    }, (b) => {
      expectTypeOf(b).toEqualTypeOf<any>()
    })


    // instanceOf
    expectTypeOf(expectedAsync.instanceOf(User)).toEqualTypeOf<AsyncOptional<User>>()
    expectTypeOf(expected.instanceOf(User)).toEqualTypeOf<Optional<User>>()

    // tap
    expectTypeOf(expectedAsync.tap(v => v.length)).toEqualTypeOf<AsyncOptional<string>>()
    expectTypeOf(expected.tap(v => v.length)).toEqualTypeOf<Optional<string>>

    // tapAsync
    expectTypeOf(expectedAsync.tapAsync(async v => v.length)).toEqualTypeOf<AsyncOptional<string>>()
    expectTypeOf(expected.tapAsync(async v => v.length)).toEqualTypeOf<AsyncOptional<string>>



    // zip
    expectTypeOf(expectedAsync.zip(
      AsyncOptional.of(Promise.resolve('a' as const)),
      Optional.of('b' as const),
      Promise.resolve(Optional.of('c' as const))
    )).toEqualTypeOf<AsyncOptional<[string, 'a', 'b', 'c']>>()
    expectTypeOf(expected.zip(
      Optional.of('a' as const),
      Optional.of('b' as const),
      Optional.of('c' as const)
    )).toEqualTypeOf<Optional<[string, 'a', 'b', 'c']>>()


    // defaultTo
    expectTypeOf(expectedAsync.defaultTo(1)).toEqualTypeOf<AsyncOptional<string | number>>()
    expectTypeOf(expected.defaultTo(1)).toEqualTypeOf<PresentOptional<string> | PresentOptional<number>>()

    // defaultGet
    expectTypeOf(expectedAsync.defaultGet(() => 1)).toEqualTypeOf<AsyncOptional<string | number>>()
    expectTypeOf(expected.defaultGet(() => 1)).toEqualTypeOf<PresentOptional<string> | PresentOptional<number>>()

    // defaultGetFlatAsync
    expectTypeOf(expectedAsync.defaultGetAsync(async () => 1)).toEqualTypeOf<AsyncOptional<string | number>>()
    expectTypeOf(expected.defaultGetAsync(async () => 1)).toEqualTypeOf<AsyncOptional<string | number>>()

    // expectTypeOf(expected.defaultGetFlatAsync(async () => Optional.of(1))).toEqualTypeOf<AsyncOptional<string | number>>()



    // filter
    expectTypeOf(expectedAsync.filter(v => v.length > 1)).toEqualTypeOf<AsyncOptional<string>>()
    expectTypeOf(expected.filter(v => v.length > 1)).toEqualTypeOf<Optional<string>>()

    // filter predicate
    expectTypeOf(expectedAsync.filter((v): v is 'a' => v.length === 5)).toEqualTypeOf<AsyncOptional<'a'>>()
    expectTypeOf(expected.filter((v): v is 'a' => v.length === 5)).toEqualTypeOf<Optional<'a'>>()

    // filterNot
    expectTypeOf(expectedAsync.filterNot(v => v.length > 1)).toEqualTypeOf<AsyncOptional<string>>()
    expectTypeOf(expected.filterNot(v => v.length > 1)).toEqualTypeOf<Optional<string>>()

    //filterNotPredicate
    expectTypeOf(stringOrNumberAsync.filterNot((v): v is number => typeof v === 'number')).toEqualTypeOf<AsyncOptional<string>>()
    expectTypeOf(stringOrNumber.filterNot((v): v is number => typeof v === 'number')).toEqualTypeOf<Optional<string>>()


    // pick
    expectTypeOf(AsyncOptional.of(Promise.resolve(obj)).pick('present')).toEqualTypeOf<AsyncOptional<string>>()
    expectTypeOf(Optional.of(obj).pick('present')).toEqualTypeOf<Optional<string>>()

    // pick with maybe
    expectTypeOf(AsyncOptional.of(Promise.resolve(obj)).pick('maybe')).toEqualTypeOf<AsyncOptional<number>>()
    expectTypeOf(Optional.of(obj).pick('maybe')).toEqualTypeOf<Optional<number>>()


    // flatMap
    expectTypeOf(expectedAsync.flatMap(v => Optional.of(v.length))).toEqualTypeOf<AsyncOptional<number>>()
    expectTypeOf(expected.flatMap(v => Optional.of(v.length))).toEqualTypeOf<Optional<number>>()

    // flatMapAsync
    expectTypeOf(expectedAsync.flatMapAsync(async v => Optional.of(v.length))).toEqualTypeOf<AsyncOptional<number>>()
    expectTypeOf(expected.flatMapAsync(async v => Optional.of(v.length))).toEqualTypeOf<AsyncOptional<number>>()
    expectTypeOf(expected.flatMapAsync(v => AsyncOptional.of(Promise.resolve(v.length)))).toEqualTypeOf<AsyncOptional<number>>()
    expectTypeOf(expectedAsync.flatMapAsync(v => AsyncOptional.of(Promise.resolve(v.length)))).toEqualTypeOf<AsyncOptional<number>>()

    // orElse
    expectTypeOf(await expectedAsync.orElse(2)).toEqualTypeOf<string | number>()
    expectTypeOf(expected.orElse(2)).toEqualTypeOf<string | number>()

    // orThrow
    expectTypeOf(await expectedAsync.orThrow(() => new Error('no'))).toEqualTypeOf<string>()
    expectTypeOf(expected.orThrow(() => new Error('no'))).toEqualTypeOf<string>()

    // toArray
    expectTypeOf(await expectedAsync.toArray()).toEqualTypeOf<string[]>()
    expectTypeOf(await expected.toArray()).toEqualTypeOf<string[]>()

    // asJSON
    expectTypeOf(await expectedAsync.toJSON()).toEqualTypeOf<string | null>()
    expectTypeOf(expected.toJSON()).toEqualTypeOf<string | null>()
  })

})


