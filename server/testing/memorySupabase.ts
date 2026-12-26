/**
 * An in-memory stand-in for the Supabase client, for engine tests.
 *
 * It keeps the semantics the engine relies on: reads hand back copies, writes
 * go through filters, inserts get an id. Tables live in `tables` so a test can
 * set a hand or a curse directly and read the result back.
 */
type Row = Record<string, any>;

export class MemorySupabase {
  tables: Record<string, Row[]> = {};
  private nextId = 0;

  table(name: string): Row[] {
    return (this.tables[name] ??= []);
  }

  from(name: string): MemoryQuery {
    return new MemoryQuery(this, name);
  }

  newId(): string {
    return `row-${String(++this.nextId).padStart(9, "0")}`; // sorts in the order made
  }
}

const copy = <T>(value: T): T => structuredClone(value);

class MemoryQuery implements PromiseLike<{ data: any; error: null }> {
  private op: "select" | "insert" | "update" | "delete" = "select";
  private payload: any;
  private filters: Array<(row: Row) => boolean> = [];
  private sort?: [string, boolean];
  private one = false;

  constructor(private db: MemorySupabase, private name: string) {}

  select(_columns = "*") { return this; }
  insert(payload: Row | Row[]) { this.op = "insert"; this.payload = payload; return this; }
  upsert(payload: Row | Row[]) { return this.insert(payload); }
  update(payload: Row) { this.op = "update"; this.payload = payload; return this; }
  delete() { this.op = "delete"; return this; }
  eq(key: string, value: unknown) { this.filters.push((r) => r[key] === value); return this; }
  in(key: string, values: unknown[]) { this.filters.push((r) => values.includes(r[key])); return this; }
  order(key: string, options?: { ascending?: boolean }) { this.sort = [key, options?.ascending !== false]; return this; }
  single() { this.one = true; return this; }
  maybeSingle() { this.one = true; return this; }

  private run(): { data: any; error: null } {
    const rows = this.db.table(this.name);
    if (this.op === "insert") {
      const added = (Array.isArray(this.payload) ? this.payload : [this.payload]).map((p: Row) => ({ id: this.db.newId(), ...copy(p) }));
      rows.push(...added);
      return { data: this.one ? copy(added[0]) : copy(added), error: null };
    }
    let hit = rows.filter((r) => this.filters.every((f) => f(r)));
    if (this.op === "delete") {
      const gone = new Set(hit);
      this.db.tables[this.name] = rows.filter((r) => !gone.has(r));
      return { data: null, error: null };
    }
    if (this.op === "update") for (const r of hit) Object.assign(r, copy(this.payload));
    if (this.sort) {
      const [key, ascending] = this.sort;
      hit = [...hit].sort((a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0) * (ascending ? 1 : -1));
    }
    return { data: this.one ? (hit[0] ? copy(hit[0]) : null) : copy(hit), error: null };
  }

  then<A = { data: any; error: null }, B = never>(
    onFulfilled?: ((value: { data: any; error: null }) => A | PromiseLike<A>) | null,
    onRejected?: ((reason: unknown) => B | PromiseLike<B>) | null
  ): PromiseLike<A | B> {
    try {
      return Promise.resolve(this.run()).then(onFulfilled, onRejected);
    } catch (error) {
      return Promise.reject(error).then(onFulfilled, onRejected);
    }
  }
}
