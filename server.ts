import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_BRANCHES = new Set(['Química', 'Física', 'Biología', 'Matemáticas']);
const VALID_CARD_TYPES = new Set(['Fórmula', 'Molécula', 'Elemento', 'Ley/Concepto']);
const VALID_EXERCISE_TYPES = new Set([
  'opcion_multiple',
  'constructor_molecular',
  'armado_formula',
  'desarrollo_libre',
]);

const PRIMARY_MODEL = process.env.GEMINI_MODEL?.trim() || 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const EXTRA_FALLBACK_MODELS = (process.env.GEMINI_FALLBACK_MODELS ?? '')
  .split(',')
  .map((m) => m.trim())
  .filter(Boolean);

const MODEL_CHAIN = Array.from(
  new Set([PRIMARY_MODEL, FALLBACK_MODEL, ...EXTRA_FALLBACK_MODELS]),
);
const MODEL_COOLDOWN_MS = 45_000;
const modelCooldownUntil = new Map<string, number>();

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function mapGeminiError(error: unknown): { status: number; message: string } {
  const rawMessage = error instanceof Error ? error.message : String(error);
  console.error('Gemini API error:', rawMessage);

  if (rawMessage === 'MISSING_API_KEY') {
    return {
      status: 500,
      message:
        process.env.FP_DESKTOP === '1'
          ? 'Falta configurar GEMINI_API_KEY. Abrí Archivo > Abrir carpeta de configuración (.env) en la ventana, pegá tu clave y reiniciá la app.'
          : 'Falta configurar GEMINI_API_KEY en el panel Settings > Secrets para generar y evaluar misiones científicas.',
    };
  }

  if (
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('PERMISSION_DENIED') ||
    rawMessage.includes('403')
  ) {
    return {
      status: 403,
      message:
        process.env.FP_DESKTOP === '1'
          ? 'La clave GEMINI_API_KEY configurada en .env no es válida o no tiene permisos.'
          : 'La clave GEMINI_API_KEY no es válida o no tiene permisos. Verificala en el panel Settings > Secrets.',
    };
  }

  if (rawMessage.includes('NOT_FOUND') || rawMessage.includes('404')) {
    return {
      status: 502,
      message: `Ninguno de los modelos configurados (${MODEL_CHAIN.join(', ')}) está disponible para esta clave o endpoint.`,
    };
  }

  if (rawMessage.includes('503') || rawMessage.includes('UNAVAILABLE') || rawMessage.includes('high demand')) {
    return {
      status: 503,
      message:
        'Los modelos de Gemini están experimentando alta demanda simultánea en este momento. Intentá nuevamente en unos segundos.',
    };
  }

  if (rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')) {
    const isDailyOrQuotaZero =
      rawMessage.toLowerCase().includes('day') ||
      rawMessage.toLowerCase().includes('daily') ||
      rawMessage.toLowerCase().includes('billing') ||
      rawMessage.includes('limit: 0');
    return {
      status: 429,
      message: isDailyOrQuotaZero
        ? 'Se agotó la cuota disponible de tu clave de Gemini (límite diario o de plan). Podés esperar al reinicio de cuota o configurar una clave con facturación en Settings > Secrets.'
        : 'Se alcanzó el límite temporal de solicitudes o tokens por minuto de Gemini. Esperá entre 30 y 60 segundos y volvé a intentarlo.',
    };
  }

  return {
    status: 500,
    message: 'Error al comunicarse con el motor científico de Gemini. Intentá nuevamente.',
  };
}

function isModelOverloadOrUnavailable(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  const lower = msg.toLowerCase();
  const isDailyQuota =
    lower.includes('day') ||
    lower.includes('daily') ||
    lower.includes('billing') ||
    msg.includes('limit: 0');
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('NOT_FOUND') ||
    msg.includes('404') ||
    ((msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) && !isDailyQuota)
  );
}

function isTransientNetworkOrOutput(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return (
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT') ||
    msg.includes('INCOMPLETE_AI_OUTPUT')
  );
}

function getOrderedCandidateModels(): string[] {
  const now = Date.now();
  const ready = MODEL_CHAIN.filter((m) => (modelCooldownUntil.get(m) ?? 0) <= now);
  const cooling = MODEL_CHAIN.filter((m) => (modelCooldownUntil.get(m) ?? 0) > now).sort(
    (a, b) => (modelCooldownUntil.get(a) ?? 0) - (modelCooldownUntil.get(b) ?? 0),
  );
  return [...ready, ...cooling];
}

function getThinkingConfigForModel(
  model: string,
  preferredLevel?: ThinkingLevel,
): { thinkingLevel: ThinkingLevel } | undefined {
  if (!preferredLevel) return undefined;
  if (model.startsWith('gemini-4-')) {
    return { thinkingLevel: preferredLevel };
  }
  return undefined;
}

async function callWithModelFallback<T>(
  fn: (model: string, thinkingConfig?: { thinkingLevel: ThinkingLevel }) => Promise<T>,
  preferredThinkingLevel?: ThinkingLevel,
): Promise<T> {
  const candidates = getOrderedCandidateModels();
  let lastError: unknown;

  for (let i = 0; i < candidates.length; i++) {
    const model = candidates[i];
    const thinkingConfig = getThinkingConfigForModel(model, preferredThinkingLevel);
    try {
      return await fn(model, thinkingConfig);
    } catch (err) {
      lastError = err;
      if (isModelOverloadOrUnavailable(err)) {
        modelCooldownUntil.set(model, Date.now() + MODEL_COOLDOWN_MS);
        console.warn(`Model "${model}" unavailable/overloaded, switching immediately to next model...`);
        continue;
      }
      if (isTransientNetworkOrOutput(err)) {
        await new Promise((resolve) => setTimeout(resolve, 450));
        try {
          return await fn(model, thinkingConfig);
        } catch (retryErr) {
          lastError = retryErr;
          if (isModelOverloadOrUnavailable(retryErr)) {
            modelCooldownUntil.set(model, Date.now() + MODEL_COOLDOWN_MS);
            continue;
          }
          if (i < candidates.length - 1 && isTransientNetworkOrOutput(retryErr)) {
            continue;
          }
          throw retryErr;
        }
      }
      throw err;
    }
  }

  throw lastError;
}

