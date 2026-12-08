import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_BRANCHES = new Set(['Química', 'Física', 'Biología']);
const VALID_CARD_TYPES = new Set(['Fórmula', 'Molécula', 'Elemento', 'Ley/Concepto']);

const MODEL_NAME = 'gemini-4-hydrogen';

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

  if (rawMessage === 'MISSING_API_KEY') {
    return {
      status: 500,
      message:
        'Falta configurar GEMINI_API_KEY en el panel de Secrets para generar y evaluar misiones científicas.',
    };
  }

  if (rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('403')) {
    return {
      status: 403,
      message:
        'La clave GEMINI_API_KEY no es válida o no tiene permisos. Verificala en el panel Settings > Secrets.',
    };
  }

  if (rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')) {
    return {
      status: 429,
      message:
        'Se alcanzó el límite de solicitudes de la API de Gemini. Esperá unos segundos y volvé a intentarlo.',
    };
  }

  return {
    status: 500,
    message: 'Error al comunicarse con el motor científico de Gemini. Intentá nuevamente.',
  };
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
      const apunte = asTrimmedString(body.apunte, 30000);
      const resumenHistoria = asTrimmedString(body.resumenHistoria, 4000);
      const capituloActual = Number(body.capituloActual);

      if (!VALID_BRANCHES.has(rama)) {
        res.status(400).json({ error: 'Seleccioná una disciplina válida: Química, Física o Biología.' });
        return;
      }
      if (tema.length < 3) {
        res.status(400).json({ error: 'Ingresá un título de tema de al menos 3 caracteres.' });
        return;
      }
      if (apunte.length < 25) {
        res.status(400).json({
          error: 'Pegá el contenido del apunte o bibliografía (mínimo 25 caracteres) para anclar el problema.',
        });
        return;
      }
      if (!Number.isInteger(capituloActual) || capituloActual < 1) {
        res.status(400).json({ error: 'Número de capítulo inválido.' });
        return;
      }

      const ai = getAiClient();

      const systemInstruction = [
        'Sos el diseñador científico de FCQ Field Protocol, un entrenamiento de rigor universitario (ingreso y primer año de Ciencias Químicas) ambientado en una estación de campo aislada en las Sierras de Córdoba, Argentina.',
        'Usá español rioplatense claro, técnico y preciso ("vos", "debés", "calculá", "analizá").',
        '',
        'REGLAS ESTRICTAS DE ANCLAJE:',
        '1. Tenés PROHIBIDO irte por las ramas o introducir leyes, fórmulas o temas de unidades ajenas al tema y apunte cargados por el jugador.',
        '2. Trabajá EXCLUSIVAMENTE con los conceptos, ecuaciones, nomenclaturas y mecanismos presentes en el apunte del jugador (podés aportar únicamente constantes universales o masas molares estándar indispensables si el apunte no las lista, dándolas explícitamente como dato en el escenario).',
        '3. NO des pistas, NO despejes las fórmulas del problema ni adelantes la respuesta en el briefingTecnico o en el escenarioProblema.',
        '4. En escenarioProblema incluí datos precisos con unidades claras y, cuando resulte natural para entrenar el criterio del investigador, incluí exactamente 1 dato distractor realista e irrelevante para el cálculo.',
        '5. En solucionReferencia redactá el desarrollo paso a paso completo, transparente y verificable (datos relevantes vs. distractor, planteo, despeje, unidades y resultado final exacto) para usarlo luego como patrón de evaluación.',
      ].join('\n');

      const userPrompt = [
        `CAPÍTULO ACTUAL: ${capituloActual}`,
        `DISCIPLINA: ${rama}`,
        `TEMA DEL CAPÍTULO: ${tema}`,
        `RESUMEN NARRATIVO ACUMULADO DE LA HISTORIA:\n${resumenHistoria}`,
        '',
        'APUNTE / BIBLIOGRAFÍA DEL JUGADOR (ANCLAJE OBLIGATORIO):',
        '"""',
        apunte,
        '"""',
        '',
        'Generá la misión de este capítulo respetando estrictamente el esquema JSON solicitado.',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: userPrompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              tituloMision: {
                type: Type.STRING,
                description: 'Título inmersivo y preciso del capítulo de investigación.',
              },
              briefingTecnico: {
                type: Type.STRING,
                description:
                  'Explicación clara y fundamentada del tema del apunte: fundamento, significado de variables/conceptos, por qué importa y su uso en la vida cotidiana. Sin resolver el problema.',
              },
              escenarioProblema: {
                type: Type.STRING,
                description:
                  'Continuación narrativa en la estación de las Sierras de Córdoba con una situación concreta y todos los datos técnicos necesarios (incluyendo opcionalmente 1 dato distractor). Sin pistas ni solución.',
              },
              solucionReferencia: {
                type: Type.STRING,
                description:
                  'Resolución paso a paso completa y rigurosa con ecuaciones, análisis de unidades y resultado final exacto.',
              },
            },
            required: ['tituloMision', 'briefingTecnico', 'escenarioProblema', 'solucionReferencia'],
          },
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'El modelo no devolvió contenido. Volvé a intentar.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      if (
        typeof parsed.tituloMision !== 'string' ||
        typeof parsed.briefingTecnico !== 'string' ||
        typeof parsed.escenarioProblema !== 'string' ||
        typeof parsed.solucionReferencia !== 'string'
      ) {
        res.status(502).json({ error: 'Formato de misión inválido recibido desde la IA.' });
        return;
      }

      res.json({
        tituloMision: parsed.tituloMision.trim(),
        briefingTecnico: parsed.briefingTecnico.trim(),
        escenarioProblema: parsed.escenarioProblema.trim(),
        solucionReferencia: parsed.solucionReferencia.trim(),
      });
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/mission/evaluate', async (req, res) => {
    try {
      const body = req.body ?? {};
      const rama = asTrimmedString(body.rama, 30);
      const tema = asTrimmedString(body.tema, 200);
      const apunte = asTrimmedString(body.apunte, 30000);
      const resumenHistoria = asTrimmedString(body.resumenHistoria, 4000);
      const tituloMision = asTrimmedString(body.tituloMision, 300);
      const escenarioProblema = asTrimmedString(body.escenarioProblema, 10000);
      const solucionReferencia = asTrimmedString(body.solucionReferencia, 10000);
      const intentoUsuario = asTrimmedString(body.intentoUsuario, 10000);
      const capituloActual = Number(body.capituloActual);

      if (!VALID_BRANCHES.has(rama) || !tema || !tituloMision || !escenarioProblema || !solucionReferencia) {
        res.status(400).json({ error: 'Faltan datos de la misión activa para evaluar.' });
        return;
      }
      if (intentoUsuario.length < 5) {
        res.status(400).json({
          error: 'Escribí tu planteo, ecuaciones y resultado en la pizarra antes de ejecutar la solución.',
        });
        return;
      }
      if (!Number.isInteger(capituloActual) || capituloActual < 1) {
        res.status(400).json({ error: 'Número de capítulo inválido.' });
        return;
      }

      const ai = getAiClient();

      const systemInstruction = [
        'Sos el Evaluador Socrático y perito científico jefe de FCQ Field Protocol (nivel ingreso/primer año universitario en Ciencias Químicas).',
        'Usá español rioplatense claro, directo y riguroso.',
        '',
        'CRITERIOS DE EVALUACIÓN:',
        '1. Compará el intento del jugador contra la solución de referencia, los datos del escenario y el rigor del apunte.',
        '2. Marcá esCorrecto = true SOLO si el razonamiento, planteo científico (fórmulas, estequiometría, leyes o explicación biológica) y resultado final con unidades son correctos (aceptando equivalencias válidas y tolerancia de redondeo razonable).',
        '3. Si el intento es incompleto, carece de justificación científica cuando el problema la exige, omite unidades clave, cae en el dato distractor o presenta errores conceptuales/numéricos, marcá esCorrecto = false.',
        '',
        'COMPORTAMIENTO SI esCorrecto = false:',
        '- Tenés TERMINANTEMENTE PROHIBIDO dar la respuesta correcta, mostrar el valor numérico final o despejar la fórmula por el jugador.',
        '- En narrativaResultado: narrá la consecuencia física, química o biológica realista de ese error específico en la estación de campo de las Sierras de Córdoba.',
        '- En pistaSocratica: formulá una pregunta guía o pista conceptual breve para que el jugador detecte por sí mismo dónde falló su razonamiento.',
        '- Dejá nuevoResumenHistoria como "" y nuevasFichas como [].',
        '',
        'COMPORTAMIENTO SI esCorrecto = true:',
        '- En narrativaResultado: narrá el éxito de la intervención científica y su impacto inmediato en la estación de campo.',
        '- En pistaSocratica: dejá "" o un comentario breve validando el método científico aplicado.',
        '- En nuevoResumenHistoria: redactá una versión actualizada del resumen acumulado de la historia (2 a 4 oraciones en segunda persona) que integre el resumen previo con este nuevo logro para sostener la continuidad narrativa.',
        '- En nuevasFichas: extraé entre 1 y 3 fichas científicas clave aplicadas en este capítulo. Cada ficha debe tener tipo ("Fórmula", "Molécula", "Elemento" o "Ley/Concepto"), nombre, expresion (ecuación, fórmula o símbolo), explicacion (clara, explicando cada variable o mecanismo) y usoCotidiano (ejemplo concreto del día a día).',
      ].join('\n');

      const userPrompt = [
        `CAPÍTULO: ${capituloActual} | DISCIPLINA: ${rama} | TEMA: ${tema}`,
        `TÍTULO DE MISIÓN: ${tituloMision}`,
        `RESUMEN PREVIO DE LA HISTORIA:\n${resumenHistoria}`,
        '',
        `ESCENARIO DEL PROBLEMA:\n${escenarioProblema}`,
        '',
        `APUNTE DE REFERENCIA:\n${apunte.slice(0, 12000)}`,
        '',
        `SOLUCIÓN DE REFERENCIA (CONFIDENCIAL PARA EL JUGADOR):\n${solucionReferencia}`,
        '',
        `PLANTEO Y SOLUCIÓN DEL JUGADOR:\n"""\n${intentoUsuario}\n"""`,
      ].join('\n');

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: userPrompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              esCorrecto: {
                type: Type.BOOLEAN,
                description: 'True si el planteo, razonamiento y resultado científico son correctos.',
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
              nuevoResumenHistoria: {
                type: Type.STRING,
                description: 'Resumen narrativo acumulado actualizado si es correcto; cadena vacía si es incorrecto.',
              },
              nuevasFichas: {
                type: Type.ARRAY,
                description: 'Entre 1 y 3 fichas científicas desbloqueadas si es correcto; vacío si es incorrecto.',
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
              'nuevoResumenHistoria',
              'nuevasFichas',
            ],
          },
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'El evaluador no devolvió respuesta. Volvé a intentar.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      const esCorrecto = Boolean(parsed.esCorrecto);

      const rawFichas = Array.isArray(parsed.nuevasFichas) ? parsed.nuevasFichas : [];
      const sanitizedFichas = esCorrecto
        ? rawFichas.slice(0, 3).map((item: Record<string, unknown>) => ({
            tipo: VALID_CARD_TYPES.has(String(item.tipo)) ? String(item.tipo) : 'Ley/Concepto',
            nombre: String(item.nombre ?? '').trim() || 'Concepto científico',
            expresion: String(item.expresion ?? '').trim() || '—',
            explicacion: String(item.explicacion ?? '').trim(),
            usoCotidiano: String(item.usoCotidiano ?? '').trim(),
          }))
        : [];

      res.json({
        esCorrecto,
        narrativaResultado: String(parsed.narrativaResultado ?? '').trim(),
        pistaSocratica: String(parsed.pistaSocratica ?? '').trim(),
        nuevoResumenHistoria: esCorrecto ? String(parsed.nuevoResumenHistoria ?? '').trim() : '',
        nuevasFichas: sanitizedFichas,
      });
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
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
        middlewareMode: true,
        ws: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const PORT = Number(process.env.PORT) || 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`FCQ Field Protocol server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
