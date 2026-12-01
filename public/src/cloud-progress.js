import { emptyProgress } from './progress.js';

const key = 'lapwing-studio.google-sync.v1';
const endpoint = './api/lapwing?action=';
const clone = value => structuredClone(value);
const fields = ['attempts', 'correct', 'millis'];
const tables = ['targets', 'chords'];
const sameEntry = entry => JSON.stringify(entry);

function addCounts(output, current, previous = {}) {
  for (const field of fields) output[field] += Math.max(0, current[field] - (previous[field] ?? 0));
  for (const [stroke, count] of Object.entries(current.confused)) {
    const delta = count - (previous.confused?.[stroke] ?? 0);
    if (delta > 0) output.confused[stroke] = (output.confused[stroke] ?? 0) + delta;
  }
}

function foldEvents(output, current) {
  for (const [id, time] of Object.entries(current.mastered)) output.mastered[id] = Math.min(output.mastered[id] ?? time, time);
  output.started ||= current.started;
  const history = new Map([...output.history, ...current.history].map(entry => [sameEntry(entry), entry]));
  output.history = [...history.values()].sort((a, b) => b.time - a.time).slice(0, 100);
}

export function captureContribution(own, previous, current) {
  foldEvents(own, current);
  for (const table of tables) {
    for (const [id, stat] of Object.entries(current[table])) {
      const before = previous[table][id];
      if (stat.attempts <= (before?.attempts ?? 0)) continue;
      const output = own[table][id] ??= { attempts: 0, correct: 0, millis: 0, confused: {} };
      addCounts(output, stat, before);
      Object.assign(output, { streak: stat.streak, due: stat.due, updated: stat.updated ?? Date.now() });
    }
  }
  return own;
}

export function combineContributions(snapshots) {
  const result = emptyProgress();
  for (const state of snapshots) {
    foldEvents(result, state);
    for (const table of tables) {
      for (const [id, stat] of Object.entries(state[table])) {
        const output = result[table][id] ??= { attempts: 0, correct: 0, millis: 0, confused: {} };
        addCounts(output, stat);
        if ((stat.updated ?? 0) >= (output.updated ?? 0)) {
          Object.assign(output, { streak: stat.streak, due: stat.due, updated: stat.updated ?? 0 });
        }
      }
    }
  }
  return result;
}

export function createCloudSync({ storage, initial, onUpdate, onStatus, fetcher = fetch, locks = globalThis.navigator?.locks }) {
  const readLink = () => {
    try { return JSON.parse(storage.getItem(key)); } catch { return null; }
  };
  let link = readLink();
  let baseline = clone(initial);
  let authenticated = false;
  let current = initial;
  let version = 0;
  let uploaded = -1;
  let timer;
  let active;
  let stopped = false;
  const persist = () => storage.setItem(key, JSON.stringify(link));

  function capture(state) {
    current = state;
    if (link) {
      link = readLink() ?? link;
      captureContribution(link.own, baseline, state);
      try { persist(); } catch { onStatus('Cloud changes are waiting to upload'); }
      version++;
      if (!stopped) schedule(800);
    }
    baseline = clone(state);
  }

  function schedule(delay) {
    clearTimeout(timer);
    timer = setTimeout(sync, delay);
  }

  async function request(action, body) {
    const result = await fetcher(endpoint + action, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(12000)
    });
    if (result.status === 401) return null;
    if (result.status === 409) throw Error('This browser is linked to another Google account. Use the original account or a separate browser profile.');
    if (!result.ok) throw Error('Cloud sync unavailable · progress saved locally');
    return result.json();
  }

  async function exchange() {
    const selected = readLink() ?? link;
    if (selected) link = selected;
    const syncedVersion = version;
    let data = await request('sync', link && (uploaded !== version || locks)
      ? { owner: link.owner, device: link.device, snapshot: link.own } : {});
    if (!data) {
      authenticated = false;
      stopped = true;
      onStatus(link ? 'Sign in again to sync saved progress.' : 'Progress is saved on this device');
      return false;
    }
    authenticated = true;
    if (!link) {
      if (!storage) throw Error('Enable browser storage to sync progress.');
      link = { owner: data.id, device: crypto.randomUUID(), own: captureContribution(emptyProgress(), emptyProgress(), current) };
      persist();
      data = await request('sync', { owner: link.owner, device: link.device, snapshot: link.own });
      if (!data) throw Error('Sign in again to sync saved progress.');
    }
    link = readLink() ?? link;
    const remote = data.devices.filter(row => row.device !== link.device).map(row => row.snapshot)
      .filter(snapshot => snapshot?.version === 1 && snapshot.mastered && snapshot.chords && snapshot.targets && Array.isArray(snapshot.history));
    const combined = combineContributions([...remote, link.own]);
    Object.assign(current, {
      started: combined.started, mastered: combined.mastered, targets: combined.targets,
      chords: combined.chords, history: combined.history
    });
    baseline = clone(current);
    uploaded = syncedVersion;
    onUpdate(current);
    onStatus(uploaded === version ? 'Cloud backup up to date' : 'Changes waiting to sync');
    return true;
  }

  function sync(force = false) {
    if (force) stopped = false;
    if (stopped) return Promise.resolve(false);
    if (active) return active;
    active = (async () => {
      if (link || force) onStatus('Syncing…');
      try {
        return await (locks ? locks.request(key, exchange) : exchange());
      } catch (error) {
        onStatus(error.message?.startsWith('This browser') || error.message?.startsWith('Enable browser')
          ? error.message : 'Cloud sync unavailable · progress saved locally');
        return false;
      } finally {
        active = null;
        if (authenticated && uploaded !== version) schedule(10000);
      }
    })();
    return active;
  }

  return {
    capture, sync, connected: () => authenticated,
    async signOut() {
      stopped = true;
      clearTimeout(timer);
      if (active) await active;
      try {
        await request('sign-out', {});
        authenticated = false;
        onStatus('Signed out · progress saved on this device');
      } catch {
        stopped = false;
        onStatus('Could not sign out. Try again.');
      }
    }
  };
}
