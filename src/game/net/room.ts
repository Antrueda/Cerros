import type { DataConnection, Peer } from 'peerjs';
import { InOrder } from './blend';
import { updateIfOutdated } from './latestVersion';

/** Dos navegadores se encuentran con un código corto en el servidor público de PeerJS y luego hablan directo. */
const PREFIX = 'cerrosdeceniza-';
/** Sin letras ni números que se parezcan. */
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 5;
const PING_MS = 500;
/** Cargar un barrio puede congelar un equipo lento varios segundos, y en el celular se cambia de aplicación. */
const LOST_MS = 45_000;
const JOIN_MS = 20_000;
/** Con esto sin salir por la red, se saltan fotos del juego en vez de hacer fila. */
const CROWDED = 64_000;

const NO_ROUTE = 'No se pudo conectar: la red de uno de los dos no deja pasar la conexión directa. Prueben con otra red, por ejemplo con datos móviles.';
const NO_ROOM = 'No hay ninguna sala con ese código. Revisa que tu compañero la tenga abierta.';
const FULL = 'Esa sala ya está completa.';
const GONE = 'Tu compañero cerró la sala.';
const LOST = 'Se perdió la conexión con tu compañero.';

const ICE: RTCIceServer[] = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
// Lo que va aquí se puede leer en la página publicada: solo una cuenta gratuita y con tope.
if (import.meta.env.VITE_TURN_URLS) {
  ICE.push({ urls: import.meta.env.VITE_TURN_URLS.split(','), username: import.meta.env.VITE_TURN_USERNAME, credential: import.meta.env.VITE_TURN_CREDENTIAL });
}

/** Servidor intermedio con claves de corta vida (el programa de Cloudflare); si no hay o falla, los de arriba. */
async function findIce(): Promise<RTCIceServer[]> {
  if (!import.meta.env.VITE_ICE_URL) return ICE;
  try {
    const answer = await fetch(import.meta.env.VITE_ICE_URL, { signal: AbortSignal.timeout(5000) });
    const { iceServers } = await answer.json();
    if (answer.ok && Array.isArray(iceServers) && iceServers.length) return iceServers;
  } catch (err) {
    console.warn('El servidor intermedio no respondió', err);
  }
  return ICE;
}

export interface RoomState {
  status: 'opening' | 'waiting' | 'joining' | 'connected' | 'closed';
  host: boolean;
  code: string;
  error: string | null;
  pingMs: number;
}

export interface RoomEvents {
  onChange(state: RoomState): void;
  /** Entró el otro jugador. */
  onJoin(): void;
  /** El otro se fue; quien creó la sala la conserva abierta. */
  onLeave(): void;
  /** Foto del juego: se puede perder o llegar tarde, y entonces no llega. */
  onSnap(data: unknown): void;
  /** Algo que pasó: siempre llega, una vez y en orden. */
  onEvent(data: unknown): void;
}

type Wire =
  | { k: 'hola'; build: string }
  | { k: 'llena' }
  | { k: 'ping' | 'pong'; at: number }
  | { k: 's'; n: number; d: unknown }
  | { k: 'e'; n: number; d: unknown };

export const cleanCode = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(CODE_LENGTH)), (n) => LETTERS[n % LETTERS.length]).join('');
/** Milésimas: basta para ver bien y ocupa la mitad. */
const short = (_: string, v: unknown) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);

export class Room {
  state: RoomState;
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private pingTimer = 0;
  private joinTimer = 0;
  private lastHeard = 0;
  private snapOut = 0;
  private snapIn = -1;
  private eventOut = 0;
  private inbox = new InOrder();
  private greeted = false;
  /** Sucesos que se adelantaron al saludo. */
  private early: Wire[] = [];
  private closed = false;

  constructor(host: boolean, code: string, private readonly on: RoomEvents) {
    this.state = { status: host ? 'opening' : 'joining', host, code, error: null, pingMs: 0 };
    window.addEventListener('pagehide', this.leave);
    void updateIfOutdated(code).then((updating) => {
      if (!updating && !this.closed) void this.open();
    });
  }

  private update(patch: Partial<RoomState>) {
    this.state = { ...this.state, ...patch };
    this.on.onChange(this.state);
  }

