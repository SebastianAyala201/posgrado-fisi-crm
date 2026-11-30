'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { BrainCircuit, CalendarClock, Gauge, LineChart as IcoLinea, Sparkles, Target, Users } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useStore } from '@/lib/store';
import { repositorio } from '@/lib/services/repositorio';
import { MODO_DEMO } from '@/lib/services/repositorio';
import { nombrePrograma } from '@/lib/domain/catalogos';
import type { Modelo } from '@/lib/ia/modelo';
import type { Analitica } from '@/lib/domain/tipos';
import { BarrasVerticales } from '@/components/graficos';
import { EtapaBadge, Kpi, Probabilidad, fecha, nombreCompleto } from '@/components/ui';
import { LINEA_BASE } from '@/lib/metricas';

const pct = (v: number) => `${Math.round(v * 100)} %`;
const tip = { contentStyle: { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 10, color: 'var(--text)', fontSize: 13 } };

export default function AnaliticaIA() {
  const { interesados, predicciones } = useStore();
  const [modelo, setModelo] = useState<Modelo | null>(null);
  const [analitica, setAnalitica] = useState<Analitica | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    repositorio.modelo().then(setModelo).catch((e) => setError(e.message));
    repositorio.analitica().then(setAnalitica).catch(() => setAnalitica(null));
  }, []);

  // A quién llamar hoy: abiertos con mayor probabilidad
  const prioridad = useMemo(() => {
    if (!predicciones) return [];
    return interesados
      .map((x) => ({ x, p: predicciones.leads[x.id] }))
      .filter(({ p }) => p && (p.nivel === 'alta' || p.nivel === 'media' || p.nivel === 'baja'))
      .sort((a, b) => b.p.probabilidad - a.p.probabilidad)
      .slice(0, 8);
  }, [interesados, predicciones]);

  const pr = predicciones?.pronostico;
  const proy = analitica?.proyeccion;
  const m = modelo?.metricas;
  const cm = m?.matriz_confusion;
  const historico = (analitica?.historico ?? []).map((h) => ({ nombre: h.proceso + (h.vigente ? ' (en curso)' : ''), valor: h.conversion }));
  const importancia = (modelo?.importancia ?? []).slice(0, 8);
  const maxPeso = Math.max(...importancia.map((i) => Math.abs(i.peso)), 0.01);

  return (
    <div className="pagina">
      <header className="pag-head">
        <div>
          <p className="eyebrow"><Sparkles size={14} /> Semana 15 · IA, Machine Learning y Data</p>
          <h1>IA y Analítica</h1>
        </div>
      </header>
      {error && <p className="alerta">{error}</p>}

      {/* ---------- Analítica predictiva ---------- */}
      <div className="kpis">
        <Kpi icono={<Target size={16} />} etiqueta="Postulantes proyectados" valor={pr ? pr.postulantes_proyectados : '—'}
          detalle={pr ? `${pr.postulantes_actuales} ya postularon + ${pr.postulantes_esperados_de_abiertos} esperados de ${pr.abiertos} abiertos` : 'calculando…'} acento />
        <Kpi icono={<Gauge size={16} />} etiqueta="Conversión proyectada" valor={pr ? `${pr.conversion_proyectada} %` : '—'}
          detalle={`línea base histórica: ${LINEA_BASE} %`} />
        <Kpi icono={<Users size={16} />} etiqueta="Interesados al cierre" valor={proy?.interesados_esperados_al_cierre ?? '—'}
          detalle={proy ? `hoy ${proy.interesados_hoy} · ritmo de procesos anteriores` : MODO_DEMO ? 'disponible con la API' : '—'} />
        <Kpi icono={<CalendarClock size={16} />} etiqueta="Avance del proceso" valor={proy ? `${proy.avance_calendario} %` : '—'}
          detalle={proy ? `cierre de inscripciones: ${fecha(proy.cierre_inscripciones)}` : 'del calendario de inscripciones'} />
      </div>

      <div className="grid-2 grid-2-asim">
        <section className="card sin-pad">
          <div className="card-head pad"><h2><Target size={18} /> A quién llamar hoy</h2><Link href="/portal/interesados/" className="link">Ver todos</Link></div>
          <p className="muted small pad-x">Interesados abiertos ordenados por probabilidad de postular. Prioriza a los de probabilidad alta y media.</p>
          <table className="tabla tabla-click">
            <thead><tr><th>Interesado</th><th>Etapa</th><th>Probabilidad</th><th>Factor principal</th></tr></thead>
            <tbody>{prioridad.map(({ x, p }) => (
              <tr key={x.id} onClick={() => (window.location.href = `/portal/interesado/?id=${x.id}`)}>
                <td data-l="Interesado"><b>{nombreCompleto(x)}</b><br /><span className="muted small">{nombrePrograma(x.programa)} · {x.canal}</span></td>
                <td data-l="Etapa"><EtapaBadge id={x.etapa} /></td>
                <td data-l="Probabilidad"><Probabilidad p={p} /></td>
                <td data-l="Factor principal" className="small">{p.factores[0] ? <><span className={p.factores[0].efecto}>{p.factores[0].efecto === 'sube' ? '▲' : '▼'}</span> {p.factores[0].factor}</> : '—'}</td>
              </tr>
            ))}</tbody>
          </table>
        </section>
        <section className="card">
          <h2>Abiertos por probabilidad</h2>
          <p className="muted small sub">Dónde concentrar el seguimiento</p>
          {pr && <BarrasVerticales alto={200} datos={[
            { nombre: 'Alta (≥40 %)', valor: pr.abiertos_por_nivel.alta },
            { nombre: 'Media', valor: pr.abiertos_por_nivel.media },
            { nombre: 'Baja (<20 %)', valor: pr.abiertos_por_nivel.baja },
          ]} />}
          <h2 className="mt">Conversión por proceso</h2>
          <p className="muted small sub">Interesados que llegaron a postular (%)</p>
          {historico.length > 0 && <BarrasVerticales alto={200} datos={historico} etiqueta="Conversión %" />}
        </section>
      </div>

      {/* ---------- Modelo de Machine Learning ---------- */}
      <section className="card">
        <div className="card-head"><h2><BrainCircuit size={18} /> Modelo de Machine Learning</h2>{modelo && <span className="muted small">versión {modelo.version}</span>}</div>
        {modelo && (
          <dl className="modelo">
            <dt>Objetivo</dt><dd>{modelo.objetivo}.</dd>
            <dt>Algoritmo</dt><dd>{modelo.algoritmo}. Usa solo lo que se sabe en los primeros {modelo.ventana_dias} días (canal, programa, si dejó mensaje, tiempo de primera respuesta y conversaciones), para predecir cuando todavía se puede actuar.</dd>
            <dt>Datos</dt><dd>Entrenamiento: procesos {modelo.datos.entrenamiento.procesos.join(' y ')} ({modelo.datos.entrenamiento.n} interesados). Prueba: proceso {modelo.datos.prueba.procesos.join(', ')} ({modelo.datos.prueba.n}), que el modelo no vio. Origen: {modelo.datos.origen}.</dd>
            <dt>Umbral</dt><dd>{pct(modelo.umbral)} (el que maximiza F1 en validación cruzada).</dd>
          </dl>
        )}
      </section>

      {m && cm && modelo && (
        <>
          <div className="kpis kpis-5">
            <Kpi etiqueta="Accuracy" valor={pct(m.accuracy)} detalle="aciertos sobre el total" />
            <Kpi etiqueta="Precision" valor={pct(m.precision)} detalle="de los marcados, cuántos postularon" />
            <Kpi etiqueta="Recall" valor={pct(m.recall)} detalle="de los que postularon, cuántos detectó" acento />
            <Kpi etiqueta="F1" valor={pct(m.f1)} detalle="equilibrio precision / recall" />
            <Kpi etiqueta="ROC-AUC" valor={m.roc_auc.toFixed(2)} detalle="0,5 = azar · 1 = perfecto" />
          </div>

          <div className="grid-2">
            <section className="card">
              <h2>Matriz de confusión</h2>
              <p className="muted small sub">Proceso de prueba ({modelo.datos.prueba.procesos[0]}) · {modelo.datos.prueba.n} interesados</p>
              <div className="matriz" role="table" aria-label="Matriz de confusión">
                <span />
                <b className="muted small">Predijo: no postula</b><b className="muted small">Predijo: postula</b>
                <b className="muted small">Real: no postuló</b>
                <span className="celda ok">{cm.vn}<small>verdaderos negativos</small></span>
                <span className="celda mal">{cm.fp}<small>falsos positivos</small></span>
                <b className="muted small">Real: postuló</b>
                <span className="celda mal">{cm.fn}<small>falsos negativos</small></span>
                <span className="celda ok">{cm.vp}<small>verdaderos positivos</small></span>
              </div>
            </section>
            <section className="card">
              <h2><IcoLinea size={18} /> Curva ROC</h2>
              <p className="muted small sub">Cuanto más arriba de la diagonal (azar), mejor separa el modelo</p>
              <ResponsiveContainer width="100%" height={230}>
                <LineChart data={modelo.curva_roc} margin={{ top: 8, right: 12, left: -14, bottom: 14 }}>
                  <CartesianGrid stroke="var(--line)" />
                  <XAxis dataKey="fpr" type="number" domain={[0, 1]} tick={{ fontSize: 12, fill: 'var(--muted)' }} label={{ value: 'Falsos positivos', position: 'insideBottom', offset: -8, fontSize: 12, fill: 'var(--muted)' }} />
                  <YAxis dataKey="tpr" type="number" domain={[0, 1]} tick={{ fontSize: 12, fill: 'var(--muted)' }} />
                  <Tooltip {...tip} formatter={(v: number) => v.toFixed(2)} labelFormatter={(l) => `FPR ${Number(l).toFixed(2)}`} />
                  <ReferenceLine segment={[{ x: 0, y: 0 }, { x: 1, y: 1 }]} stroke="var(--muted)" strokeDasharray="4 4" />
                  <Line dataKey="tpr" name="Verdaderos positivos" stroke="var(--accent)" strokeWidth={2.5} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </section>
          </div>

          <div className="grid-2">
            <section className="card sin-pad">
              <div className="card-head pad"><h2>Comparación de modelos</h2></div>
              <table className="tabla">
                <thead><tr><th>Modelo</th><th className="num">AUC</th><th className="num">F1</th><th className="num">Recall</th><th className="num">Precision</th></tr></thead>
                <tbody>{modelo.comparacion.map((c) => (
                  <tr key={c.modelo}><td data-l="Modelo"><b>{c.modelo}</b>{c.elegido && <span className="badge" style={{ marginLeft: 8, '--c': 'var(--ok)' } as React.CSSProperties}>en producción</span>}</td>
                    <td data-l="AUC" className="num">{c.roc_auc.toFixed(2)}</td><td data-l="F1" className="num">{c.f1.toFixed(2)}</td>
                    <td data-l="Recall" className="num">{c.recall.toFixed(2)}</td><td data-l="Precision" className="num">{c.precision.toFixed(2)}</td></tr>
                ))}</tbody>
              </table>
              <p className="muted small" style={{ padding: '14px 22px 20px' }}>Se eligió la regresión logística: rinde casi igual que Random Forest y además explica <b>por qué</b> da cada probabilidad, algo clave cuando la usa el personal.</p>
            </section>
            <section className="card">
              <h2>¿Qué influye más?</h2>
              <p className="muted small sub">Peso de cada factor en el modelo (▲ sube · ▼ baja la probabilidad)</p>
              <ul className="importancia">
                {importancia.map((i) => (
                  <li key={i.variable}>
                    <span>{i.etiqueta}</span>
                    <span className="imp-barra"><span className={i.peso > 0 ? 'pos' : 'neg'} style={{ width: `${(Math.abs(i.peso) / maxPeso) * 100}%` }} /></span>
                    <b className={i.peso > 0 ? 'sube' : 'baja'}>{i.peso > 0 ? '▲' : '▼'}</b>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
