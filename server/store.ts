import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  IntegrationConfig,
  Lesson,
  LevelId,
  LevelInfo,
  SyncLogEntry,
} from '../src/types.ts';

export interface AcademyDatabase {
  auth: {
    pinHash: string | null;
    claimedAt: string | null;
  };
  levels: LevelInfo[];
  lessons: Lesson[];
  integration: IntegrationConfig;
  syncLogs: SyncLogEntry[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'academy-db.json');

const DEFAULT_LEVELS: LevelInfo[] = [
  {
    id: 1,
    code: 'A1',
    name: 'Nível 1 · Iniciante',
    cefrTitle: 'Beginner',
    description:
      'Fundamentos do inglês: apresentações, verbo to be, presente simples, vocabulário cotidiano e frases essenciais.',
  },
  {
    id: 2,
    code: 'A2',
    name: 'Nível 2 · Elementar',
    cefrTitle: 'Elementary',
    description:
      'Comunicação em rotinas e viagens: passado simples, futuro com going to, comparativos e preposições de tempo e lugar.',
  },
  {
    id: 3,
    code: 'B1',
    name: 'Nível 3 · Intermediário',
    cefrTitle: 'Intermediate',
    description:
      'Autonomia em conversas: present perfect, modais de obrigação e conselho, condicionais tipo 1 e 2 e phrasal verbs comuns.',
  },
  {
    id: 4,
    code: 'B2',
    name: 'Nível 4 · Intermediário Superior',
    cefrTitle: 'Upper-Intermediate',
    description:
      'Fluência estruturada: voz passiva, discurso indireto, third conditional, conectivos argumentativos e vocabulário profissional.',
  },
  {
    id: 5,
    code: 'C1',
    name: 'Nível 5 · Avançado',
    cefrTitle: 'Advanced',
    description:
      'Precisão acadêmica e corporativa: inversões enfáticas, mixed conditionals, nuances lexicais e expressão idiomática natural.',
  },
  {
    id: 6,
    code: 'C2',
    name: 'Nível 6 · Proficiente',
    cefrTitle: 'Proficient',
    description:
      'Domínio pleno do idioma: retórica avançada, registro literário e executivo, colocações sofisticadas e compreensão crítica.',
  },
];

function createSeedLessons(): Lesson[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'lesson-a1-01',
      levelId: 1,
      lessonNumber: 1,
      category: 'Gramática',
      title: 'Verb To Be & Personal Pronouns',
      summary: 'Aprenda a se apresentar, identificar pessoas e usar am, is e are em frases afirmativas, negativas e perguntas.',
      grammarTopic: 'Subject Pronouns + To Be (Present)',
      content:
        'O verbo "to be" (ser/estar) é a base da comunicação em inglês.\n\n• I am (I\'m) — Eu sou / estou\n• You / We / They are (\'re) — Você é / Nós somos / Eles são\n• He / She / It is (\'s) — Ele / Ela é ou está\n\nNa forma negativa, basta acrescentar "not" após o verbo: "She is not (isn\'t) at home."\nNa forma interrogativa, inverta a posição do verbo com o sujeito: "Are you a student?"',
      videoUrl: '',
      durationMinutes: 30,
      published: true,
      vocabulary: [
        {
          id: 'voc-1',
          term: 'Teacher',
          phonetic: '/ˈtiː.tʃər/',
          translation: 'Professor(a)',
          example: 'My English teacher is very patient.',
        },
        {
          id: 'voc-2',
          term: 'Classmate',
          phonetic: '/ˈklɑːs.meɪt/',
          translation: 'Colega de turma',
          example: 'Lucas is my classmate.',
        },
      ],
      exercises: [
        {
          id: 'ex-a1-1',
          order: 1,
          type: 'multiple_choice',
          prompt: 'Complete a frase corretamente: "Maria and João ___ from Brazil."',
          options: ['am', 'is', 'are', 'be'],
          correctAnswer: 'are',
          resolution:
            'O sujeito "Maria and João" equivale ao pronome plural "they" (eles). Para "they", a conjugação correta do verbo to be no presente é "are".',
        },
        {
          id: 'ex-a1-2',
          order: 2,
          type: 'fill_blank',
          prompt: 'Passe a frase para a forma interrogativa: "He is ready for the class." → "___ he ready for the class?"',
          options: [],
          correctAnswer: 'Is',
          resolution:
            'Em perguntas com o verbo to be, colocamos o verbo antes do sujeito. Como o sujeito é "he", iniciamos a pergunta com "Is" (com letra maiúscula no início da frase).',
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'lesson-a2-01',
      levelId: 2,
      lessonNumber: 1,
      category: 'Conversação',
      title: 'Past Simple: Regular & Irregular Verbs',
      summary: 'Descreva eventos concluídos no passado usando verbos regulares (-ed), formas irregulares e o auxiliar did.',
      grammarTopic: 'Past Simple Affirmative, Negative & Questions',
      content:
        'Usamos o Past Simple para ações totalmente finalizadas em um tempo definido no passado (yesterday, last week, in 2022).\n\n• Verbos regulares recebem -ed: worked, studied, traveled.\n• Verbos irregulares mudam de forma: go → went, buy → bought, see → saw.\n• Em negativas e perguntas, usamos o auxiliar "did" e o verbo principal volta para a forma base: "Did you go?" / "I didn\'t go."',
      videoUrl: '',
      durationMinutes: 40,
      published: true,
      vocabulary: [
        {
          id: 'voc-3',
          term: 'Yesterday',
          phonetic: '/ˈjes.tə.deɪ/',
          translation: 'Ontem',
          example: 'We watched an English movie yesterday.',
        },
      ],
      exercises: [
        {
          id: 'ex-a2-1',
          order: 1,
          type: 'multiple_choice',
          prompt: 'Escolha a forma negativa correta: "She ___ to the meeting last Monday."',
          options: ["didn't went", "didn't go", "wasn't go", "not went"],
          correctAnswer: "didn't go",
          resolution:
            'Quando usamos o auxiliar negativo "didn\'t" (did not), o verbo principal permanece na forma base ("go"), nunca no passado ("went").',
        },
        {
          id: 'ex-a2-2',
          order: 2,
          type: 'translation',
          prompt: 'Traduza para o inglês: "Nós compramos dois livros ontem."',
          options: [],
          correctAnswer: 'We bought two books yesterday.',
          resolution:
            'O verbo "buy" é irregular no passado e se transforma em "bought". A ordem natural da frase em inglês coloca o marcador de tempo ("yesterday") ao final.',
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'lesson-b1-01',
      levelId: 3,
      lessonNumber: 1,
      category: 'Gramática',
      title: 'Present Perfect vs. Past Simple',
      summary: 'Domine a diferença entre experiências sem tempo definido (have + particípio) e ações datadas no passado.',
      grammarTopic: 'Present Perfect (ever, never, already, yet)',
      content:
        'O Present Perfect conecta o passado ao presente e é formado por have/has + particípio passado.\n\n• Use Present Perfect quando o momento exato não importa ou a ação continua até hoje: "I have lived here for five years."\n• Use Past Simple quando há um tempo fechado no passado: "I lived there in 2019."',
      videoUrl: '',
      durationMinutes: 45,
      published: true,
      vocabulary: [
        {
          id: 'voc-4',
          term: 'Already',
          phonetic: '/ɔːlˈred.i/',
          translation: 'Já (em afirmativas)',
          example: 'She has already finished the report.',
        },
      ],
      exercises: [
        {
          id: 'ex-b1-1',
          order: 1,
          type: 'multiple_choice',
          prompt: 'Qual opção completa corretamente a pergunta? "___ you ever ___ to London?"',
          options: ['Did / been', 'Have / been', 'Has / gone', 'Were / been'],
          correctAnswer: 'Have / been',
          resolution:
            'Para perguntar sobre experiências de vida com "ever" (alguma vez), usamos o Present Perfect: "Have you ever been to...?". "Been" é o particípio de "be", usado para visitas de ida e volta.',
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'lesson-b2-01',
      levelId: 4,
      lessonNumber: 1,
      category: 'Listening',
      title: 'Conditionals & Hypothetical Scenarios',
      summary: 'Construa hipóteses presentes (Second Conditional) e reflexões sobre o passado (Third Conditional).',
      grammarTopic: 'Second & Third Conditionals',
      content:
        'As orações condicionais permitem expressar cenários reais, improváveis ou impossíveis.\n\n• Second Conditional (hipótese no presente): If + Past Simple, ... would + verb.\n  Ex: "If I had more time, I would learn another language."\n• Third Conditional (arrependimento/hipótese no passado): If + Past Perfect, ... would have + past participle.\n  Ex: "If she had studied earlier, she would have passed."',
      videoUrl: '',
      durationMinutes: 50,
      published: true,
      vocabulary: [
        {
          id: 'voc-5',
          term: 'Otherwise',
          phonetic: '/ˈʌð.ə.waɪz/',
          translation: 'Caso contrário',
          example: 'Leave early; otherwise, you will miss the flight.',
        },
      ],
      exercises: [
        {
          id: 'ex-b2-1',
          order: 1,
          type: 'fill_blank',
          prompt: 'Complete com a forma correta da Third Conditional: "If they had left on time, they ___ (catch) the train."',
          options: [],
          correctAnswer: 'would have caught',
          resolution:
            'Na Third Conditional, a oração principal exige "would have" + particípio passado do verbo. O particípio irregular de "catch" é "caught".',
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'lesson-c1-01',
      levelId: 5,
      lessonNumber: 1,
      category: 'Escrita',
      title: 'Negative Inversion for Emphasis',
      summary: 'Eleve o registro formal e retórico invertendo sujeito e auxiliar após expressões negativas iniciais.',
      grammarTopic: 'Inversion after Negative Adverbials',
      content:
        'Em inglês formal e acadêmico, ao iniciar a frase com um advérbio negativo ou restritivo (Never, Rarely, Not only, Seldom), invertemos o verbo auxiliar com o sujeito — assim como em uma pergunta.\n\n• Normal: "I have never seen such clarity."\n• Invertida: "Never have I seen such clarity."\n• Com presente/passado simples, insira do/does/did: "Not only did he apologize, but he also fixed the issue."',
      videoUrl: '',
      durationMinutes: 45,
      published: true,
      vocabulary: [
        {
          id: 'voc-6',
          term: 'Seldom',
          phonetic: '/ˈsel.dəm/',
          translation: 'Raramente',
          example: 'Seldom do we encounter such a nuanced argument.',
        },
      ],
      exercises: [
        {
          id: 'ex-c1-1',
          order: 1,
          type: 'open_response',
          prompt: 'Reescreva a frase começando por "Not only": "She speaks fluent English and writes technical articles."',
          options: [],
          correctAnswer: 'Not only does she speak fluent English, but she also writes technical articles.',
          resolution:
            'Ao iniciar com "Not only", devemos aplicar a inversão no Present Simple inserindo o auxiliar "does" antes do sujeito "she", mantendo o verbo principal "speak" no infinitivo sem "-s". Na segunda oração, usamos "but she also...".',
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'lesson-c2-01',
      levelId: 6,
      lessonNumber: 1,
      category: 'Inglês para Negócios',
      title: 'Nuance, Register & Pragmatic Collocations',
      summary: 'Refine a escolha lexical entre sinônimos aparentes e construa argumentos com precisão estilística.',
      grammarTopic: 'High-Register Collocations & Hedging',
      content:
        'No nível C2, a fluência vai além da correção gramatical: trata-se de escolher a colocação exata e o grau de atenuação (hedging) adequado ao contexto.\n\n• Evite traduções literais e prefira colocações consagradas: "mitigate a risk", "draw a distinction", "yield compelling evidence".\n• Hedging acadêmico: "It stands to reason that...", "The findings tentatively suggest..."',
      videoUrl: '',
      durationMinutes: 55,
      published: false,
      vocabulary: [
        {
          id: 'voc-7',
          term: 'Compelling',
          phonetic: '/kəmˈpel.ɪŋ/',
          translation: 'Convincente / irrefutável',
          example: 'The essay presents a compelling case for reform.',
        },
      ],
      exercises: [
        {
          id: 'ex-c2-1',
          order: 1,
          type: 'multiple_choice',
          prompt: 'Qual colocação soa mais natural em um parecer executivo formal? "The committee sought to ___ the discrepancy in the quarterly figures."',
          options: ['reconcile', 'arrange', 'repair', 'mend'],
          correctAnswer: 'reconcile',
          resolution:
            'Em registros financeiros e analíticos de alto nível, o verbo idiomático padrão para resolver discrepâncias entre dados é "reconcile a discrepancy". As demais opções não formam colocação natural nesse contexto.',
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function createInitialDatabase(): AcademyDatabase {
  return {
    auth: {
      pinHash: null,
      claimedAt: null,
    },
    levels: DEFAULT_LEVELS,
    lessons: createSeedLessons(),
    integration: {
      publicApiKeyEnabled: false,
      publicApiKey: `lex_${crypto.randomBytes(18).toString('hex')}`,
      allowedOrigin: '*',
      webhookUrl: '',
      webhookSecret: `whsec_${crypto.randomBytes(16).toString('hex')}`,
      autoPushOnSave: true,
    },
    syncLogs: [],
  };
}

let cachedDb: AcademyDatabase | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function ensureLoaded(): AcademyDatabase {
  if (cachedDb) return cachedDb;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    const initial = createInitialDatabase();
    writeAtomicallySync(initial);
    cachedDb = initial;
    return cachedDb;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AcademyDatabase>;
    cachedDb = {
      auth: parsed.auth ?? { pinHash: null, claimedAt: null },
      levels:
        Array.isArray(parsed.levels) && parsed.levels.length === 6
          ? parsed.levels
          : DEFAULT_LEVELS,
      lessons: Array.isArray(parsed.lessons)
        ? parsed.lessons.map((l) => ({
            ...l,
            category:
              typeof l.category === 'string' && l.category.trim()
                ? l.category
                : 'Gramática',
            videoUrl: typeof l.videoUrl === 'string' ? l.videoUrl : '',
          }))
        : [],
      integration: parsed.integration ?? createInitialDatabase().integration,
      syncLogs: Array.isArray(parsed.syncLogs) ? parsed.syncLogs : [],
    };
    return cachedDb;
  } catch {
    const fallback = createInitialDatabase();
    writeAtomicallySync(fallback);
    cachedDb = fallback;
    return cachedDb;
  }
}

function writeAtomicallySync(data: AcademyDatabase): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempFile, DB_FILE);
}

export function readDb(): AcademyDatabase {
  return ensureLoaded();
}

export async function mutateDb<T>(
  mutator: (db: AcademyDatabase) => T | Promise<T>
): Promise<T> {
  let result!: T;
  writeQueue = writeQueue.then(async () => {
    const db = ensureLoaded();
    const cloned = structuredClone(db);
    result = await mutator(cloned);
    writeAtomicallySync(cloned);
    cachedDb = cloned;
  });
  await writeQueue;
  return result;
}

export function sanitizeLessonSort(lessons: Lesson[]): Lesson[] {
  return [...lessons].sort((a, b) => {
    if (a.levelId !== b.levelId) return a.levelId - b.levelId;
    if (a.lessonNumber !== b.lessonNumber) return a.lessonNumber - b.lessonNumber;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

export function isValidLevelId(value: unknown): value is LevelId {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 6
  );
}
