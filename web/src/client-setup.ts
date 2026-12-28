// WARNING: a call newer than `build.target` (vite.config.ts) needs its core-js module here (decision 0074).
import "core-js/modules/es.array.at.js";
import "core-js/modules/es.array.find-last.js";
import "core-js/modules/es.array.to-reversed.js";
import "core-js/modules/es.array.to-sorted.js";
import "core-js/modules/es.array.with.js";
import "core-js/modules/es.map.group-by.js";
import "core-js/modules/es.object.has-own.js";
import "core-js/modules/es.string.at-alternative.js";
import "core-js/modules/es.string.replace-all.js";

// WARNING: a stand-in for `WeakRef` (Chrome 84), which ui-sdk needs to start and no polyfill can provide: it holds its target until the page is left.
class StrongRef<Target extends WeakKey> implements WeakRef<Target> {
  readonly [Symbol.toStringTag] = "WeakRef";

  readonly #target: Target;

  constructor(target: Target) {
    this.#target = target;
  }

  deref() {
    return this.#target;
  }
}

if (!("WeakRef" in globalThis)) {
  Object.assign(globalThis, { WeakRef: StrongRef });
}
