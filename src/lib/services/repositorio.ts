// Patrón Repository: las pantallas dependen de esta interfaz, no de dónde vienen los datos.
// - RepositorioLocal: modo demo (semana 13), datos de prueba en el navegador.
// - RepositorioHttp: API de Django REST (semanas 14-15), se activa con NEXT_PUBLIC_API_URL.
import { generarInteresados } from '../data/mock';
import { modeloLocal, predecir, pronosticar, type Modelo } from '../ia/modelo';
import { responderLocal } from '../ia/asistente';
import HISTORICO_DEMO from '../ia/historico-demo.json';
import { esPostulante } from '../domain/catalogos';
import { ETAPA_API, MOTIVO_API, TIPO_API, leadAInteresado, registroAApi } from './mapeo';
import { VERSION_CONSENTIMIENTO } from '../domain/catalogos';
import { puedeMover, requiereMotivo } from '../domain/embudo';
import type { Analitica, EtapaId, Interesado, Interaccion, MensajeChat, NuevoRegistro, Prediccion, Pronostico, Sesion, TipoInteraccion } from '../domain/tipos';

export interface Predicciones { pronostico: Pronostico; leads: Record<string, Prediccion> }
export interface RespuestaChat { respuesta: string; fuente: 'llm' | 'faq' }

export interface Repositorio {
  listar(): Promise<Interesado[]>;
  registrar(datos: NuevoRegistro): Promise<{ id: string }>;
  cambiarEtapa(id: string, etapa: EtapaId, motivo?: string): Promise<Interesado>;
  agregarInteraccion(id: string, tipo: TipoInteraccion, texto: string): Promise<Interesado>;
  programarRecordatorio(id: string, fecha: string | null): Promise<Interesado>;
  login(usuario: string, clave: string): Promise<Sesion>;
  // IA y analítica (semana 15)
  predicciones(): Promise<Predicciones>;
  modelo(): Promise<Modelo>;
  analitica(): Promise<Analitica>;
  chat(mensajes: MensajeChat[]): Promise<RespuestaChat>;
}

const CLAVE = 'crm-upg-v6';
const espera = (ms = 120) => new Promise((r) => setTimeout(r, ms));

class RepositorioLocal implements Repositorio {
  private cache: Interesado[] | null = null;

  private datos(): Interesado[] {
    if (this.cache) return this.cache;
    try {
      const raw = typeof window !== 'undefined' ? window.localStorage.getItem(CLAVE) : null;
      this.cache = raw ? JSON.parse(raw) : generarInteresados();
    } catch {
      this.cache = generarInteresados();
    }
    return this.cache!;
  }

  private guardar(lista: Interesado[]) {
    this.cache = lista;
    try { window.localStorage.setItem(CLAVE, JSON.stringify(lista)); } catch { /* sin almacenamiento */ }
  }

  private actualizar(id: string, f: (x: Interesado) => Interesado) {
    const lista = this.datos().map((x) => (x.id === id ? f(x) : x));
    this.guardar(lista);
    return lista.find((x) => x.id === id)!;
  }

  async listar() { await espera(); return [...this.datos()]; }

  async registrar(d: NuevoRegistro) {
    await espera(400);
    const lista = this.datos();
    // Deduplicación por correo o teléfono (como register_lead() del backend)
    const existente = lista.find((x) => x.correo.toLowerCase() === d.correo.toLowerCase() || x.telefono === d.telefono);
    if (existente) return { id: existente.id };
    const ahora = new Date().toISOString();
    const nuevo: Interesado = {
      ...d,
      id: String(Math.max(1000, ...lista.map((x) => +x.id)) + 1),
      etapa: 'nuevo', motivo: null, creado: ahora, ultimoContacto: null, recordatorio: null,
      horasPrimeraRespuesta: null, interacciones: [],
      historial: [{ de: null, a: 'nuevo', fecha: ahora, autor: 'Formulario web' }],
      consentimiento: { fecha: ahora, version: VERSION_CONSENTIMIENTO },
    };
    this.guardar([nuevo, ...lista]);
    return { id: nuevo.id };
  }

  async cambiarEtapa(id: string, etapa: EtapaId, motivo?: string) {
    await espera(80);
    const x = this.datos().find((i) => i.id === id);
    if (!x) throw new Error('Interesado no encontrado');
    if (!puedeMover(x.etapa, etapa)) throw new Error('Transición no permitida');
    if (requiereMotivo(etapa) && !motivo) throw new Error('Se requiere un motivo');
    return this.actualizar(id, (i) => ({
      ...i,
      etapa,
      motivo: etapa === 'no_convertido' ? motivo! : null,
      recordatorio: etapa === 'admitido' || etapa === 'no_convertido' ? null : i.recordatorio,
      historial: [{ de: i.etapa, a: etapa, fecha: new Date().toISOString(), autor: 'Mesa de admisión', motivo }, ...i.historial],
    }));
  }

  async agregarInteraccion(id: string, tipo: TipoInteraccion, texto: string) {
    await espera(80);
    const nueva: Interaccion = { id: `${id}-${Date.now()}`, tipo, texto, fecha: new Date().toISOString(), autor: 'Mesa de admisión' };
    return this.actualizar(id, (i) => ({
      ...i,
      interacciones: [nueva, ...i.interacciones],
      ultimoContacto: nueva.fecha,
      horasPrimeraRespuesta: i.horasPrimeraRespuesta ?? Math.max(1, Math.round((Date.now() - new Date(i.creado).getTime()) / 3_600_000)),
    }));
  }