  private async open() {
    let found;
    try {
      found = await Promise.all([import('peerjs'), findIce()]);
    } catch {
      return this.fail('No se pudo cargar lo necesario para jugar en línea. Revisa tu conexión y vuelve a intentarlo.');
    }
    if (this.closed) return;
    const [{ Peer: PeerClass }, iceServers] = found;
    const { host } = this.state;
    const code = host ? newCode() : this.state.code;
    // Solo para probar sin internet: VITE_PEER_SERVER=host:puerto
    const [at, port] = (import.meta.env.VITE_PEER_SERVER as string | undefined)?.split(':') ?? [];
    const options = { config: { iceServers }, ...(at && { host: at, port: Number(port), secure: false }) };
    const peer = host ? new PeerClass(PREFIX + code, options) : new PeerClass(options);
    this.peer = peer;
    peer.on('open', () => {
      if (this.closed || this.conn) return;
      if (host) return this.update({ status: 'waiting', code });
      this.joinTimer = window.setTimeout(() => this.fail(NO_ROUTE), JOIN_MS);
      const conn = peer.connect(PREFIX + code, { serialization: 'raw', reliable: false });
      this.attach(conn);
      conn.on('open', () => this.connected());
    });
    peer.on('connection', (conn) => {
      // El puesto se ocupa cuando la conexión abre: un intento fallido deja la sala esperando.
      conn.on('open', () => {
        if (!this.conn && host && !this.closed) {
          this.attach(conn);
          this.connected();
        } else {
          conn.send(JSON.stringify({ k: 'llena' } satisfies Wire));
          window.setTimeout(() => conn.close(), 1000);
        }
      });
    });
    peer.on('disconnected', () => {
      // Se cayó el punto de encuentro, no la partida; quien creó la sala lo necesita para que alguien entre.
      if (!this.closed && !peer.destroyed && (host || !this.conn)) window.setTimeout(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect(); }, 3000);
    });
    peer.on('error', (err) => {
      if (this.closed) return;
      if (err.type === 'unavailable-id' && this.state.status === 'opening') {
        peer.destroy();
        void this.open();
      } else if (err.type === 'peer-unavailable') this.fail(NO_ROOM);
      else if (err.type === 'browser-incompatible') this.fail('Este navegador no permite jugar de a dos. Prueba con Chrome.');
      else if (this.state.status === 'opening' || (this.state.status === 'joining' && !this.conn)) this.fail('No se pudo llegar al servidor que une a los jugadores. Revisa tu conexión y vuelve a intentarlo.');
    });
  }

  private attach(conn: DataConnection) {
    this.conn = conn;
    this.snapIn = -1;
    this.snapOut = this.eventOut = 0;
    this.inbox = new InOrder();
    this.greeted = false;
    this.early = [];
    conn.on('data', (data) => {
      if (this.conn !== conn || typeof data !== 'string') return;
      this.lastHeard = performance.now();
      try {
        this.read(JSON.parse(data) as Wire);
      } catch (err) {
        console.warn('Mensaje de la sala ilegible', err);
      }
    });
    conn.on('close', () => this.dropped(conn, GONE));
    conn.on('error', () => this.dropped(conn, LOST));
  }

  private connected() {
    window.clearTimeout(this.joinTimer);
    this.lastHeard = performance.now();
    this.write({ k: 'hola', build: __BUILD_ID__ });
    const conn = this.conn!;
    window.clearInterval(this.pingTimer);
    this.pingTimer = window.setInterval(() => {
      if (performance.now() - this.lastHeard > LOST_MS) this.dropped(conn, LOST);
      else this.write({ k: 'ping', at: performance.now() });
    }, PING_MS);
  }

  /** Si se va el invitado, la sala sigue abierta; si se va quien la creó, se acabó. */
  private dropped(conn: DataConnection, why: string) {
    if (this.closed || this.conn !== conn) return;
    if (!this.state.host) return this.fail(this.state.status === 'joining' ? NO_ROUTE : why);
    window.clearInterval(this.pingTimer);
    this.conn = null;
    conn.close();
    const was = this.greeted;
    this.greeted = false;
    this.update({ status: 'waiting', pingMs: 0 });
    if (was) this.on.onLeave();
  }

  private write(w: Wire) {
    if (this.conn?.open) this.conn.send(JSON.stringify(w, short));
  }

  /** Todo esto lo escribió el otro navegador. */
  private read(w: Wire) {
    if (w.k === 'hola') {
      if (w.build !== __BUILD_ID__) {
        const why = 'Los dos tienen versiones distintas del juego. Recarguen la página y abran otra sala.';
        // Que el otro alcance a recibir el saludo y se entere por su cuenta.
        window.setTimeout(() => { this.fail(why); void updateIfOutdated(''); }, 400);
        return;
      }
      if (this.greeted) return;
      this.greeted = true;
      this.update({ status: 'connected' });
      this.on.onJoin();
      for (const e of this.early.splice(0)) this.read(e);
    } else if (w.k === 'llena') this.fail(FULL);
    else if (w.k === 'ping') this.write({ k: 'pong', at: Number(w.at) });
    else if (w.k === 'pong') {
      const ms = performance.now() - w.at;
      if (ms >= 0) this.update({ pingMs: Math.round(this.state.pingMs ? this.state.pingMs * 0.8 + ms * 0.2 : ms) });
    } else if (w.k === 's') {
      if (!this.greeted || !(w.n > this.snapIn)) return;
      this.snapIn = w.n;
      this.on.onSnap(w.d);
    } else if (w.k === 'e') {
      if (!this.greeted) this.early.push(w);
      else for (const d of this.inbox.take(w.n, w.d)) this.on.onEvent(d);
    }
  }

  get linked() {
    return this.greeted;
  }

  snap(d: unknown) {
    if (!this.greeted || (this.conn?.dataChannel?.bufferedAmount ?? 0) > CROWDED) return;
    this.write({ k: 's', n: this.snapOut++, d });
  }

  event(d: unknown) {
    if (this.greeted) this.write({ k: 'e', n: this.eventOut++, d });
  }

  private fail(error: string) {
    if (this.closed) return;
    const was = this.greeted;
    this.leave();
    this.update({ status: 'closed', error });
    if (was) this.on.onLeave();
  }

  leave = () => {
    this.closed = true;
    this.greeted = false;
    window.clearInterval(this.pingTimer);
    window.clearTimeout(this.joinTimer);
    window.removeEventListener('pagehide', this.leave);
    this.conn?.close();
    this.peer?.destroy();
  };
}
