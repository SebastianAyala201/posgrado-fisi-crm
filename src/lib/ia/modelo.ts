// Modelo de probabilidad de postulación (semana 15).
// Se entrena en el backend (scikit-learn, apps/ia/entrenamiento.py) y se exporta a modelo.json.
// Este archivo replica apps/ia/features.py y apps/ia/prediccion.py para que el modo demo
// prediga igual que la API, sin servidor.
import MODELO from './modelo.json';
import { esCerrada, esPostulante } from '../domain/catalogos';
import { CANAL_API, MEDIO_API } from '../services/mapeo';
import type { Interesado, Prediccion, Pronostico } from '../domain/tipos';

export type Modelo = typeof MODELO;
export const modeloLocal: Modelo = MODELO;

const CANALES = ['facebook', 'instagram', 'linkedin', 'tiktok', 'whatsapp', 'web', 'referral'];
const PROGRAMAS = ['mgti', 'msw', 'mia', 'madi', 'mcs', 'dis', 'ddt', 'orientacion'];
const MEDIOS = ['whatsapp', 'email', 'phone'];
const H = 3_600_000;
const ETIQUETAS: Record<string, string> = Object.fromEntries(MODELO.importancia.map((i) => [i.variable, i.etiqueta]));

function vector(x: Interesado, ahora: number): number[] {
  const creado = new Date(x.creado).getTime();
  const corte = Math.min(creado + MODELO.ventana_dias * 24 * H, ahora);
  const primer = x.primerContacto ? new Date(x.primerContacto).getTime()
    : x.horasPrimeraRespuesta != null ? creado + x.horasPrimeraRespuesta * H : null;
  const horas = primer != null && primer <= corte ? Math.max((primer - creado) / H, 0) : Math.max((corte - creado) / H, 0);
  const contactos = Math.min(x.interacciones.filter((i) => i.tipo !== 'Nota interna').map((i) => new Date(i.fecha).getTime()).filter((t) => t >= creado && t <= corte).length, 4);
  const canal = CANAL_API[x.canal], medio = MEDIO_API[x.medio], prog = PROGRAMAS.includes(x.programa) ? x.programa : 'orientacion';
  return [
    ...CANALES.map((c) => +(c === canal)), ...PROGRAMAS.map((p) => +(p === prog)), ...MEDIOS.map((m) => +(m === medio)),
    +!!x.mensaje?.trim(), +!!x.promociones, Math.log1p(Math.min(horas, MODELO.ventana_dias * 24)), contactos,
  ];
}

export function predecir(x: Interesado, ahora = Date.now()): Prediccion {
  if (esPostulante(x.etapa)) return { probabilidad: 1, nivel: 'postuló', factores: [] };
  if (esCerrada(x.etapa)) return { probabilidad: 0, nivel: 'cerrado', factores: [] };
  const p = MODELO.parametros;
  const v = vector(x, ahora);
  const aportes = v.map((val, i) => (p.coeficientes[i] * (val - p.media[i])) / p.desviacion[i]);
  let prob = 1 / (1 + Math.exp(-(p.intercepto + aportes.reduce((a, b) => a + b, 0))));
  const dias = (ahora - new Date(x.creado).getTime()) / (24 * H);
  const provisional = dias < MODELO.ventana_dias;
  if (provisional) {
    const w = Math.max(dias, 0) / MODELO.ventana_dias;
    prob = w * prob + (1 - w) * MODELO.datos.entrenamiento.tasa_postulacion;
  }
  const factores = p.variables
    .map((n, i) => ({ n, val: v[i], a: aportes[i] }))
    .sort((a, b) => Math.abs(b.a) - Math.abs(a.a))
    .filter(({ n, val, a }) => Math.abs(a) >= 0.08 && !(/^(canal|programa|medio)_/.test(n) && val === 0))
    .slice(0, 4)
    .map(({ n, val, a }) => {
      let f = ETIQUETAS[n];
      if (n === 'log_horas_primera_respuesta') { const h = Math.expm1(val); f = h >= 1 ? `Primera respuesta en ${Math.round(h)} h` : 'Respondido en menos de 1 h'; }
      else if (n === 'contactos_14d') f = val ? `${val} conversación(es) en sus primeros 14 días` : 'Aún sin conversaciones';
      else if (n === 'dejo_mensaje' && !val) f = 'No dejó mensaje';
      else if (n === 'acepta_promociones' && !val) f = 'No aceptó novedades';
      return { factor: f, efecto: a > 0 ? 'sube' as const : 'baja' as const, peso: Math.round(a * 100) / 100 };
    });
  const nivel = prob >= 0.4 ? 'alta' : prob >= 0.2 ? 'media' : 'baja';
  return { probabilidad: Math.round(prob * 1000) / 1000, nivel, provisional, factores };
}

export function pronosticar(lista: Interesado[], preds: Record<string, Prediccion>): Pronostico {
  let ya = 0, esperados = 0, abiertos = 0;
  const niveles = { alta: 0, media: 0, baja: 0 };
  for (const x of lista) {
    const p = preds[x.id];
    if (esPostulante(x.etapa)) ya++;
    else if (!esCerrada(x.etapa) && p) {
      esperados += p.probabilidad; abiertos++;
      if (p.nivel === 'alta' || p.nivel === 'media' || p.nivel === 'baja') niveles[p.nivel]++;
    }
  }
  const total = lista.length;
  return {
    interesados: total, postulantes_actuales: ya, abiertos,
    postulantes_esperados_de_abiertos: Math.round(esperados * 10) / 10,
    postulantes_proyectados: Math.round(ya + esperados),
    conversion_proyectada: total ? Math.round(((ya + esperados) / total) * 1000) / 10 : 0,
    abiertos_por_nivel: niveles,
  };
}