  async programarRecordatorio(id: string, fecha: string | null) {
    await espera(60);
    return this.actualizar(id, (i) => ({ ...i, recordatorio: fecha }));
  }

  async login(usuario: string, clave: string): Promise<Sesion> {
    await espera(350);
    const cuentas: Record<string, Omit<Sesion, 'token'>> = {
      'personal@upg': { nombre: 'Mesa de admisión', rol: 'personal' },
      'director@upg': { nombre: 'Dirección de Posgrado', rol: 'director' },
    };
    if (cuentas[usuario] && clave === 'demo123') return { token: 'demo', ...cuentas[usuario] };
    throw new Error('Usuario o contraseña incorrectos');
  }

  async predicciones() {
    const lista = this.datos();
    const leads = Object.fromEntries(lista.map((x) => [x.id, predecir(x)]));
    return { leads, pronostico: pronosticar(lista, leads) };
  }

  async modelo() { return modeloLocal; }

  async analitica(): Promise<Analitica> {
    const lista = this.datos();
    const post = lista.filter((x) => esPostulante(x.etapa)).length;
    const horas = lista.map((x) => x.horasPrimeraRespuesta).filter((h): h is number => h != null).sort((a, b) => a - b);
    return {
      historico: [...HISTORICO_DEMO, {
        proceso: '2027-I', vigente: true, interesados: lista.length, postulantes: post,
        admitidos: lista.filter((x) => x.etapa === 'admitido').length,
        conversion: lista.length ? Math.round((post / lista.length) * 1000) / 10 : 0,
        mediana_horas_primera_respuesta: horas.length ? horas[Math.floor(horas.length / 2)] : null,
      }],
      proyeccion: null,
    };
  }

  async chat(mensajes: MensajeChat[]) {
    await espera(500);
    return { respuesta: responderLocal(mensajes[mensajes.length - 1].content), fuente: 'faq' as const };
  }

  reiniciar() { this.guardar(generarInteresados()); }
}

class RepositorioHttp implements Repositorio {
  constructor(private base: string) {}
  private token() { try { return JSON.parse(sessionStorage.getItem('crm-sesion') || '{}').token; } catch { return undefined; } }
  private async req<T>(ruta: string, init: RequestInit = {}): Promise<T> {
    const r = await fetch(`${this.base}/api/v1${ruta}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(this.token() ? { Authorization: `Bearer ${this.token()}` } : {}), ...init.headers },
    });
    if (r.status === 401 && ruta !== '/auth/token/' && typeof window !== 'undefined') {
      // Sesión vencida (el token dura 8 h): se vuelve a pedir el ingreso
      sessionStorage.removeItem('crm-sesion');
      if (window.location.pathname.startsWith('/portal')) window.location.href = '/portal/login/';
    }
    if (!r.ok) throw new Error((await r.json().catch(() => null))?.error?.message || `Error ${r.status}`);
    return r.json();
  }
  /* eslint-disable @typescript-eslint/no-explicit-any */
  async listar() { return (await this.req<any[]>('/leads/')).map(leadAInteresado); }
  async registrar(d: NuevoRegistro) { return this.req<{ id: string }>('/registrations/', { method: 'POST', body: JSON.stringify(registroAApi(d)) }); }
  async cambiarEtapa(id: string, etapa: EtapaId, motivo?: string) {
    return leadAInteresado(await this.req(`/leads/${id}/stage/`, { method: 'POST', body: JSON.stringify({ stage: ETAPA_API[etapa], loss_reason: motivo ? MOTIVO_API[motivo] : '' }) }));
  }
  async agregarInteraccion(id: string, tipo: TipoInteraccion, texto: string) {
    return leadAInteresado(await this.req(`/leads/${id}/notes/`, { method: 'POST', body: JSON.stringify({ kind: TIPO_API[tipo], body: texto }) }));
  }
  async programarRecordatorio(id: string, fecha: string | null) {
    return leadAInteresado(await this.req(`/leads/${id}/`, { method: 'PATCH', body: JSON.stringify({ follow_up_at: fecha }) }));
  }
  predicciones() { return this.req<Predicciones>('/ia/predictions/'); }
  modelo() { return this.req<Modelo>('/ia/model/'); }
  analitica() { return this.req<Analitica>('/reports/overview/'); }
  chat(mensajes: MensajeChat[]) { return this.req<RespuestaChat>('/ia/chat/', { method: 'POST', body: JSON.stringify({ messages: mensajes }) }); }
  async login(usuario: string, clave: string) {
    const t = await this.req<{ access: string; name: string; role: 'personal' | 'director' }>('/auth/token/', { method: 'POST', body: JSON.stringify({ username: usuario, password: clave }) });
    return { token: t.access, nombre: t.name, rol: t.role };
  }
}

const API = process.env.NEXT_PUBLIC_API_URL;
export const MODO_DEMO = !API;
export const repositorio: Repositorio & { reiniciar?: () => void } = API ? new RepositorioHttp(API) : new RepositorioLocal();
