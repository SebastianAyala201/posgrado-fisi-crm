'use client';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { MODO_DEMO, repositorio, type Predicciones } from './services/repositorio';
import type { EtapaId, Interesado, NuevoRegistro, Sesion, TipoInteraccion } from './domain/tipos';

interface Store {
  interesados: Interesado[];
  predicciones: Predicciones | null;
  cargando: boolean;
  sesion: Sesion | null;
  sesionLista: boolean;
  error: string | null;
  login: (u: string, c: string) => Promise<void>;
  logout: () => void;
  registrar: (d: NuevoRegistro) => Promise<{ id: string }>;
  cambiarEtapa: (id: string, e: EtapaId, motivo?: string) => Promise<void>;
  agregarInteraccion: (id: string, t: TipoInteraccion, texto: string) => Promise<void>;
  programarRecordatorio: (id: string, f: string | null) => Promise<void>;
  reiniciarDemo: () => Promise<void>;
}

const Ctx = createContext<Store | null>(null);
const CLAVE_SESION = 'crm-sesion';

export function StoreProvider({ children }: { children: ReactNode }) {
  const [interesados, setInteresados] = useState<Interesado[]>([]);
  const [predicciones, setPredicciones] = useState<Predicciones | null>(null);
  const [cargando, setCargando] = useState(true);
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [sesionLista, setSesionLista] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Con la API real, la bandeja solo se pide con sesión iniciada (el sitio público no la necesita)
  const refrescar = useCallback(async (s: Sesion | null) => {
    if (!MODO_DEMO && !s) { setCargando(false); return; }
    try {
      setInteresados(await repositorio.listar());
      setError(null);
      repositorio.predicciones().then(setPredicciones).catch(() => setPredicciones(null));
    } catch (e) { setError((e as Error).message); }
    finally { setCargando(false); }
  }, []);

  useEffect(() => {
    let s: Sesion | null = null;
    try { const raw = sessionStorage.getItem(CLAVE_SESION); if (raw) s = JSON.parse(raw); } catch { /* sin sesión */ }
    setSesion(s);
    setSesionLista(true);
    refrescar(s);
  }, [refrescar]);

  const recargar = () => refrescar(sesion);
  const envolver = <A extends unknown[]>(f: (...a: A) => Promise<unknown>) => async (...a: A) => { await f(...a); await recargar(); };

  const value: Store = {
    interesados, predicciones, cargando, sesion, sesionLista, error,
    login: async (u, c) => {
      const s = await repositorio.login(u, c);
      setSesion(s);
      try { sessionStorage.setItem(CLAVE_SESION, JSON.stringify(s)); } catch { /* */ }
      setCargando(true);
      await refrescar(s);
    },
    logout: () => { setSesion(null); try { sessionStorage.removeItem(CLAVE_SESION); } catch { /* */ } },
    registrar: async (d) => { const r = await repositorio.registrar(d); await recargar(); return r; },
    cambiarEtapa: envolver((id: string, e: EtapaId, m?: string) => repositorio.cambiarEtapa(id, e, m)),
    agregarInteraccion: envolver((id: string, t: TipoInteraccion, x: string) => repositorio.agregarInteraccion(id, t, x)),
    programarRecordatorio: envolver((id: string, f: string | null) => repositorio.programarRecordatorio(id, f)),
    reiniciarDemo: async () => { repositorio.reiniciar?.(); await recargar(); },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore fuera de StoreProvider');
  return s;
}
