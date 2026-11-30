// Tipos del dominio. Reflejan los modelos del backend (app `leads` de Django).

export type EtapaId = 'nuevo' | 'contactado' | 'seguimiento' | 'inscrito' | 'examen' | 'entrevista' | 'admitido' | 'no_convertido';
export type Canal = 'Facebook' | 'Instagram' | 'LinkedIn' | 'TikTok' | 'WhatsApp' | 'Web' | 'Referido';
export type MedioContacto = 'correo' | 'whatsapp' | 'llamada';
export type TipoInteraccion = 'WhatsApp' | 'Llamada' | 'Correo' | 'Nota interna';
export type Rol = 'personal' | 'director';

export interface Programa {
  id: string;
  nombre: string;
  corto: string;
  grado: 'Maestría' | 'Doctorado';
  area: string;
  descripcion: string;
}

export interface Interaccion {
  id: string;
  tipo: TipoInteraccion;
  texto: string;
  fecha: string;
  autor: string;
}

export interface Transicion {
  de: EtapaId | null;
  a: EtapaId;
  fecha: string;
  autor: string;
  motivo?: string;
}

export interface Interesado {
  id: string;
  nombres: string;
  apellidos: string;
  correo: string;
  telefono: string;
  programa: string;
  canal: Canal;
  medio: MedioContacto;
  mensaje?: string;
  promociones?: boolean;
  etapa: EtapaId;
  motivo: string | null;
  creado: string;
  ultimoContacto: string | null;
  primerContacto?: string | null;
  recordatorio: string | null;
  horasPrimeraRespuesta: number | null;
  interacciones: Interaccion[];
  historial: Transicion[];
  consentimiento: { fecha: string; version: string };
}

export interface NuevoRegistro {
  nombres: string;
  apellidos: string;
  correo: string;
  telefono: string;
  programa: string;
  canal: Canal;
  medio: MedioContacto;
  mensaje?: string;
  promociones?: boolean;
}

export interface Sesion {
  token: string;
  nombre: string;
  rol: Rol;
}

// ---- IA (semana 15) ----
export interface Factor { factor: string; efecto: 'sube' | 'baja'; peso: number }
export interface Prediccion {
  probabilidad: number;
  nivel: 'alta' | 'media' | 'baja' | 'postuló' | 'cerrado';
  provisional?: boolean;
  factores: Factor[];
}
export interface Pronostico {
  interesados: number;
  postulantes_actuales: number;
  abiertos: number;
  postulantes_esperados_de_abiertos: number;
  postulantes_proyectados: number;
  conversion_proyectada: number;
  abiertos_por_nivel: { alta: number; media: number; baja: number };
}
export interface ResumenProceso {
  proceso: string;
  vigente: boolean;
  interesados: number;
  postulantes: number;
  admitidos: number;
  conversion: number;
  mediana_horas_primera_respuesta: number | null;
}
export interface Analitica {
  historico: ResumenProceso[];
  proyeccion: { proceso: string; avance_calendario: number; interesados_hoy: number; fraccion_historica_a_esta_fecha: number; interesados_esperados_al_cierre: number | null; cierre_inscripciones: string } | null;
}
export interface MensajeChat { role: 'user' | 'assistant'; content: string }
