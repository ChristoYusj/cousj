// The planted and clean cases of console-table-write.yaml (design 06 R-2), run by `semgrep --test` in
// tools/ci/semgrep.ts. A comment line naming a rule after the word that marks a planted case is followed by a
// line that must be reported; one with the word for a clean case, by a line that must not. The scan leaves this
// folder out, and it is never compiled or linted.
declare const supabase: any;
declare const client: any;
declare const cache: any;
declare const items: any;

function inOneChain() {
  // ruleid: console-table-write
  void supabase.from('reports').insert({ id: 1 });
  // ruleid: console-table-write
  void supabase.from('profiles').update({ x: 1 }).eq('id', 1);
  // ruleid: console-table-write
  void supabase.from('trips').delete().eq('id', 1);
  // ruleid: console-table-write
  void client.from('blocks').upsert([]);
}

function splitFromItsChain() {
  const query = supabase.from('t');
  // ruleid: console-table-write
  query.insert({});
  // ruleid: console-table-write
  void supabase.from('t')['update']({});
  // ruleid: console-table-write
  void client['from']('t').insert({});
  // ruleid: console-table-write
  void this.api.client.from('t').delete().eq('id', 1);
}

function destructured() {
  // ruleid: console-table-write-destructured
  const { insert } = client.from('t');
  void insert({});
  // ruleid: console-table-write-destructured
  const { update: save } = client['from']('t');
  void save({});
  // ruleid: console-table-write-destructured
  let { delete: remove } = client.from('t');
  void remove();
}

function reads() {
  // ok: console-table-write
  void supabase.from('t').select('*');
  // ok: console-table-write-destructured
  const { select } = client.from('t');
  void select('*');
}

function otherUsesOfTheNames() {
  // ok: console-table-write
  void supabase.rpc('admin_resolve_report', { id: 1 });
  // ok: console-table-write
  cache.delete('key');
  const list = Array.from(items);
  // ok: console-table-write
  list.update(1);
  // ok: console-table-write
  void Buffer.from('x').update(1);
}
