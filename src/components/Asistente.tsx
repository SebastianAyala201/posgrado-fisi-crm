'use client';
import { useEffect, useRef, useState } from 'react';
import { Bot, MessageCircleQuestion, Send, X } from 'lucide-react';
import { repositorio } from '@/lib/services/repositorio';
import type { MensajeChat } from '@/lib/domain/tipos';

const SUGERENCIAS = ['¿Qué programas ofrecen?', '¿Cuáles son los requisitos?', '¿Hasta cuándo hay inscripciones?', '¿Los horarios son para gente que trabaja?'];
const SALUDO: MensajeChat = { role: 'assistant', content: '¡Hola! Soy el asistente virtual de la Unidad de Posgrado FISI. ¿En qué te ayudo?' };

/** Chatbot del sitio público (semana 15). Con API: LLM con respaldo de FAQ. En demo: FAQ local. */
export default function Asistente() {
  const [abierto, setAbierto] = useState(false);
  const [mensajes, setMensajes] = useState<MensajeChat[]>([SALUDO]);
  const [texto, setTexto] = useState('');
  const [pensando, setPensando] = useState(false);
  const fin = useRef<HTMLDivElement>(null);

  useEffect(() => { fin.current?.scrollIntoView({ behavior: 'smooth' }); }, [mensajes, pensando]);

  const enviar = async (contenido: string) => {
    if (!contenido.trim() || pensando) return;
    const nuevos: MensajeChat[] = [...mensajes, { role: 'user', content: contenido.trim() }];
    setMensajes(nuevos); setTexto(''); setPensando(true);
    try {
      // El saludo inicial no se envía: la conversación para el modelo empieza con el usuario
      const r = await repositorio.chat(nuevos.slice(1));
      setMensajes([...nuevos, { role: 'assistant', content: r.respuesta }]);
    } catch {
      setMensajes([...nuevos, { role: 'assistant', content: 'Tuve un problema para responder. Déjanos tus datos en el formulario y te contactamos.' }]);
    } finally { setPensando(false); }
  };

  return (
    <>
      {abierto && (
        <div className="chat" role="dialog" aria-label="Asistente virtual">
          <div className="chat-head">
            <span className="chat-avatar"><Bot size={20} /></span>
            <div><p className="chat-titulo">Asistente de admisión</p><p className="chat-sub">Respuestas automáticas · IA</p></div>
            <button className="icon-btn" style={{ color: '#fff' }} onClick={() => setAbierto(false)} aria-label="Cerrar"><X size={20} /></button>
          </div>
          <div className="chat-body">
            {mensajes.map((m, i) => <p key={i} className={`burbuja ${m.role === 'user' ? 'yo' : 'bot'}`}>{m.content}</p>)}
            {mensajes.length === 1 && <div className="sugerencias">{SUGERENCIAS.map((s) => <button key={s} className="chip" onClick={() => enviar(s)}>{s}</button>)}</div>}
            {pensando && <div className="burbuja bot escribiendo"><span /><span /><span /></div>}
            <div ref={fin} />
          </div>
          <form className="chat-input" onSubmit={(e) => { e.preventDefault(); enviar(texto); }}>
            <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escribe tu pregunta" aria-label="Tu pregunta" maxLength={500} />
            <button className="btn btn-pri" aria-label="Enviar" disabled={!texto.trim() || pensando}><Send size={16} /></button>
          </form>
        </div>
      )}
      <button className="fab" onClick={() => setAbierto(!abierto)} aria-label={abierto ? 'Cerrar asistente' : 'Abrir asistente virtual'}>
        {abierto ? <X size={26} /> : <MessageCircleQuestion size={26} />}
      </button>
    </>
  );
}
