'use client';
import type { CSSProperties, ReactNode } from 'react';
import { etapa } from '@/lib/domain/catalogos';
import type { EtapaId, Prediccion } from '@/lib/domain/tipos';

export function EtapaBadge({ id }: { id: EtapaId }) {
  const e = etapa(id);
  return <span className="badge" style={{ '--c': e.color } as CSSProperties}>{e.nombre}</span>;
}

export function Kpi({ etiqueta, valor, detalle, acento = false, icono }: { etiqueta: string; valor: ReactNode; detalle?: string; acento?: boolean; icono?: ReactNode }) {
  return (
    <div className={`kpi${acento ? ' kpi-acento' : ''}`}>
      <p className="kpi-label">{icono}{etiqueta}</p>
      <p className="kpi-valor">{valor}</p>
      {detalle && <p className="kpi-detalle">{detalle}</p>}
    </div>
  );
}

export function Vacio({ children }: { children: ReactNode }) {
  return <p className="vacio">{children}</p>;
}

export const nombreCompleto = (x: { nombres: string; apellidos: string }) => `${x.nombres} ${x.apellidos}`;
export const iniciales = (x: { nombres: string; apellidos: string }) => `${x.nombres[0]}${x.apellidos[0]}`;

const TZ = 'America/Lima';
export const fecha = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', timeZone: TZ }) : '—');
export const fechaHora = (iso: string | null) => (iso ? new Date(iso).toLocaleString('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: TZ }) : '—');

const COLOR_NIVEL: Record<string, string> = { alta: 'var(--ok)', media: 'var(--warn)', baja: 'var(--bad)' };

/** Probabilidad de postular calculada por el modelo de ML (semana 15). */
export function Probabilidad({ p }: { p?: Prediccion }) {
  if (!p) return <span className="muted small">—</span>;
  if (p.nivel === 'postuló') return <span className="muted small">Ya postuló</span>;
  if (p.nivel === 'cerrado') return <span className="muted small">Cerrado</span>;
  const pct = Math.round(p.probabilidad * 100);
  return (
    <span className="prob" title={`Probabilidad ${p.nivel}${p.provisional ? ' (provisional: tiene menos de 14 días)' : ''}`}>
      <span className="prob-bar"><span style={{ width: `${pct}%`, background: COLOR_NIVEL[p.nivel] }} /></span>
      {pct} %{p.provisional && <span className="muted">*</span>}
    </span>
  );
}
