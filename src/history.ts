import type { SheetMove } from "./sheetOrder";

type Identified = { id: string };
type Position<T> = { index: number; value: T };
export type ObjectChange<T> = {
  id: string;
  before?: Position<T>;
  after?: Position<T>;
  updated: boolean;
};

// An image weighs megabytes and its text never changes in part: its length and
// its end tell two of them apart.
const shortenImage = (key: string, value: unknown) =>
  key === "src" && typeof value === "string"
    ? value.length + value.slice(-200)
    : value;

export class ObjectHistory<T extends Identified> {
  private steps: (ObjectChange<T>[] | SheetMove)[] = [];
  private index = 0;
  private fingerprints = new WeakMap<T, string>();

  constructor(private objects: T[]) {}

  get canUndo() {
    return this.index > 0;
  }

  get canRedo() {
    return this.index < this.steps.length;
  }

  private fingerprint(object: T) {
    let value = this.fingerprints.get(object);
    if (value === undefined) {
      // Strokes hold no image, and shortening would slow them down.
      value = JSON.stringify(
        object,
        "path" in object ? undefined : shortenImage,
      );
      this.fingerprints.set(object, value);
    }
    return value;
  }

  matches(objects: T[]) {
    return (
      objects.length === this.objects.length &&
      objects.every(
        (object, index) =>
          object.id === this.objects[index].id &&
          this.fingerprint(object) === this.fingerprint(this.objects[index]),
      )
    );
  }

  recordMove(move: SheetMove) {
    this.push(move);
  }

  private push(step: ObjectChange<T>[] | SheetMove) {
    this.steps.splice(this.index, this.steps.length, step);
    if (this.steps.length > 60) this.steps.shift();
    this.index = this.steps.length;
  }

  record(objects: T[]) {
    const before = new Map(
      this.objects.map((value, index) => [value.id, { index, value }]),
    );
    const after = new Map(
      objects.map((value, index) => [value.id, { index, value }]),
    );
    const commonBefore = [...before.keys()].filter((id) => after.has(id));
    const commonAfter = [...after.keys()].filter((id) => before.has(id));
    const moved = new Set(
      commonAfter.filter((id, index) => id !== commonBefore[index]),
    );
    const changes: ObjectChange<T>[] = [];
    for (const id of new Set([...before.keys(), ...after.keys()])) {
      const previous = before.get(id);
      const next = after.get(id);
      const updated =
        !!previous &&
        !!next &&
        this.fingerprint(previous.value) !== this.fingerprint(next.value);
      if (!previous || !next || updated || moved.has(id))
        changes.push({ id, before: previous, after: next, updated });
    }
    this.objects = objects;
    if (!changes.length) return false;
    this.push(changes);
    return true;
  }

  peek(direction: -1 | 1): readonly ObjectChange<T>[] | undefined {
    const step = this.steps[direction === -1 ? this.index - 1 : this.index];
    return Array.isArray(step) ? step : undefined;
  }

  peekMove(direction: -1 | 1) {
    const step = this.steps[direction === -1 ? this.index - 1 : this.index];
    return Array.isArray(step) ? undefined : step;
  }

  advance(direction: -1 | 1, objects = this.objects) {
    this.index += direction;
    this.objects = objects;
  }
}
