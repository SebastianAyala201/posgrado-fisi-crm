// Asistente del sitio público en modo demo (sin servidor): preguntas frecuentes por palabras clave.
// Con la API activa responde el backend (/api/v1/ia/chat/), que usa un LLM si hay clave configurada.
import { PROGRAMAS } from '../domain/catalogos';

const DERIVAR = 'Si quieres, deja tus datos en el formulario «Quiero información» y un asesor de la Unidad de Posgrado te contactará.';
const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const FAQ: [string[], () => string][] = [
  [['requisito', 'documento', 'postular', 'necesito'], () => 'Para postular a una maestría necesitas el grado de bachiller; para un doctorado, el grado de maestro. Además se presenta CV, DNI y los documentos que indica el prospecto de admisión. '],
  [['costo', 'precio', 'pension', 'cuanto cuesta', 'pago', 'cuota', 'beca', 'descuento'], () => 'Los costos y facilidades de pago dependen del programa y se publican en el prospecto de cada proceso. Un asesor puede enviarte el detalle actualizado. '],
  [['horario', 'trabajo', 'virtual', 'presencial', 'modalidad', 'fines de semana'], () => 'Las clases están pensadas para profesionales que trabajan: se dictan en horarios nocturnos y/o fines de semana. La modalidad depende del programa. '],
  [['fecha', 'cuando', 'inscripcion', 'cierre', 'proceso', 'empiezan', 'inicio'], () => 'Las inscripciones del proceso 2027-I van del 02/11/2026 al 26/02/2027. '],
  [['examen', 'entrevista', 'evaluacion', 'admision'], () => 'El proceso de admisión tiene tres pasos: inscripción, examen y entrevista. '],
  [['programa', 'maestria', 'doctorado', 'ofrecen', 'carrera'], () => `Ofrecemos estos programas: ${PROGRAMAS.map((p) => p.corto).join(', ')}. `],
  [['hola', 'buenas', 'buenos dias'], () => '¡Hola! Soy el asistente virtual de la Unidad de Posgrado de la FISI – UNMSM. Puedo ayudarte con programas, requisitos, fechas y modalidad. '],
];

export function responderLocal(pregunta: string): string {
  const q = norm(pregunta);
  const partes: string[] = [];
  for (const [claves, r] of FAQ) {
    if (claves.some((k) => q.includes(k))) partes.push(r());
    if (partes.length === 2) break;
  }
  return partes.length ? partes.join('') + DERIVAR : 'No tengo ese dato exacto. ' + DERIVAR;
}
