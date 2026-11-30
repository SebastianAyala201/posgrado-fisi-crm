// Traducción entre la API (inglés, snake_case) y el dominio del frontend (español).
import { MOTIVOS_NO_CONVERSION } from '../domain/catalogos';
import type { Canal, EtapaId, Interesado, MedioContacto, NuevoRegistro, TipoInteraccion } from '../domain/tipos';

const inv = <K extends string, V extends string>(o: Record<K, V>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [v, k])) as Record<V, K>;

export const ETAPA_API: Record<EtapaId, string> = {
  nuevo: 'new', contactado: 'contacted', seguimiento: 'follow_up', inscrito: 'enrolled',
  examen: 'exam', entrevista: 'interview', admitido: 'admitted', no_convertido: 'lost',
};
export const CANAL_API: Record<Canal, string> = {
  Facebook: 'facebook', Instagram: 'instagram', LinkedIn: 'linkedin', TikTok: 'tiktok', WhatsApp: 'whatsapp', Web: 'web', Referido: 'referral',
};
export const MEDIO_API: Record<MedioContacto, string> = { whatsapp: 'whatsapp', correo: 'email', llamada: 'phone' };
export const TIPO_API: Record<TipoInteraccion, string> = { WhatsApp: 'whatsapp', Llamada: 'call', Correo: 'email', 'Nota interna': 'note' };
const MOTIVOS_API = ['cost', 'schedule', 'other_university', 'requirements', 'postponed', 'unresponsive'];
export const MOTIVO_API: Record<string, string> = Object.fromEntries(MOTIVOS_NO_CONVERSION.map((m, i) => [m, MOTIVOS_API[i]]));

const ETAPA = inv(ETAPA_API), CANAL = inv(CANAL_API), MEDIO = inv(MEDIO_API), TIPO = inv(TIPO_API), MOTIVO = inv(MOTIVO_API);

/* eslint-disable @typescript-eslint/no-explicit-any */
export function leadAInteresado(l: any): Interesado {
  return {
    id: l.id,
    nombres: l.first_name,
    apellidos: l.last_name,
    correo: l.email || '',
    telefono: (l.phone || '').replace(/^\+51/, ''),
    programa: l.program ?? 'orientacion',
    canal: CANAL[l.channel] ?? 'Web',
    medio: MEDIO[l.preferred_contact] ?? 'whatsapp',
    mensaje: l.message || undefined,
    promociones: !!l.promo_opt_in,
    etapa: ETAPA[l.stage] ?? 'nuevo',
    motivo: l.loss_reason ? MOTIVO[l.loss_reason] ?? l.loss_reason : null,
    creado: l.created_at,
    ultimoContacto: l.last_activity_at,
    primerContacto: l.first_contacted_at ?? null,
    recordatorio: l.follow_up_at,
    horasPrimeraRespuesta: l.first_response_hours,
    interacciones: (l.notes || []).map((n: any) => ({ id: String(n.id), tipo: TIPO[n.kind] ?? 'Nota interna', texto: n.body, fecha: n.created_at, autor: n.author })),
    historial: (l.transitions || []).map((t: any) => ({
      de: t.from_stage ? ETAPA[t.from_stage] : null, a: ETAPA[t.to_stage], fecha: t.created_at, autor: t.actor,
      motivo: t.loss_reason ? MOTIVO[t.loss_reason] : undefined,
    })),
    consentimiento: { fecha: l.consent?.at ?? l.created_at, version: l.consent?.version ?? '' },
  };
}

export function registroAApi(d: NuevoRegistro & { promociones?: boolean }) {
  return {
    first_name: d.nombres, last_name: d.apellidos, email: d.correo, phone: d.telefono,
    program: d.programa, channel: CANAL_API[d.canal], preferred_contact: MEDIO_API[d.medio],
    message: d.mensaje ?? '', consent: true, promo_opt_in: !!d.promociones,
  };
}