function asTrimmedString(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/mission/generate', async (req, res) => {
    try {
      const body = req.body ?? {};
      const rama = asTrimmedString(body.rama, 30);
      const tema = asTrimmedString(body.tema, 200);
      const resumenHistoria = asTrimmedString(body.resumenHistoria, 4000);
      const capituloActual = Number(body.capituloActual);
      const modeRaw = asTrimmedString(body.mode, 40);
      const mode =
        modeRaw === 'entrenamiento_ficha' || modeRaw === 'entrenamiento_capitulo'
          ? modeRaw
          : 'campana';
      const ctx = (body.contextoEntrenamiento && typeof body.contextoEntrenamiento === 'object'
        ? body.contextoEntrenamiento
        : {}) as Record<string, unknown>;
      const fichaNombre = asTrimmedString(ctx.fichaNombre, 200);
      const fichaExpresion = asTrimmedString(ctx.fichaExpresion, 300);
      const fichaExplicacion = asTrimmedString(ctx.fichaExplicacion, 1000);
      const temaPrevio = asTrimmedString(ctx.temaPrevio, 200);
      const capituloPrevio = Number(ctx.capituloPrevio);

      if (!VALID_BRANCHES.has(rama)) {
        res.status(400).json({ error: 'Seleccioná una disciplina válida: Química, Física, Biología o Matemáticas.' });
        return;
      }
      if (tema.length < 3) {
        res.status(400).json({ error: 'Ingresá un título del tema de al menos 3 caracteres.' });
        return;
      }
      if (!Number.isInteger(capituloActual) || capituloActual < 1) {
        res.status(400).json({ error: 'Número de capítulo inválido.' });
        return;
      }

      const ai = getAiClient();

      const trainingRules =
        mode === 'entrenamiento_ficha'
          ? [
              '',
              'MODO CAMPO DE ENTRENAMIENTO (PRÁCTICA DESDE FICHA DE BITÁCORA):',
              '- Este ejercicio es una práctica focalizada de refuerzo (no avanza la campaña ni otorga nuevas fichas).',
              `- Diseñá un escenario aplicado inédito que gire específicamente alrededor del concepto/fórmula "${fichaNombre || tema}" (${fichaExpresion || 'ver descripción'}).`,
              fichaExplicacion ? `- Referencia de la ficha elegida: ${fichaExplicacion}` : '',
              '- En guiaBriefing incluí un repaso sintético y directo de cómo aplicar esta ficha sin resolver el ejercicio actual.',
            ].filter(Boolean)
          : mode === 'entrenamiento_capitulo'
            ? [
                '',
                'MODO CAMPO DE ENTRENAMIENTO (NUEVO EJERCICIO DE CAPÍTULO PREVIO):',
                `- Este ejercicio pertenece al entrenamiento libre sobre el capítulo ${Number.isInteger(capituloPrevio) ? capituloPrevio : capituloActual} ("${temaPrevio || tema}").`,
                '- Generá un PROBLEMA DISTINTO y alternativo al ejercicio original de ese capítulo: cambiá situación de campo, datos numéricos, enfoque o formato interactivo manteniendo rigor universitario.',
                '- No agregues ni menciones recompensas en bitácora.',
              ]
            : [];

      const systemInstruction = [
        'Sos el diseñador científico de Field Protocol // 8, una plataforma de entrenamiento de rigor universitario (ingreso y primer año de Ciencias Químicas, Física, Biología y Matemáticas) ambientada en una estación de campo aislada en las Sierras de Córdoba, Argentina.',
        'El jugador asume el rol de investigador científico en campo. Tenés PROHIBIDO usar la palabra "perito".',
        'Escribí en español rioplatense natural ("vos", "debés", "calculá", "analizá") con ortografía, puntuación y tildes impecables.',
        'REGLA DE ESTILO: No uses mayúsculas iniciales en cada palabra (nada de Title Case). Usá mayúscula solo al inicio de oración, en nombres propios o en siglas y símbolos científicos.',
        '',
        'REGLAS CIENTÍFICAS Y DE ENFOQUE:',
        '1. Basate en fuentes científicas rigurosas de nivel universitario para la disciplina y el título exacto del tema pedido, manteniéndote enfocado en ese tema sin irte por las ramas ni mezclar unidades ajenas. Si la disciplina es Matemáticas, trabajá rigor matemático (álgebra, funciones, cálculo diferencial/integral, trigonometría, geometría analítica, álgebra lineal o probabilidad/estadística) aplicado a la estación científica.',
        '2. En guiaBriefing redactá tres apartados claros, breves, bien separados en párrafos cortos y fáciles de digerir:',
        '   - tecnicismo: definición precisa, conceptos clave, variables, ecuaciones, enlaces o nomenclatura del tema, explicados con claridad y sin tecnicismos vacíos.',
        '   - naturalidad: traducción simple y directa de qué significa este fenómeno o concepto en palabras cotidianas, sin jerga innecesaria.',
        '   - ejemplosVidaReal: dos o tres situaciones concretas y reales donde esto ocurre o se aplica en el día a día.',
        '3. NO des pistas, NO despejes las ecuaciones del problema ni adelantes la respuesta en guiaBriefing, escenarioProblema ni ejercicioInteractivo.',
        '4. En escenarioProblema redactá la situación en las Sierras de Córdoba con un problema concreto que exija aplicar exactamente las leyes, fórmulas o conceptos de este tema. Incluí todos los datos y unidades necesarios (y, cuando aporte rigor, 1 dato distractor realista e irrelevante para el cálculo).',
        '5. En solucionReferencia redactá el desarrollo paso a paso completo, transparente y verificable (datos relevantes vs. distractor, planteo, despeje, unidades, estructura/opción correcta y resultado final exacto) para usarlo en la evaluación.',
        '6. En ejercicioInteractivo elegí el formato interactivo MÁS ADECUADO al tema entre estas cuatro opciones exactas:',
        '   - "constructor_molecular": OBLIGATORIO si el tema trata sobre estructura de Lewis, regla del octeto, electrones de valencia, enlaces químicos (covalente simple/doble/triple, dativo o iónico), polaridad molecular o formación de moléculas/iones. No lo uses para Matemáticas. Cargá atomosPaleta con 5 o 6 símbolos químicos (los necesarios más distractores realistas) y dejá opciones, bloquesFormula y aspectosDesarrollo como [].',
        '   - "armado_formula": IDEAL cuando el tema requiere balancear ecuaciones químicas, elegir o completar ecuaciones físicas/matemáticas, despejar variables, completar coeficientes estequiométricos, derivadas/integrales, concentraciones, pH o magnitudes con unidades. Cargá bloquesFormula con 2 a 5 bloques ordenados (cada bloque con id corto, etiqueta clara, unidadSugerida si aplica o "" y fichasDisponibles con 3 a 5 opciones mezcladas incluyendo distractores, o [] si es ingreso numérico abierto), y dejá opciones, atomosPaleta y aspectosDesarrollo como [].',
        '   - "opcion_multiple": IDEAL cuando el problema pide diagnosticar un fenómeno, predecir el sentido de un desplazamiento, identificar una propiedad matemática/física o elegir un criterio científico comparando alternativas. Cargá exactamente 4 opciones en opciones (id "A", "B", "C", "D" y texto claro sin revelar cuál es correcta), y dejá atomosPaleta, bloquesFormula y aspectosDesarrollo como [].',
        '   - "desarrollo_libre": IDEAL cuando el tema requiere diseñar un protocolo experimental de laboratorio, demostrar una proposición matemática o explicar un mecanismo biológico/metabólico paso a paso. Cargá aspectosDesarrollo con 2 o 3 consignas breves y dejá opciones, atomosPaleta y bloquesFormula como [].',
        '7. En ejercicioInteractivo.preguntaGuia redactá la consigna directa para esa pizarra interactiva sin revelar la solución.',
        '8. OBLIGATORIO: Completá todos los campos de texto requeridos con contenido sustancial en español.',
        '9. En miniAyudaInicial incluí una micro-ayuda sutil para cuando el estudiante recién arranca (NUNCA reveles la respuesta ni despejes la ecuación final):',
        '   - preguntasDisparadoras: 2 o 3 preguntas breves que orienten cómo identificar datos relevantes, principio aplicable o punto de partida.',
        '   - consejoSutil: 1 consejo breve y delicado sobre dónde prestar atención primero (ej. unidades, esquema, reactivo limitante o variables).',
        ...trainingRules,
      ].join('\n');

      const userPrompt = [
        mode === 'campana' ? `Capítulo actual: ${capituloActual}` : `Modo: ${mode}`,
        `Disciplina: ${rama}`,
        `Título del tema: ${tema}`,
        mode === 'campana' ? `Resumen narrativo acumulado de la historia:\n${resumenHistoria}` : '',
        '',
        'Generá la misión completa respetando estrictamente el esquema JSON solicitado.',
      ]
        .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
        .join('\n');

      let parsedMission: {
        tituloMision: string;
        guiaBriefing: {
          tecnicismo: string;
          naturalidad: string;
          ejemplosVidaReal: string;
        };
        escenarioProblema: string;
        solucionReferencia: string;
        miniAyudaInicial: {
          preguntasDisparadoras: string[];
          consejoSutil: string;
        };
        ejercicioInteractivo: {
          tipo: string;
          preguntaGuia: string;
          opciones: { id: string; texto: string }[];
          atomosPaleta: string[];
          bloquesFormula: {
            id: string;
            etiqueta: string;
            unidadSugerida: string;
            fichasDisponibles: string[];
          }[];
          aspectosDesarrollo: string[];
        };
      };

      try {
        parsedMission = await callWithModelFallback(async (model, thinkingConfig) => {
          const response = await ai.models.generateContent({
            model,
            contents: userPrompt,
            config: {
              systemInstruction,
              ...(thinkingConfig ? { thinkingConfig } : {}),
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  tituloMision: {
                    type: Type.STRING,
                    description: 'Título inmersivo del capítulo en formato oración (sin mayúsculas innecesarias).',
                  },
                  guiaBriefing: {
                    type: Type.OBJECT,
                    description: 'Guía clara del tema dividida en tres apartados breves y bien redactados.',
                    properties: {
                      tecnicismo: {
                        type: Type.STRING,
                        description:
                          'Definición precisa, variables, ecuaciones, enlaces o nomenclatura explicados con claridad en párrafos breves.',
                      },
                      naturalidad: {
                        type: Type.STRING,
                        description:
                          'Explicación simple y cotidiana del concepto o fenómeno, sin jerga innecesaria.',
                      },
                      ejemplosVidaReal: {
                        type: Type.STRING,
                        description:
                          'Situaciones concretas y reales de la vida diaria donde se observa o aplica este tema.',
                      },
                    },
                    propertyOrdering: ['tecnicismo', 'naturalidad', 'ejemplosVidaReal'],
                    required: ['tecnicismo', 'naturalidad', 'ejemplosVidaReal'],
                  },
                  escenarioProblema: {
                    type: Type.STRING,
                    description:
                      'Continuación narrativa en las Sierras de Córdoba con una situación concreta, todos los datos numéricos/condiciones con unidades y opcionalmente 1 dato distractor. Sin pistas ni solución.',
                  },
                  solucionReferencia: {
                    type: Type.STRING,
                    description:
                      'Resolución paso a paso completa y rigurosa con ecuaciones, análisis de unidades, configuración/opción correcta y resultado final exacto.',
                  },
                  miniAyudaInicial: {
                    type: Type.OBJECT,
                    description: 'Micro-ayuda sutil para comenzar el análisis sin revelar la respuesta.',
                    properties: {
                      preguntasDisparadoras: {
                        type: Type.ARRAY,
                        description: '2 o 3 preguntas breves orientadoras para arrancar el planteo.',
                        items: { type: Type.STRING },
                      },
                      consejoSutil: {
                        type: Type.STRING,
                        description: '1 consejo sutil y práctico para enfocar el arranque sin resolverlo.',
                      },
                    },
                    required: ['preguntasDisparadoras', 'consejoSutil'],
                  },
                  ejercicioInteractivo: {
                    type: Type.OBJECT,
                    description: 'Configuración de la pizarra interactiva adecuada para resolver el problema.',
                    properties: {
                      tipo: {
                        type: Type.STRING,
                        description:
                          'Exactamente uno de: opcion_multiple, constructor_molecular, armado_formula, desarrollo_libre.',
                      },
                      preguntaGuia: {
                        type: Type.STRING,
                        description: 'Consigna clara de qué debe seleccionar, construir o completar el investigador.',
                      },
                      opciones: {
                        type: Type.ARRAY,
                        description: 'Para opcion_multiple: exactamente 4 opciones A, B, C, D. Vacío para otros tipos.',
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            id: { type: Type.STRING },
                            texto: { type: Type.STRING },
                          },
                          required: ['id', 'texto'],
                        },
                      },
                      atomosPaleta: {
                        type: Type.ARRAY,
                        description: 'Para constructor_molecular: 5 o 6 símbolos atómicos sugeridos. Vacío para otros tipos.',
                        items: { type: Type.STRING },
                      },
                      bloquesFormula: {
                        type: Type.ARRAY,
                        description: 'Para armado_formula: 2 a 5 campos estructurados. Vacío para otros tipos.',
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            id: { type: Type.STRING },
                            etiqueta: { type: Type.STRING },
                            unidadSugerida: { type: Type.STRING },
                            fichasDisponibles: {
                              type: Type.ARRAY,
                              items: { type: Type.STRING },
                            },
                          },
                          required: ['id', 'etiqueta', 'unidadSugerida', 'fichasDisponibles'],
                        },
                      },
                      aspectosDesarrollo: {
                        type: Type.ARRAY,
                        description: 'Para desarrollo_libre: 2 o 3 consignas o secciones de análisis. Vacío para otros tipos.',
                        items: { type: Type.STRING },
                      },
                    },
                    required: [
                      'tipo',
                      'preguntaGuia',
                      'opciones',
                      'atomosPaleta',
                      'bloquesFormula',
                      'aspectosDesarrollo',
                    ],
                  },
                },
                propertyOrdering: [
                  'tituloMision',
                  'guiaBriefing',
                  'escenarioProblema',
                  'solucionReferencia',
                  'miniAyudaInicial',
                  'ejercicioInteractivo',
                ],
                required: [
                  'tituloMision',
                  'guiaBriefing',
                  'escenarioProblema',
                  'solucionReferencia',
                  'miniAyudaInicial',
                  'ejercicioInteractivo',
                ],
              },
            },
          });

          const rawText = response.text?.trim();
          if (!rawText) {
            throw new Error('INCOMPLETE_AI_OUTPUT');
          }

          const parsed = JSON.parse(rawText);
          const tituloMision = typeof parsed.tituloMision === 'string' ? parsed.tituloMision.trim() : '';
          const guia = parsed.guiaBriefing ?? {};
          const tecnicismo = typeof guia.tecnicismo === 'string' ? guia.tecnicismo.trim() : '';
          const naturalidad = typeof guia.naturalidad === 'string' ? guia.naturalidad.trim() : '';
          const ejemplosVidaReal =
            typeof guia.ejemplosVidaReal === 'string' ? guia.ejemplosVidaReal.trim() : '';
          const escenarioProblema =
            typeof parsed.escenarioProblema === 'string' ? parsed.escenarioProblema.trim() : '';
          const solucionReferencia =
            typeof parsed.solucionReferencia === 'string' ? parsed.solucionReferencia.trim() : '';

          const rawMiniAyuda = (parsed.miniAyudaInicial ?? {}) as Record<string, unknown>;
          const preguntasDisparadoras = Array.isArray(rawMiniAyuda.preguntasDisparadoras)
            ? rawMiniAyuda.preguntasDisparadoras
                .map((q: unknown) => (typeof q === 'string' ? q.trim() : ''))
                .filter((q: string) => q.length > 0)
                .slice(0, 3)
            : [];
          const consejoSutil =
            typeof rawMiniAyuda.consejoSutil === 'string' && rawMiniAyuda.consejoSutil.trim().length >= 8
              ? rawMiniAyuda.consejoSutil.trim()
              : 'Identificá primero qué magnitud te piden y verificá que todos los datos estén en unidades coherentes.';
          const finalPreguntas =
            preguntasDisparadoras.length > 0
              ? preguntasDisparadoras
              : [
                  '¿Qué magnitud, estructura o principio científico central está en juego en esta situación?',
                  '¿Cuáles son los datos útiles del enunciado y qué unidades tienen?',
                ];

          const rawEj = parsed.ejercicioInteractivo ?? {};
          const rawTipo = typeof rawEj.tipo === 'string' ? rawEj.tipo.trim() : '';
          let tipo = VALID_EXERCISE_TYPES.has(rawTipo) ? rawTipo : 'desarrollo_libre';
          const preguntaGuia =
            typeof rawEj.preguntaGuia === 'string' && rawEj.preguntaGuia.trim().length >= 8
              ? rawEj.preguntaGuia.trim()
              : 'Resolvé el problema usando los controles de la pizarra y justificá tu procedimiento.';

          const opciones = Array.isArray(rawEj.opciones)
            ? rawEj.opciones
                .slice(0, 4)
                .map((op: Record<string, unknown>, idx: number) => ({
                  id:
                    typeof op?.id === 'string' && op.id.trim()
                      ? op.id.trim().slice(0, 4)
                      : ['A', 'B', 'C', 'D'][idx] || String(idx + 1),
                  texto: typeof op?.texto === 'string' ? op.texto.trim() : '',
                }))
                .filter((op: { id: string; texto: string }) => op.texto.length > 0)
            : [];

          const atomosPaleta = Array.isArray(rawEj.atomosPaleta)
            ? rawEj.atomosPaleta
                .map((sym: unknown) => (typeof sym === 'string' ? sym.trim() : ''))
                .filter((sym: string) => sym.length > 0 && sym.length <= 4)
                .slice(0, 8)
            : [];

          const bloquesFormula = Array.isArray(rawEj.bloquesFormula)
            ? rawEj.bloquesFormula
                .slice(0, 6)
                .map((b: Record<string, unknown>, idx: number) => ({
                  id:
                    typeof b?.id === 'string' && b.id.trim()
                      ? b.id.trim().slice(0, 40)
                      : `bloque_${idx + 1}`,
                  etiqueta: typeof b?.etiqueta === 'string' ? b.etiqueta.trim() : '',
                  unidadSugerida: typeof b?.unidadSugerida === 'string' ? b.unidadSugerida.trim() : '',
                  fichasDisponibles: Array.isArray(b?.fichasDisponibles)
                    ? b.fichasDisponibles
                        .map((f: unknown) => (typeof f === 'string' ? f.trim() : ''))
                        .filter((f: string) => f.length > 0)
                        .slice(0, 6)
                    : [],
                }))
                .filter((b: { etiqueta: string }) => b.etiqueta.length > 0)
            : [];

          const aspectosDesarrollo = Array.isArray(rawEj.aspectosDesarrollo)
            ? rawEj.aspectosDesarrollo
                .map((a: unknown) => (typeof a === 'string' ? a.trim() : ''))
                .filter((a: string) => a.length > 0)
                .slice(0, 4)
            : [];

          if (tipo === 'opcion_multiple' && opciones.length < 2) {
            tipo = 'desarrollo_libre';
          }
          if (tipo === 'armado_formula' && bloquesFormula.length < 1) {
            tipo = 'desarrollo_libre';
          }
          if (tipo === 'constructor_molecular' && atomosPaleta.length < 2) {
            atomosPaleta.push('C', 'H', 'O', 'N', 'Cl');
          }
          if (tipo === 'desarrollo_libre' && aspectosDesarrollo.length === 0) {
            aspectosDesarrollo.push(
              'Principio científico y datos relevantes',
              'Desarrollo o protocolo de intervención',
              'Conclusión verificable',
            );
          }

          if (
            tituloMision.length < 3 ||
            tecnicismo.length < 30 ||
            naturalidad.length < 30 ||
            ejemplosVidaReal.length < 30 ||
            escenarioProblema.length < 40 ||
            solucionReferencia.length < 20
          ) {
            throw new Error('INCOMPLETE_AI_OUTPUT');
          }

          return {
            tituloMision,
            guiaBriefing: {
              tecnicismo,
              naturalidad,
              ejemplosVidaReal,
            },
            escenarioProblema,
            solucionReferencia,
            miniAyudaInicial: {
              preguntasDisparadoras: finalPreguntas,
              consejoSutil,
            },
            ejercicioInteractivo: {
              tipo,
              preguntaGuia,
              opciones,
              atomosPaleta,
              bloquesFormula,
              aspectosDesarrollo,
            },
          };
        }, ThinkingLevel.LOW);
      } catch (err) {
        if (err instanceof Error && err.message === 'INCOMPLETE_AI_OUTPUT') {
          res.status(502).json({
            error:
              'La IA devolvió una misión incompleta. Volvé a presionar "Generar capítulo".',
          });
          return;
        }
        throw err;
      }

      res.json(parsedMission);
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/mission/hint', async (req, res) => {
    try {
      const body = req.body ?? {};
      const rama = asTrimmedString(body.rama, 30);
      const tema = asTrimmedString(body.tema, 200);
      const escenarioProblema = asTrimmedString(body.escenarioProblema, 8000);

      if (!VALID_BRANCHES.has(rama) || !tema || !escenarioProblema) {
        res.status(400).json({ error: 'Faltan datos de la misión para armar la mini ayuda.' });
        return;
      }

      const ai = getAiClient();
      const systemInstruction = [
        'Sos un mentor científico socrático en Field Protocol // 8.',
        'Tu tarea es dar una mini ayuda inicial MUY SUTIL para que un investigador pueda arrancar el problema sin trabarse.',
        'Tenés TERMINANTEMENTE PROHIBIDO dar la respuesta, despejar el cálculo completo o decir qué opción o valor elegir.',
        'Usá español rioplatense claro, sin Title Case y sin usar la palabra "perito".',
      ].join('\n');

      const userPrompt = [
        `Disciplina: ${rama}`,
        `Tema: ${tema}`,
        `Problema:\n${escenarioProblema}`,
        '',
        'Generá 2 o 3 preguntas disparadoras breves y 1 consejo sutil de punto de partida.',
      ].join('\n');

      const hint = await callWithModelFallback(async (model, thinkingConfig) => {
        const response = await ai.models.generateContent({
          model,
          contents: userPrompt,
          config: {
            systemInstruction,
            ...(thinkingConfig ? { thinkingConfig } : {}),
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                preguntasDisparadoras: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                consejoSutil: { type: Type.STRING },
              },
              required: ['preguntasDisparadoras', 'consejoSutil'],
            },
          },
        });

        const rawText = response.text?.trim();
        if (!rawText) throw new Error('INCOMPLETE_AI_OUTPUT');
        const parsed = JSON.parse(rawText) as Record<string, unknown>;
        const preguntas = Array.isArray(parsed.preguntasDisparadoras)
          ? parsed.preguntasDisparadoras
              .map((q) => (typeof q === 'string' ? q.trim() : ''))
              .filter((q) => q.length > 0)
              .slice(0, 3)
          : [];
        const consejo =
          typeof parsed.consejoSutil === 'string' && parsed.consejoSutil.trim().length >= 8
            ? parsed.consejoSutil.trim()
            : 'Empezá anotando los datos con sus unidades y preguntándote qué relación matemática o ley los vincula.';

        return {
          preguntasDisparadoras:
            preguntas.length > 0
              ? preguntas
              : [
                  '¿Cuál es la incógnita concreta que necesitás responder?',
                  '¿Qué principio o regla de conversión vincula tus datos iniciales con esa incógnita?',
                ],
          consejoSutil: consejo,
        };
      }, ThinkingLevel.LOW);

      res.json(hint);
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/training/basic-generate', async (req, res) => {
    try {
      const body = req.body ?? {};
      const rama = asTrimmedString(body.rama, 30);
      const subtemaTitulo = asTrimmedString(body.subtemaTitulo, 200);
      const subtemaDescripcion = asTrimmedString(body.subtemaDescripcion, 400);
      const intentoNumero = Math.max(1, Math.floor(Number(body.intentoNumero) || 1));
      const titulosPrevios = Array.isArray(body.titulosPrevios)
        ? body.titulosPrevios
            .map((t: unknown) => asTrimmedString(t, 160))
            .filter((t: string) => t.length > 0)
            .slice(-15)
        : [];

      if (!VALID_BRANCHES.has(rama) || subtemaTitulo.length < 3) {
        res.status(400).json({ error: 'Seleccioná una disciplina y un fundamento básico válido.' });
        return;
      }

      const ai = getAiClient();

      const systemInstruction = [
        'Sos el instructor de fundamentos básicos de Field Protocol // 8 (estación científica en las Sierras de Córdoba).',
        'El jugador es un investigador entrenando habilidades esenciales y repetibles de base. Tenés PROHIBIDO usar la palabra "perito".',
        'Usá español rioplatense natural ("vos", "calculá", "convertí", "aplicá") con tildes y puntuación impecables.',
        'REGLA DE ESTILO: No uses Title Case en títulos ni etiquetas (mayúscula solo al inicio de oración, nombres propios o símbolos científicos).',
        '',
        'REGLAS DEL EJERCICIO DE FUNDAMENTOS BÁSICOS:',
        '1. Diseñá un ejercicio práctico CONCRETO, directo y ágil sobre el subtema básico pedido, cambiando siempre números, compuestos, unidades, escalas o casos respecto de intentos previos.',
        '2. En consejoPractico redactá 2 o 3 líneas con una regla mnemotécnica, atajo conceptual o método paso a paso muy práctico para aprender a encarar ejercicios de este tipo sin revelar el número final de este ejercicio.',
        '3. En guiaBriefing incluí una explicación ultra clara y didáctica de la base teórica (tecnicismo: regla/propiedad exacta; naturalidad: explicación intuitiva en palabras simples; ejemplosVidaReal: dónde aparece esto en mediciones reales).',
        '4. En escenarioProblema planteá un problema claro de laboratorio o campo con todos los datos necesarios.',
        '5. En solucionReferencia resolvé paso a paso con exactitud.',
        '6. En miniAyudaInicial incluí 2 preguntas disparadoras breves y 1 consejo sutil para arrancar sin regalar la respuesta.',
        '7. En ejercicioInteractivo elegí el formato MÁS ágil entre "armado_formula", "opcion_multiple", "constructor_molecular" (solo Química si trata sobre moléculas/enlaces simples) o "desarrollo_libre".',
      ].join('\n');

      const userPrompt = [
        `Disciplina: ${rama}`,
        `Fundamento básico a practicar: ${subtemaTitulo}`,
        subtemaDescripcion ? `Enfoque esperado: ${subtemaDescripcion}` : '',
        `Número de ejercicio en esta sesión: ${intentoNumero}`,
        titulosPrevios.length > 0
          ? `Títulos o enunciados previos ya practicados (PROHIBIDO repetir números o plantear el mismo caso):\n${titulosPrevios.map((t: string) => `- ${t}`).join('\n')}`
          : 'Primer ejercicio de este subtema: creá un caso fresco y claro.',
        '',
        'Generá un ejercicio distinto y nuevo respetando estrictamente el esquema JSON.',
      ]
        .filter(Boolean)
        .join('\n');

      const parsedBasic = await callWithModelFallback(async (model, thinkingConfig) => {
        const response = await ai.models.generateContent({
          model,
          contents: userPrompt,
          config: {
            systemInstruction,
            ...(thinkingConfig ? { thinkingConfig } : {}),
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                tituloMision: { type: Type.STRING },
                consejoPractico: {
                  type: Type.STRING,
                  description:
                    'Consejo práctico concreto (regla útil, orden de pasos o verificación rápida) aplicable a esta categoría sin revelar el resultado.',
                },
                guiaBriefing: {
                  type: Type.OBJECT,
                  properties: {
                    tecnicismo: { type: Type.STRING },
                    naturalidad: { type: Type.STRING },
                    ejemplosVidaReal: { type: Type.STRING },
                  },
                  required: ['tecnicismo', 'naturalidad', 'ejemplosVidaReal'],
                },
                escenarioProblema: { type: Type.STRING },
                solucionReferencia: { type: Type.STRING },
                miniAyudaInicial: {
                  type: Type.OBJECT,
                  properties: {
                    preguntasDisparadoras: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    consejoSutil: { type: Type.STRING },
                  },
                  required: ['preguntasDisparadoras', 'consejoSutil'],
                },
                ejercicioInteractivo: {
                  type: Type.OBJECT,
                  properties: {
                    tipo: { type: Type.STRING },
                    preguntaGuia: { type: Type.STRING },
                    opciones: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          id: { type: Type.STRING },
                          texto: { type: Type.STRING },
                        },
                        required: ['id', 'texto'],
                      },
                    },
                    atomosPaleta: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    bloquesFormula: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          id: { type: Type.STRING },
                          etiqueta: { type: Type.STRING },
                          unidadSugerida: { type: Type.STRING },
                          fichasDisponibles: {
                            type: Type.ARRAY,
                            items: { type: Type.STRING },
                          },
                        },
                        required: ['id', 'etiqueta', 'unidadSugerida', 'fichasDisponibles'],
                      },
                    },
                    aspectosDesarrollo: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                  required: [
                    'tipo',
                    'preguntaGuia',
                    'opciones',
                    'atomosPaleta',
                    'bloquesFormula',
                    'aspectosDesarrollo',
                  ],
                },
              },
              required: [
                'tituloMision',
                'consejoPractico',
                'guiaBriefing',
                'escenarioProblema',
                'solucionReferencia',
                'miniAyudaInicial',
                'ejercicioInteractivo',
              ],
            },
          },
        });

        const rawText = response.text?.trim();
        if (!rawText) throw new Error('INCOMPLETE_AI_OUTPUT');

        const parsed = JSON.parse(rawText);
        const tituloMision = typeof parsed.tituloMision === 'string' ? parsed.tituloMision.trim() : '';
        const consejoPractico =
          typeof parsed.consejoPractico === 'string' ? parsed.consejoPractico.trim() : '';
        const guia = parsed.guiaBriefing ?? {};
        const tecnicismo = typeof guia.tecnicismo === 'string' ? guia.tecnicismo.trim() : '';
        const naturalidad = typeof guia.naturalidad === 'string' ? guia.naturalidad.trim() : '';
        const ejemplosVidaReal =
          typeof guia.ejemplosVidaReal === 'string' ? guia.ejemplosVidaReal.trim() : '';
        const escenarioProblema =
          typeof parsed.escenarioProblema === 'string' ? parsed.escenarioProblema.trim() : '';
        const solucionReferencia =
          typeof parsed.solucionReferencia === 'string' ? parsed.solucionReferencia.trim() : '';

        const rawMiniAyuda = (parsed.miniAyudaInicial ?? {}) as Record<string, unknown>;
        const preguntasDisparadoras = Array.isArray(rawMiniAyuda.preguntasDisparadoras)
          ? rawMiniAyuda.preguntasDisparadoras
              .map((q: unknown) => (typeof q === 'string' ? q.trim() : ''))
              .filter((q: string) => q.length > 0)
              .slice(0, 3)
          : [];
        const consejoSutil =
          typeof rawMiniAyuda.consejoSutil === 'string' && rawMiniAyuda.consejoSutil.trim().length >= 8
            ? rawMiniAyuda.consejoSutil.trim()
            : 'Verificá primero qué regla básica conecta tus datos iniciales con el resultado esperado.';

        const rawEj = parsed.ejercicioInteractivo ?? {};
        const rawTipo = typeof rawEj.tipo === 'string' ? rawEj.tipo.trim() : '';
        let tipo = VALID_EXERCISE_TYPES.has(rawTipo) ? rawTipo : 'desarrollo_libre';
        if (rama === 'Matemáticas' && tipo === 'constructor_molecular') {
          tipo = 'armado_formula';
        }
        const preguntaGuia =
          typeof rawEj.preguntaGuia === 'string' && rawEj.preguntaGuia.trim().length >= 8
            ? rawEj.preguntaGuia.trim()
            : 'Completá la resolución paso a paso en la pizarra.';

        const opciones = Array.isArray(rawEj.opciones)
          ? rawEj.opciones
              .slice(0, 4)
              .map((op: Record<string, unknown>, idx: number) => ({
                id:
                  typeof op?.id === 'string' && op.id.trim()
                    ? op.id.trim().slice(0, 4)
                    : ['A', 'B', 'C', 'D'][idx] || String(idx + 1),
                texto: typeof op?.texto === 'string' ? op.texto.trim() : '',
              }))
              .filter((op: { id: string; texto: string }) => op.texto.length > 0)
          : [];

        const atomosPaleta = Array.isArray(rawEj.atomosPaleta)
          ? rawEj.atomosPaleta
              .map((sym: unknown) => (typeof sym === 'string' ? sym.trim() : ''))
              .filter((sym: string) => sym.length > 0 && sym.length <= 4)
              .slice(0, 8)
          : [];

        const bloquesFormula = Array.isArray(rawEj.bloquesFormula)
          ? rawEj.bloquesFormula
              .slice(0, 6)
              .map((b: Record<string, unknown>, idx: number) => ({
                id:
                  typeof b?.id === 'string' && b.id.trim()
                    ? b.id.trim().slice(0, 40)
                    : `bloque_${idx + 1}`,
                etiqueta: typeof b?.etiqueta === 'string' ? b.etiqueta.trim() : '',
                unidadSugerida: typeof b?.unidadSugerida === 'string' ? b.unidadSugerida.trim() : '',
                fichasDisponibles: Array.isArray(b?.fichasDisponibles)
                  ? b.fichasDisponibles
                      .map((f: unknown) => (typeof f === 'string' ? f.trim() : ''))
                      .filter((f: string) => f.length > 0)
                      .slice(0, 6)
                  : [],
              }))
              .filter((b: { etiqueta: string }) => b.etiqueta.length > 0)
          : [];

        const aspectosDesarrollo = Array.isArray(rawEj.aspectosDesarrollo)
          ? rawEj.aspectosDesarrollo
              .map((a: unknown) => (typeof a === 'string' ? a.trim() : ''))
              .filter((a: string) => a.length > 0)
              .slice(0, 4)
          : [];

        if (tipo === 'opcion_multiple' && opciones.length < 2) tipo = 'desarrollo_libre';
        if (tipo === 'armado_formula' && bloquesFormula.length < 1) tipo = 'desarrollo_libre';
        if (tipo === 'constructor_molecular' && atomosPaleta.length < 2) {
          atomosPaleta.push('C', 'H', 'O', 'N', 'Cl');
        }
        if (tipo === 'desarrollo_libre' && aspectosDesarrollo.length === 0) {
          aspectosDesarrollo.push('Regla básica aplicada', 'Cálculo y verificación de resultado');
        }

        if (
          tituloMision.length < 3 ||
          tecnicismo.length < 20 ||
          naturalidad.length < 20 ||
          escenarioProblema.length < 30 ||
          solucionReferencia.length < 15
        ) {
          throw new Error('INCOMPLETE_AI_OUTPUT');
        }

        return {
          capitulo: intentoNumero,
          rama,
          tema: subtemaTitulo,
          tituloMision,
          consejoPractico:
            consejoPractico ||
            'Escribí siempre los factores de conversión o propiedades paso a paso y comprobá que el orden de magnitud final tenga sentido.',
          guiaBriefing: {
            tecnicismo,
            naturalidad,
            ejemplosVidaReal:
              ejemplosVidaReal || 'Este fundamento aparece de forma directa en cálculos y mediciones de laboratorio.',
          },
          escenarioProblema,
          solucionReferencia,
          miniAyudaInicial: {
            preguntasDisparadoras:
              preguntasDisparadoras.length > 0
                ? preguntasDisparadoras
                : [
                    '¿Qué propiedad fundamental o factor de conversión conecta los datos del enunciado?',
                    '¿Qué unidad o forma matemática necesitás obtener al final?',
                  ],
            consejoSutil,
          },
          ejercicioInteractivo: {
            tipo,
            preguntaGuia,
            opciones,
            atomosPaleta,
            bloquesFormula,
            aspectosDesarrollo,
          },
        };
      }, ThinkingLevel.LOW);

      res.json(parsedBasic);
    } catch (error) {
      if (error instanceof Error && error.message === 'INCOMPLETE_AI_OUTPUT') {
        res.status(502).json({
          error: 'La IA devolvió un ejercicio incompleto. Intentá generarlo nuevamente.',
        });
        return;
      }
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/mission/evaluate', async (req, res) => {
    try {
      const body = req.body ?? {};
      const rama = asTrimmedString(body.rama, 30);
      const tema = asTrimmedString(body.tema, 200);
      const resumenHistoria = asTrimmedString(body.resumenHistoria, 4000);
      const tituloMision = asTrimmedString(body.tituloMision, 300);
      const escenarioProblema = asTrimmedString(body.escenarioProblema, 10000);
      const solucionReferencia = asTrimmedString(body.solucionReferencia, 10000);
      const tipoEjercicio = asTrimmedString(body.tipoEjercicio, 40);
      const resumenInteractivo = asTrimmedString(body.resumenInteractivo, 8000);
      const intentoUsuario = asTrimmedString(body.intentoUsuario, 10000);
      const capituloActual = Number(body.capituloActual);
      const esEntrenamiento = Boolean(body.esEntrenamiento);

      if (!VALID_BRANCHES.has(rama) || !tema || !tituloMision || !escenarioProblema || !solucionReferencia) {
        res.status(400).json({ error: 'Faltan datos de la misión activa para evaluar.' });
        return;
      }
      if (intentoUsuario.length < 5 && resumenInteractivo.length < 5) {
        res.status(400).json({
          error: 'Completá la configuración interactiva y tu justificación en la pizarra antes de ejecutar la solución.',
        });
        return;
      }
      if (!Number.isInteger(capituloActual) || capituloActual < 1) {
        res.status(400).json({ error: 'Número de capítulo inválido.' });
        return;
      }

      const ai = getAiClient();

      const systemInstruction = [
        'Sos el evaluador socrático e investigador jefe de Field Protocol // 8 (nivel ingreso y primer año universitario).',
        'El jugador es un investigador científico de campo. Tenés PROHIBIDO usar la palabra "perito".',
        'Usá español rioplatense natural, con ortografía, puntuación y tildes impecables. No uses Title Case en títulos ni nombres de fichas (usá mayúscula solo al inicio de oración, nombres propios o símbolos científicos).',
        '',
        'CRITERIOS DE EVALUACIÓN:',
        '1. Evaluá TODO EL CONJUNTO enviado por el jugador: tanto su selección, configuración molecular o bloques armados en la pizarra interactiva COMO su justificación/planteo escrito.',
        '2. Marcá esCorrecto = true SOLO si la configuración/selección interactiva Y el razonamiento científico/matemático (justificación, fórmulas, estequiometría, enlaces, unidades o explicación) son correctos y coherentes entre sí (aceptando equivalencias válidas y redondeo razonable).',
        '3. Si la opción elegida es incorrecta, si la molécula/octeto construido tiene pares o enlaces erróneos, si faltan unidades o valores clave en los bloques, o si la justificación es superficial o errónea, marcá esCorrecto = false.',
        '',
        'COMPORTAMIENTO SI esCorrecto = false:',
        '- Tenés TERMINANTEMENTE PROHIBIDO dar la respuesta correcta, decir cuál opción/átomo/enlace/número es el correcto o despejar la fórmula por el jugador.',
        '- En narrativaResultado: narrá la consecuencia física, química, matemática o biológica realista de esa elección o configuración exacta del jugador en la estación de campo de las Sierras de Córdoba.',
        '- En pistaSocratica: formulá una pregunta guía o pista conceptual breve para que el jugador detecte por sí mismo el fallo en su selección, armado o razonamiento.',
        '- Dejá nuevoResumenHistoria como "", resumenUltimoCapitulo como "" y nuevasFichas como [].',
        '',
        esEntrenamiento
          ? [
              'COMPORTAMIENTO SI esCorrecto = true (MODO CAMPO DE ENTRENAMIENTO):',
              '- En narrativaResultado: narrá la validación exitosa de la práctica y su utilidad técnica en la estación.',
              '- En pistaSocratica: dejá "" o un comentario breve validando el método aplicado.',
              '- OBLIGATORIO en entrenamiento: dejá nuevoResumenHistoria como "", resumenUltimoCapitulo como "" y nuevasFichas como [] (no se otorgan fichas en entrenamiento).',
            ].join('\n')
          : [
              'COMPORTAMIENTO SI esCorrecto = true:',
              '- En narrativaResultado: narrá el éxito de la intervención científica y su impacto inmediato en la estación de campo.',
              '- En pistaSocratica: dejá "" o un comentario breve validando el método científico aplicado.',
              '- En resumenUltimoCapitulo: redactá un resumen breve (1 a 2 oraciones claras en segunda persona) enfocado exclusivamente en lo que lograste resolver en ESTE capítulo puntual (sin repetir toda la historia anterior).',
              '- En nuevoResumenHistoria: redactá una versión actualizada del resumen acumulado de la campaña (2 a 4 oraciones en segunda persona) que integre el resumen previo con este nuevo logro.',
              '- En nuevasFichas: extraé entre 1 y 3 fichas científicas clave aplicadas en este capítulo. Cada ficha debe tener tipo ("Fórmula", "Molécula", "Elemento" o "Ley/Concepto"), nombre (en formato oración, sin Title Case), expresion (ecuación, fórmula o símbolo), explicacion (clara, explicando cada variable o mecanismo) y usoCotidiano (ejemplo concreto del día a día).',
            ].join('\n'),
      ].join('\n');

      const userPrompt = [
        `${esEntrenamiento ? 'Práctica de entrenamiento' : `Capítulo: ${capituloActual}`} | Disciplina: ${rama} | Tema: ${tema}`,
        `Título de misión: ${tituloMision}`,
        `Modalidad interactiva: ${tipoEjercicio || 'desarrollo_libre'}`,
        !esEntrenamiento ? `Resumen previo de la historia:\n${resumenHistoria}` : '',
        '',
        `Escenario del problema:\n${escenarioProblema}`,
        '',
        `Solución de referencia (confidencial para el jugador):\n${solucionReferencia}`,
        '',
        resumenInteractivo
          ? `Configuración / selección interactiva del jugador:\n"""\n${resumenInteractivo}\n"""\n`
          : '',
        `Justificación y planteo del jugador:\n"""\n${intentoUsuario || '(Sin justificación escrita)'}\n"""`,
      ]
        .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
        .join('\n');

      const parsedEvaluation = await callWithModelFallback(async (model, thinkingConfig) => {
        const response = await ai.models.generateContent({
          model,
          contents: userPrompt,
          config: {
            systemInstruction,
            ...(thinkingConfig ? { thinkingConfig } : {}),
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                esCorrecto: {
                  type: Type.BOOLEAN,
                  description: 'True si tanto la configuración interactiva como el razonamiento y resultado son correctos.',
                },
                narrativaResultado: {
                  type: Type.STRING,
                  description:
                    'Consecuencia realista del error en la historia (si es incorrecto) o éxito de la intervención (si es correcto).',
                },
                pistaSocratica: {
                  type: Type.STRING,
                  description:
                    'Pregunta guía o pista conceptual sin revelar la respuesta (si es incorrecto), o cadena vacía si es correcto.',
                },
                resumenUltimoCapitulo: {
                  type: Type.STRING,
                  description:
                    'Resumen breve de 1 a 2 oraciones exclusivamente de este capítulo si es correcto en campaña; vacío en entrenamiento o si es incorrecto.',
                },
                nuevoResumenHistoria: {
                  type: Type.STRING,
                  description:
                    'Resumen narrativo acumulado actualizado si es correcto en campaña; cadena vacía si es incorrecto o entrenamiento.',
                },
                nuevasFichas: {
                  type: Type.ARRAY,
                  description:
                    'Entre 1 y 3 fichas científicas desbloqueadas si es correcto en campaña; vacío en entrenamiento o si es incorrecto.',
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      tipo: {
                        type: Type.STRING,
                        description: 'Debe ser exactamente: Fórmula, Molécula, Elemento o Ley/Concepto.',
                      },
                      nombre: { type: Type.STRING },
                      expresion: { type: Type.STRING },
                      explicacion: { type: Type.STRING },
                      usoCotidiano: { type: Type.STRING },
                    },
                    required: ['tipo', 'nombre', 'expresion', 'explicacion', 'usoCotidiano'],
                  },
                },
              },
              required: [
                'esCorrecto',
                'narrativaResultado',
                'pistaSocratica',
                'resumenUltimoCapitulo',
                'nuevoResumenHistoria',
                'nuevasFichas',
              ],
            },
          },
        });

        const rawText = response.text?.trim();
        if (!rawText) {
          throw new Error('INCOMPLETE_AI_OUTPUT');
        }

        const parsed = JSON.parse(rawText);
        const esCorrecto = Boolean(parsed.esCorrecto);
        const narrativaResultado = String(parsed.narrativaResultado ?? '').trim();
        const pistaSocratica = String(parsed.pistaSocratica ?? '').trim();

        if (narrativaResultado.length < 15 || (!esCorrecto && pistaSocratica.length < 10)) {
          throw new Error('INCOMPLETE_AI_OUTPUT');
        }

        const rawFichas = !esEntrenamiento && Array.isArray(parsed.nuevasFichas)
          ? parsed.nuevasFichas
          : [];
        const sanitizedFichas = esCorrecto && !esEntrenamiento
          ? rawFichas.slice(0, 3).map((item: Record<string, unknown>) => ({
              tipo: VALID_CARD_TYPES.has(String(item.tipo)) ? String(item.tipo) : 'Ley/Concepto',
              nombre: String(item.nombre ?? '').trim() || 'Concepto científico',
              expresion: String(item.expresion ?? '').trim() || '—',
              explicacion: String(item.explicacion ?? '').trim(),
              usoCotidiano: String(item.usoCotidiano ?? '').trim(),
            }))
          : [];

        return {
          esCorrecto,
          narrativaResultado,
          pistaSocratica,
          nuevoResumenHistoria:
            esCorrecto && !esEntrenamiento ? String(parsed.nuevoResumenHistoria ?? '').trim() : '',
          resumenUltimoCapitulo:
            esCorrecto && !esEntrenamiento ? String(parsed.resumenUltimoCapitulo ?? '').trim() : '',
          nuevasFichas: sanitizedFichas,
        };
      }, ThinkingLevel.MEDIUM);

      res.json(parsedEvaluation);
    } catch (error) {
      if (error instanceof Error && error.message === 'INCOMPLETE_AI_OUTPUT') {
        res.status(502).json({
          error: 'El evaluador devolvió una respuesta incompleta. Volvé a presionar "Ejecutar solución".',
        });
        return;
      }
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/tutor/guide', async (req, res) => {
    try {
      const body = req.body ?? {};
      const capituloActual = Number(body.capituloActual) || 1;
      const entrenamientosCompletados = Math.max(0, Number(body.entrenamientosCompletados) || 0);
      const rangoInvestigador = asTrimmedString(body.rangoInvestigador, 80) || 'Investigador novato';
      const resumenHistoria = asTrimmedString(body.resumenHistoria, 3000);
      const historialRaw = Array.isArray(body.historialCapitulos) ? body.historialCapitulos.slice(-24) : [];
      const bitacoraRaw = Array.isArray(body.bitacora) ? body.bitacora.slice(0, 40) : [];

      const historialText =
        historialRaw.length > 0
          ? historialRaw
              .map((h: Record<string, unknown>) => {
                const cap = Number(h?.capitulo) || '?';
                const ramaH = asTrimmedString(h?.rama, 30);
                const temaH = asTrimmedString(h?.tema, 160);
                return `- Cap. ${cap} (${ramaH}): ${temaH}`;
              })
              .join('\n')
          : '- Ningún capítulo completado todavía (el investigador está por comenzar el capítulo 1).';

      const bitacoraText =
        bitacoraRaw.length > 0
          ? bitacoraRaw
              .map((b: Record<string, unknown>) => {
                const ramaB = asTrimmedString(b?.rama, 30);
                const tipoB = asTrimmedString(b?.tipo, 30);
                const nombreB = asTrimmedString(b?.nombre, 140);
                return `- [${ramaB} · ${tipoB}] ${nombreB}`;
              })
              .join('\n')
          : '- Bitácora vacía por ahora.';

      const ai = getAiClient();

      const systemInstruction = [
        'Sos el tutor académico y mentor científico de Field Protocol // 8 (nivel ingreso y primer año universitario en Química, Física, Biología y Matemáticas).',
        'El jugador es un investigador científico de campo en una estación de las Sierras de Córdoba. Tenés PROHIBIDO usar la palabra "perito".',
        'Escribí en español rioplatense natural ("vos", "podés", "conviene que", "seguí"), con tildes y puntuación impecables.',
        'REGLA DE ESTILO: No uses mayúsculas iniciales en cada palabra (nada de Title Case). Usá mayúscula solo al inicio de oración, en nombres propios o en símbolos científicos.',
        '',
        'TU OBJETIVO:',
        '1. Analizá los capítulos ya resueltos y las fichas de bitácora del jugador para darle una orientación realista de cómo continuar en cada uno de los 4 rubros: Química, Física, Biología y Matemáticas.',
        '2. En diagnosticoGeneral (2 a 3 oraciones claras): evaluá el equilibrio actual entre disciplinas y sugerí un criterio práctico para organizar sus próximos pasos.',
        '3. En fraseMotivacional: elegí una cita real y célebre (o un fragmento breve y fiel traducido al español) de un científico o matemático histórico (por ejemplo: Marie Curie, Richard Feynman, Emmy Noether, Galileo Galilei, Rosalind Franklin, Leonhard Euler, Carl Friedrich Gauss, Bernardo Houssay, César Milstein, Louis Pasteur, Ada Lovelace o Carl Sagan). Nunca inventes citas falsas.',
        '4. En orientaciones: entregá EXACTAMENTE 4 recomendaciones, una para cada disciplina en este orden: "Química", "Física", "Biología", "Matemáticas".',
        '   Para cada disciplina incluí:',
        '   - rama: el nombre exacto de la disciplina.',
        '   - temaSugerido: un título de tema concreto, universitario y bien acotado (listo para usarse directamente para generar un nuevo capítulo). No repitas literalmente temas ya completados en el historial.',
        '   - consejoRuta: consejo claro y práctico (2 a 3 oraciones) sobre cómo conviene encarar esta disciplina y cómo conectarla con lo ya visto o con las bases necesarias.',
        '   - porQueAhora: 1 oración directa explicando por qué conviene estudiar ese tema puntual en este momento.',
      ].join('\n');

      const userPrompt = [
        `Capítulo actual por jugar: ${capituloActual}`,
        `Rango actual: ${rangoInvestigador}`,
        `Prácticas libres completadas: ${entrenamientosCompletados}`,
        `Resumen de campaña:\n${resumenHistoria || 'Inicio de campaña.'}`,
        '',
        `Capítulos completados:\n${historialText}`,
        '',
        `Fichas registradas en bitácora:\n${bitacoraText}`,
        '',
        'Generá la orientación del tutor respetando el esquema JSON solicitado.',
      ].join('\n');

      const parsedGuide = await callWithModelFallback(async (model, thinkingConfig) => {
        const response = await ai.models.generateContent({
          model,
          contents: userPrompt,
          config: {
            systemInstruction,
            ...(thinkingConfig ? { thinkingConfig } : {}),
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                diagnosticoGeneral: {
                  type: Type.STRING,
                  description: 'Análisis breve (2 a 3 oraciones) de cómo viene avanzando el investigador y qué conviene priorizar.',
                },
                fraseMotivacional: {
                  type: Type.OBJECT,
                  properties: {
                    texto: { type: Type.STRING, description: 'Cita o fragmento real traducido al español.' },
                    autor: { type: Type.STRING, description: 'Nombre del científico o matemático.' },
                    disciplina: { type: Type.STRING, description: 'Área científica o matemática del autor.' },
                  },
                  required: ['texto', 'autor', 'disciplina'],
                },
                orientaciones: {
                  type: Type.ARRAY,
                  description: 'Exactamente 4 orientaciones, una para Química, Física, Biología y Matemáticas.',
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      rama: { type: Type.STRING },
                      temaSugerido: { type: Type.STRING },
                      consejoRuta: { type: Type.STRING },
                      porQueAhora: { type: Type.STRING },
                    },
                    required: ['rama', 'temaSugerido', 'consejoRuta', 'porQueAhora'],
                  },
                },
              },
              required: ['diagnosticoGeneral', 'fraseMotivacional', 'orientaciones'],
            },
          },
        });

        const rawText = response.text?.trim();
        if (!rawText) {
          throw new Error('INCOMPLETE_AI_OUTPUT');
        }

        const parsed = JSON.parse(rawText);
        const diagnosticoGeneral = asTrimmedString(parsed.diagnosticoGeneral, 1200);
        const rawQuote = (parsed.fraseMotivacional ?? {}) as Record<string, unknown>;
        const quoteText = asTrimmedString(rawQuote.texto, 600);
        const quoteAuthor = asTrimmedString(rawQuote.autor, 120);
        const quoteDiscipline = asTrimmedString(rawQuote.disciplina, 120);

        const rawOrientaciones = Array.isArray(parsed.orientaciones) ? parsed.orientaciones : [];
        const fallbackDefaults: Record<
          string,
          { temaSugerido: string; consejoRuta: string; porQueAhora: string }
        > = {
          Química: {
            temaSugerido: 'Estequiometría y reactivo limitante en reacciones en solución',
            consejoRuta:
              'Asegurate de dominar la conversión entre masa, moles y molaridad antes de pasar a equilibrio químico o titulación ácido-base.',
            porQueAhora:
              'Es la columna vertebral cuantitativa para cualquier análisis experimental de laboratorio.',
          },
          Física: {
            temaSugerido: 'Leyes de Newton, diagramas de cuerpo libre y rozamiento',
            consejoRuta:
              'Antes de memorizar fórmulas, dibujá siempre todas las fuerzas actuantes y definí un sistema de referencia coherente.',
            porQueAhora:
              'Consolidar dinámica te prepara directamente para trabajo, energía y conservación.',
          },
          Biología: {
            temaSugerido: 'Transporte a través de membranas celulares y ósmosis',
            consejoRuta:
              'Relacioná la estructura de la bicapa lipídica con los gradientes de concentración para entender por qué una célula gana o pierde agua.',
            porQueAhora:
              'Conecta la química de soluciones con el funcionamiento fisiológico real de los tejidos.',
          },
          Matemáticas: {
            temaSugerido: 'Funciones exponenciales y logarítmicas en modelos de laboratorio',
            consejoRuta:
              'Practicá leer gráficos, despejar exponentes con logaritmos e interpretar tasas de cambio en escalas reales como el pH o el decaimiento.',
            porQueAhora:
              'Las escalas logarítmicas y exponenciales aparecen de forma directa en química, física y biología.',
          },
        };

        const orderedBranches = ['Química', 'Física', 'Biología', 'Matemáticas'] as const;
        const orientaciones = orderedBranches.map((branch) => {
          const match = rawOrientaciones.find(
            (item: Record<string, unknown>) => asTrimmedString(item?.rama, 30) === branch,
          ) as Record<string, unknown> | undefined;

          const temaSugerido = asTrimmedString(match?.temaSugerido, 200);
          const consejoRuta = asTrimmedString(match?.consejoRuta, 900);
          const porQueAhora = asTrimmedString(match?.porQueAhora, 400);
          const fb = fallbackDefaults[branch];

          return {
            rama: branch,
            temaSugerido: temaSugerido.length >= 3 ? temaSugerido : fb.temaSugerido,
            consejoRuta: consejoRuta.length >= 15 ? consejoRuta : fb.consejoRuta,
            porQueAhora: porQueAhora.length >= 10 ? porQueAhora : fb.porQueAhora,
          };
        });

        if (diagnosticoGeneral.length < 20) {
          throw new Error('INCOMPLETE_AI_OUTPUT');
        }

        return {
          diagnosticoGeneral,
          fraseMotivacional: {
            texto:
              quoteText.length >= 10
                ? quoteText
                : 'Nada en la vida debe ser temido, solamente comprendido. Ahora es momento de comprender más, para temer menos.',
            autor: quoteAuthor || 'Marie Curie',
            disciplina: quoteDiscipline || 'Física y Química',
          },
          orientaciones,
        };
      }, ThinkingLevel.LOW);

      res.json(parsedGuide);
    } catch (error) {
      if (error instanceof Error && error.message === 'INCOMPLETE_AI_OUTPUT') {
        res.status(502).json({
          error: 'El tutor devolvió una respuesta incompleta. Intentá actualizar nuevamente.',
        });
        return;
      }
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  const mediaCache = new Map<string, { fetchedAt: number; items: { src: string; alt: string; caption: string }[] }>();
  const quoteCache = new Map<string, { fetchedAt: number; quotes: string[] }>();

  const MEDIA_QUERIES: Record<string, { openverse: string[]; nasa?: string }> = {
    Química: {
      openverse: ['chemistry laboratory', 'chemistry flasks titration', 'analytical chemistry lab'],
      nasa: 'wet chemistry laboratory',
    },
    Física: {
      openverse: ['physics laser optics', 'physics laboratory oscilloscope', 'prism light refraction'],
      nasa: 'physics laboratory optics',
    },
    Biología: {
      openverse: ['microscope biology', 'petri dish laboratory', 'cellular biology microscope'],
      nasa: 'biology microscope',
    },
    Matemáticas: {
      openverse: ['mathematics blackboard', 'geometry compass drafting', 'calculus equations chalkboard'],
    },
  };

  const WIKIQUOTE_AUTHORS = [
    { page: 'Marie_Curie', autor: 'Marie Curie', disciplina: 'Física y Química' },
    { page: 'Galileo_Galilei', autor: 'Galileo Galilei', disciplina: 'Física y Astronomía' },
    { page: 'Isaac_Newton', autor: 'Isaac Newton', disciplina: 'Física y Matemáticas' },
    { page: 'Louis_Pasteur', autor: 'Louis Pasteur', disciplina: 'Química y Microbiología' },
    { page: 'Richard_Feynman', autor: 'Richard Feynman', disciplina: 'Física' },
    { page: 'René_Descartes', autor: 'René Descartes', disciplina: 'Matemáticas y Filosofía natural' },
    { page: 'Henri_Poincaré', autor: 'Henri Poincaré', disciplina: 'Matemáticas y Física' },
    { page: 'Niels_Bohr', autor: 'Niels Bohr', disciplina: 'Física cuántica' },
    { page: 'Charles_Darwin', autor: 'Charles Darwin', disciplina: 'Biología' },
    { page: 'Albert_Einstein', autor: 'Albert Einstein', disciplina: 'Física teórica' },
    { page: 'Blaise_Pascal', autor: 'Blaise Pascal', disciplina: 'Matemáticas y Física' },
    { page: 'Johannes_Kepler', autor: 'Johannes Kepler', disciplina: 'Astronomía y Matemáticas' },
  ];

  const FALLBACK_SCIENTIST_QUOTES = [
    {
      texto: 'Nada en la vida debe ser temido, solamente comprendido. Ahora es momento de comprender más, para temer menos.',
      autor: 'Marie Curie',
      disciplina: 'Física y Química',
    },
    {
      texto: 'El gran libro de la naturaleza está escrito con símbolos matemáticos.',
      autor: 'Galileo Galilei',
      disciplina: 'Física y Astronomía',
    },
    {
      texto: 'El principio básico es que no debés engañarte a vos mismo, porque sos la persona más fácil de engañar.',
      autor: 'Richard Feynman',
      disciplina: 'Física',
    },
    {
      texto: 'El sabio no estudia la naturaleza porque sea útil; la estudia porque le place, y le place porque es bella.',
      autor: 'Henri Poincaré',
      disciplina: 'Matemáticas y Física',
    },
    {
      texto: 'El azar solo favorece a la mente que se ha preparado con método y observación.',
      autor: 'Louis Pasteur',
      disciplina: 'Química y Microbiología',
    },
    {
      texto: 'La ciencia es una herramienta de progreso; no existen ciencias aplicadas, sino aplicaciones de la ciencia.',
      autor: 'Bernardo Houssay',
      disciplina: 'Fisiología y Medicina',
    },
  ];

  function cleanWikiquoteText(rawHtml: string): string {
    return rawHtml
      .replace(/<[^>]+>/g, ' ')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&laquo;|&raquo;|«|»/g, '')
      .replace(/&nbsp;|&#160;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
      .replace(/\[\s*\d+\s*\]/g, '')
      .replace(/\s+([.,;:!?])/g, '$1')
      .replace(/\s+/g, ' ')
      .trim();
  }

  app.get('/api/media/scenes', async (req, res) => {
    const ramaRaw = asTrimmedString(req.query.rama, 30);
    const rama = VALID_BRANCHES.has(ramaRaw) ? ramaRaw : 'Química';
    const now = Date.now();
    const cached = mediaCache.get(rama);
    if (cached && now - cached.fetchedAt < 20 * 60 * 1000 && cached.items.length > 0) {
      const shuffled = [...cached.items].sort(() => Math.random() - 0.5);
      res.json({ scenes: shuffled.slice(0, 6) });
      return;
    }

    const querySet = MEDIA_QUERIES[rama] ?? MEDIA_QUERIES.Química;
    const collected: { src: string; alt: string; caption: string }[] = [];
    const seenUrls = new Set<string>();
    const headers = { 'User-Agent': 'FieldProtocol8/1.0' };

    const openverseQuery =
      querySet.openverse[Math.floor(Math.random() * querySet.openverse.length)];

    const tasks: Promise<void>[] = [
      (async () => {
        try {
          const url = `https://api.openverse.org/v1/images/?page_size=8&q=${encodeURIComponent(openverseQuery)}`;
          const r = await fetch(url, { headers, signal: AbortSignal.timeout(3500) });
          if (!r.ok) return;
          const j = (await r.json()) as { results?: Array<{ title?: string; thumbnail?: string; url?: string }> };
          for (const item of j.results ?? []) {
            const src = typeof item.thumbnail === 'string' && item.thumbnail ? item.thumbnail : item.url;
            if (!src || !src.startsWith('https://') || seenUrls.has(src)) continue;
            seenUrls.add(src);
            const title = asTrimmedString(item.title, 80) || `Laboratorio de ${rama}`;
            collected.push({
              src,
              alt: `Fotografía científica de ${rama}: ${title}`,
              caption: title,
            });
          }
        } catch {
          // Fallback gracefully to local scenes on client
        }
      })(),
    ];

    if (querySet.nasa) {
      tasks.push(
        (async () => {
          try {
            const url = `https://images-api.nasa.gov/search?media_type=image&q=${encodeURIComponent(querySet.nasa!)}`;
            const r = await fetch(url, { headers, signal: AbortSignal.timeout(3500) });
            if (!r.ok) return;
            const j = (await r.json()) as {
              collection?: {
                items?: Array<{
                  data?: Array<{ title?: string }>;
                  links?: Array<{ href?: string }>;
                }>;
              };
            };
            for (const item of (j.collection?.items ?? []).slice(0, 5)) {
              const src = item.links?.[0]?.href;
              if (!src || !src.startsWith('https://') || seenUrls.has(src)) continue;
              seenUrls.add(src);
              const title = asTrimmedString(item.data?.[0]?.title, 80) || `Archivo científico · ${rama}`;
              collected.push({
                src,
                alt: `Archivo científico de ${rama}: ${title}`,
                caption: title,
              });
            }
          } catch {
            // Ignore NASA fetch errors cleanly
          }
        })(),
      );
    }

    await Promise.all(tasks);

    if (collected.length > 0) {
      mediaCache.set(rama, { fetchedAt: now, items: collected });
    }
    const shuffled = [...collected].sort(() => Math.random() - 0.5);
    res.json({ scenes: shuffled.slice(0, 6) });
  });

  app.get('/api/tutor/quote', async (req, res) => {
    const excludeAutor = asTrimmedString(req.query.exclude, 80).toLowerCase();
    const candidates = WIKIQUOTE_AUTHORS.filter(
      (a) => a.autor.toLowerCase() !== excludeAutor,
    );
    const chosen =
      candidates[Math.floor(Math.random() * candidates.length)] ?? WIKIQUOTE_AUTHORS[0];

    const now = Date.now();
    const cached = quoteCache.get(chosen.page);
    if (cached && now - cached.fetchedAt < 60 * 60 * 1000 && cached.quotes.length > 0) {
      const texto = cached.quotes[Math.floor(Math.random() * cached.quotes.length)];
      res.json({
        texto,
        autor: chosen.autor,
        disciplina: chosen.disciplina,
        source: 'wikiquote',
      });
      return;
    }

    try {
      const url = `https://es.wikiquote.org/w/api.php?action=parse&page=${encodeURIComponent(chosen.page)}&prop=text&section=1&format=json`;
      const r = await fetch(url, {
        headers: { 'User-Agent': 'FieldProtocol8/1.0 (https://localhost)' },
        signal: AbortSignal.timeout(3500),
      });
      if (r.ok) {
        const j = (await r.json()) as { parse?: { text?: { '*'?: string } } };
        const html = j.parse?.text?.['*'] ?? '';
        const liMatches = [...html.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)];
        const quotes = liMatches
          .map((m) => cleanWikiquoteText(m[1].split(/<ul|<dl/i)[0]))
          .filter(
            (t) =>
              t.length >= 35 &&
              t.length <= 210 &&
              !/^(Nota|Fuente|Original|Traduc|Véase|Cita|Referencia|Publicado|En )/i.test(t) &&
              !t.includes('(...)') &&
              !t.includes('...'),
          );

        if (quotes.length > 0) {
          quoteCache.set(chosen.page, { fetchedAt: now, quotes });
          const texto = quotes[Math.floor(Math.random() * quotes.length)];
          res.json({
            texto,
            autor: chosen.autor,
            disciplina: chosen.disciplina,
            source: 'wikiquote',
          });
          return;
        }
      }
    } catch {
      // Fallback below
    }

    const fallbackPool = FALLBACK_SCIENTIST_QUOTES.filter(
      (q) => q.autor.toLowerCase() !== excludeAutor,
    );
    const fallback =
      fallbackPool[Math.floor(Math.random() * fallbackPool.length)] ?? FALLBACK_SCIENTIST_QUOTES[0];
    res.json({ ...fallback, source: 'curated' });
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV === 'production') {
    const distDir = process.env.FP_DIST_DIR
      ? path.resolve(process.env.FP_DIST_DIR)
      : path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found. Run npm run build.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const PORT = Number(process.env.PORT) || 3000;
  const HOST = process.env.HOST || '0.0.0.0';
  httpServer.listen(PORT, HOST, () => {
    console.log(`Field Protocol // 8 server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
