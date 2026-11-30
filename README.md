# CRM de Admisión · Posgrado FISI — Frontend

Frontend del CRM de admisión y seguimiento de interesados de la Unidad de Posgrado FISI – UNMSM.
Grupo 9 · Tendencias de Arquitectura de Software · Semanas 13 (Frontend), 14 (integración con el backend) y 15 (IA, ML y Data).

Backend: repositorio `posgrado-fisi-crm-backend` (Django REST + PostgreSQL + scikit-learn).

## Qué incluye

| Ruta | Pantalla | Usuario |
|---|---|---|
| `/` | Sitio público: programas, proceso, formulario único y preguntas frecuentes | Interesado |
| `/privacidad/` | Uso de datos personales (Ley N.º 29733) | Interesado |
| `/portal/login/` | Inicio de sesión por rol | Personal UPG / Director |
| `/portal/` | Dashboard: KPIs, embudo, registros por semana, canales, motivos de no conversión, conversión por programa, seguimientos | Director / Personal |
| `/portal/interesados/` | Bandeja unificada: búsqueda, filtros, alta manual (WhatsApp), copiar CSV | Personal UPG |
| `/portal/interesado/?id=` | Ficha: mover en el embudo, recordatorio, bitácora e historial de etapas | Personal UPG |
| `/portal/embudo/` | Kanban con la máquina de estados (arrastrar o seleccionar) y motivo obligatorio | Personal UPG |
| `/portal/analitica/` | **IA y Analítica**: proyección de postulantes, a quién llamar hoy, métricas del modelo (accuracy, precision, recall, F1, ROC-AUC), matriz de confusión, curva ROC, comparación de modelos y factores | Director / Personal |

Semana 15 (IA): probabilidad de postular en la bandeja (orden "Mayor probabilidad") y en la ficha (con los factores que la explican),
proyección en el Dashboard y asistente virtual (chatbot) en el sitio público.

Responsive (web y móvil), modo oscuro automático e instalable como app (PWA) en celular y escritorio.

Cuentas de demostración (contraseña `demo123`): `personal@upg` y `director@upg`.

## Stack

Next.js 15 (App Router, exportación estática) · React 19 · TypeScript · Recharts · Lucide.

## Arquitectura del frontend

```
src/
  app/                    rutas (sitio público y portal)
  components/             componentes reutilizables (UI, gráficos, modales, asistente)
  lib/
    domain/               tipos, catálogos y máquina de estados del embudo (igual que change_stage() del backend)
    services/
      repositorio.ts      patrón Repository: RepositorioLocal (demo) y RepositorioHttp (Django REST)
      mapeo.ts            traducción API (inglés) ↔ dominio (español)
    ia/
      modelo.json         modelo entrenado en el backend (exportado por `entrenar_modelo`)
      modelo.ts           misma lógica de predicción que apps/ia/prediccion.py (para el modo demo)
      asistente.ts        respuestas del chatbot en modo demo
    metricas.ts           indicadores del Dashboard
    store.tsx             estado global (Context API)
```

Las pantallas solo conocen la interfaz `Repositorio`:

- **Sin** `NEXT_PUBLIC_API_URL` → modo demostración (datos ficticios en el navegador; el modelo predice con `modelo.json`).
- **Con** `NEXT_PUBLIC_API_URL=https://posgrado-fisi-api.onrender.com` → usa la API real (`/api/v1/`, JWT, PostgreSQL,
  `/ia/predictions/`, `/ia/chat/`, `/reports/overview/`).

## Ejecutar en local

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # genera la carpeta out/
```

## Desplegar en Vercel

1. Crear un repositorio en GitHub y subir esta carpeta (sin `node_modules`).
2. En vercel.com → **Add New → Project** → importar el repositorio.
3. Vercel detecta Next.js solo → **Deploy**.
4. Para usar el backend: en **Settings → Environment Variables** agregar `NEXT_PUBLIC_API_URL` (la URL de Render, sin `/` final) y **Redeploy**.
