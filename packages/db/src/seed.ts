import { hashPassword } from "better-auth/crypto";
import { PROFILE_AVATARS } from "@anytoons/shared";
import { db, eq, sqlClient } from "./index";
import {
  account,
  episodeComments,
  episodes,
  episodeSources,
  episodeSubtitles,
  genres,
  notifications,
  profiles,
  scheduleEntries,
  seasons,
  titleGenres,
  titleRatings,
  titles,
  user,
  watchHistory,
  watchlist,
} from "./schema";

const DEMO_HLS_STREAMS = [
  "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
  "https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8",
];

const DEMO_MP4_STREAM =
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4";

const SEED_GENRES = [
  { slug: "acao", name: "Ação", description: "Batalhas intensas, artes marciais e adrenalina." },
  { slug: "fantasia", name: "Fantasia", description: "Mundos mágicos, reinos místicos e criaturas lendárias." },
  { slug: "cultivo", name: "Cultivo / Xianxia", description: "Jornadas de imortalidade, seitas marciais e ascensão espiritual." },
  { slug: "aventura", name: "Aventura", description: "Exploração, jornadas épicas e descobertas." },
  { slug: "ficcao-cientifica", name: "Ficção Científica", description: "Tecnologia futurista, viagem no tempo e cyberpunk." },
  { slug: "misterio", name: "Mistério", description: "Enigmas, investigações e reviravoltas sobrenaturais." },
  { slug: "drama", name: "Drama", description: "Narrativas emocionantes e conflitos profundos." },
  { slug: "sobrenatural", name: "Sobrenatural", description: "Espíritos, maldições e poderes ocultos." },
  { slug: "artes-marciais", name: "Artes Marciais", description: "Técnicas ancestrais, torneios e wuxia." },
  { slug: "historico", name: "Histórico", description: "Dinastias antigas, intrigas palacianas e guerras épicas." },
];

interface SeedTitleInput {
  slug: string;
  title: string;
  originalTitle: string;
  type: "ANIME" | "DONGHUA";
  status: "ONGOING" | "COMPLETED" | "UPCOMING" | "HIATUS";
  synopsis: string;
  posterUrl: string;
  bannerUrl: string;
  releaseYear: number;
  studio: string;
  country: string;
  ageRating: string;
  featured: boolean;
  featuredOrder: number;
  averageRating: number;
  ratingsCount: number;
  viewsCount: number;
  genreSlugs: string[];
  seasons: {
    seasonNumber: number;
    name: string;
    releaseYear: number;
    episodes: {
      episodeNumber: number;
      title: string;
      synopsis: string;
      durationSeconds: number;
      thumbnailUrl: string;
      airDate: string;
    }[];
  }[];
}

const SEED_TITLES: SeedTitleInput[] = [
  {
    slug: "soul-land-douluo-dalu",
    title: "Soul Land (Douluo Dalu)",
    originalTitle: "斗罗大陆",
    type: "DONGHUA",
    status: "COMPLETED",
    synopsis:
      "Tang San, um prodígio da Seita Tang, reencarna no continente de Douluo — um mundo onde cada guerreiro desperta um Espírito Marcial. Com memórias de sua vida passada e espíritos gêmeos raríssimos, ele trilha o caminho para se tornar um Deus das Almas.",
    posterUrl:
      "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=600&q=80",
    bannerUrl:
      "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1600&q=80",
    releaseYear: 2018,
    studio: "Sparkly Key Animation",
    country: "CN",
    ageRating: "14",
    featured: true,
    featuredOrder: 1,
    averageRating: 4.9,
    ratingsCount: 1840,
    viewsCount: 98500,
    genreSlugs: ["cultivo", "fantasia", "acao", "aventura"],
    seasons: [
      {
        seasonNumber: 1,
        name: "Arco da Academia Shrek",
        releaseYear: 2018,
        episodes: [
          {
            episodeNumber: 1,
            title: "O Despertar dos Espíritos Gêmeos",
            synopsis:
              "Após saltar do Pico do Inferno, Tang San desperta em um novo mundo e descobre possuir a Grama Azul Prateada e o Martelo do Céu Claro.",
            durationSeconds: 1260,
            thumbnailUrl:
              "https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=800&q=80",
            airDate: "2018-01-20",
          },
          {
            episodeNumber: 2,
            title: "O Primeiro Anel Espiritual",
            synopsis:
              "Mestre Yu Xiaogang guia Tang San pela Floresta das Feras Espirituais em busca de um anel de 400 anos.",
            durationSeconds: 1280,
            thumbnailUrl:
              "https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=800&q=80",
            airDate: "2018-01-27",
          },
          {
            episodeNumber: 3,
            title: "Os Sete Demônios de Shrek",
            synopsis:
              "Tang San e Xiao Wu chegam à temida Academia Shrek, onde apenas verdadeiros monstros são aceitos.",
            durationSeconds: 1310,
            thumbnailUrl:
              "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80",
            airDate: "2018-02-03",
          },
        ],
      },
    ],
  },
  {
    slug: "frieren-beyond-journeys-end",
    title: "Frieren e a Jornada para o Além",
    originalTitle: "葬送のフリーレン",
    type: "ANIME",
    status: "ONGOING",
    synopsis:
      "Após uma jornada de dez anos ao lado do herói Himmel para derrotar o Rei Demônio, a maga elfa Frieren percebe o quão efêmera é a vida humana e parte em uma nova viagem para compreender o significado dos laços que construiu.",
    posterUrl:
      "https://images.unsplash.com/photo-1507608616759-54f48f0af0ee?auto=format&fit=crop&w=600&q=80",
    bannerUrl:
      "https://images.unsplash.com/photo-1507608616759-54f48f0af0ee?auto=format&fit=crop&w=1600&q=80",
    releaseYear: 2023,
    studio: "Madhouse",
    country: "JP",
    ageRating: "12",
    featured: true,
    featuredOrder: 2,
    averageRating: 4.95,
    ratingsCount: 2450,
    viewsCount: 142300,
    genreSlugs: ["fantasia", "aventura", "drama"],
    seasons: [
      {
        seasonNumber: 1,
        name: "Temporada 1",
        releaseYear: 2023,
        episodes: [
          {
            episodeNumber: 1,
            title: "O Fim da Aventura",
            synopsis:
              "O grupo dos heróis retorna triunfante à capital real, e cinquenta anos depois eles se reúnem para observar a chuva de meteoros Era.",
            durationSeconds: 1460,
            thumbnailUrl:
              "https://images.unsplash.com/photo-1419242902214-272b3f66ee7a?auto=format&fit=crop&w=800&q=80",
            airDate: "2023-09-29",
          },
          {
            episodeNumber: 2,
            title: "Não Precisava Ser Magia",
            synopsis:
              "Frieren visita Heiter e passa a treinar a jovem órfã Fern enquanto decifra um grimório antigo.",
            durationSeconds: 1445,
            thumbnailUrl:
              "https://images.unsplash.com/photo-1500534314209-a25ddb2bd429?auto=format&fit=crop&w=800&q=80",
            airDate: "2023-09-29",
          },
          {
            episodeNumber: 3,
            title: "Magia de Matar",
            synopsis:
              "O selo de Qual, o Sábio da Corrupção, começa a enfraquecer oitenta anos após sua derrota.",
            durationSeconds: 1450,
            thumbnailUrl:
              "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=800&q=80",
            airDate: "2023-09-29",
          },
        ],
      },
    ],
  },
  {
    slug: "link-click-shiguang-dailiren",
    title: "Link Click (Shiguang Dailiren)",
    originalTitle: "时光代理人",
    type: "DONGHUA",
    status: "ONGOING",
    synopsis:
      "Em um pequeno estúdio fotográfico chamado Time Photo Studio, Cheng Xiaoshi e Lu Guang usam habilidades extraordinárias para entrar em fotografias e alterar o destino de seus clientes — mas uma única regra jamais pode ser quebrada: nunca mude o passado.",
    posterUrl:
      "https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=600&q=80",
    bannerUrl:
      "https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=1600&q=80",
    releaseYear: 2021,
    studio: "Studio LAN",
    country: "CN",
    ageRating: "14",
    featured: true,
    featuredOrder: 3,
    averageRating: 4.88,
    ratingsCount: 1620,
    viewsCount: 86400,
    genreSlugs: ["misterio", "ficcao-cientifica", "drama", "sobrenatural"],
    seasons: [
      {
        seasonNumber: 1,
        name: "Temporada 1",
        releaseYear: 2021,
        episodes: [
          {
            episodeNumber: 1,
            title: "Emma",
            synopsis:
              "Um pedido aparentemente simples para recuperar dados financeiros coloca Cheng Xiaoshi diante de uma escolha impossível.",
            durationSeconds: 1410,
            thumbnailUrl:
              "https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?auto=format&fit=crop&w=800&q=80",
            airDate: "2021-04-30",
          },
          {
            episodeNumber: 2,
            title: "Receita Secreta",
            synopsis:
              "Dois sócios separados pelo tempo pedem ajuda para redescobrir o sabor original que mudou suas vidas.",
            durationSeconds: 1390,
            thumbnailUrl:
              "https://images.unsplash.com/photo-1514565131-fce0801e5785?auto=format&fit=crop&w=800&q=80",
            airDate: "2021-04-30",
          },
        ],
      },
    ],
  },
  {
    slug: "battle-through-the-heavens",
    title: "Battle Through the Heavens",
    originalTitle: "斗破苍穹",
    type: "DONGHUA",
    status: "ONGOING",
    synopsis:
      "Xiao Yan era considerado o maior gênio de seu clã até perder misteriosamente todo o seu poder de cultivo. Ao despertar o espírito do lendário alquimista Yao Lao dentro de seu anel, ele parte em busca das Chamas Celestiais para honrar o acordo de três anos.",
    posterUrl:
      "https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?auto=format&fit=crop&w=600&q=80",
    bannerUrl:
      "https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?auto=format&fit=crop&w=1600&q=80",
    releaseYear: 2017,
    studio: "Motion Magic",
    country: "CN",
    ageRating: "14",
    featured: false,
    featuredOrder: 0,
    averageRating: 4.82,
    ratingsCount: 1510,
    viewsCount: 91200,
    genreSlugs: ["cultivo", "acao", "artes-marciais", "fantasia"],
    seasons: [
      {
        seasonNumber: 1,
        name: "Acordo de Três Anos",
        releaseYear: 2021,
        episodes: [
          {
            episodeNumber: 1,
            title: "Subida à Montanha Nebulosa",
            synopsis:
              "Três anos se passaram. Xiao Yan chega aos portões da Seita Nuvem Nebulosa para enfrentar Nalan Yanran.",
            durationSeconds: 1520,
            thumbnailUrl:
              "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=800&q=80",
            airDate: "2021-10-31",
          },
          {
            episodeNumber: 2,
            title: "Lótus de Fogo da Fúria de Buda",
            synopsis:
              "A fusão impossível de duas Chamas Celestiais abala toda a capital do Império Jia Ma.",
            durationSeconds: 1540,
            thumbnailUrl:
              "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=800&q=80",
            airDate: "2021-11-07",
          },
        ],
      },
    ],
  },
  {
    slug: "solo-leveling",
    title: "Solo Leveling",
    originalTitle: "俺だけレベルアップな件",
    type: "ANIME",
    status: "ONGOING",
    synopsis:
      "Em um mundo onde portais ligam a Terra a masmorras cheias de monstros, Sung Jinwoo é conhecido como o Caçador Mais Fraco da Humanidade. Após sobreviver a uma masmorra dupla secreta, ele recebe o Sistema que lhe permite subir de nível sem limites.",
    posterUrl:
      "https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=600&q=80",
    bannerUrl:
      "https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=1600&q=80",
    releaseYear: 2024,
    studio: "A-1 Pictures",
    country: "JP",
    ageRating: "16",
    featured: true,
    featuredOrder: 4,
    averageRating: 4.86,
    ratingsCount: 2180,
    viewsCount: 135400,
    genreSlugs: ["acao", "fantasia", "sobrenatural"],
    seasons: [
      {
        seasonNumber: 1,
        name: "Temporada 1",
        releaseYear: 2024,
        episodes: [
          {
            episodeNumber: 1,
            title: "Já Estou Acostumado",
            synopsis:
              "Um grupo de caçadores descobre uma câmara escondida dentro de uma masmorra de rank D com estátuas colossais.",
            durationSeconds: 1430,
            thumbnailUrl:
              "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=800&q=80",
            airDate: "2024-01-07",
          },
          {
            episodeNumber: 2,
            title: "Se Eu Tivesse Mais Uma Chance",
            synopsis:
              "As três regras do Templo de Cartenon testam o limite da sobrevivência enquanto Jinwoo enfrenta o altar final.",
            durationSeconds: 1425,
            thumbnailUrl:
              "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=800&q=80",
            airDate: "2024-01-14",
          },
        ],
      },
    ],
  },
  {
    slug: "fog-hill-of-five-elements",
    title: "Fog Hill of Five Elements",
    originalTitle: "雾山五行",
    type: "DONGHUA",
    status: "ONGOING",
    synopsis:
      "Na antiguidade, monstros devastavam a terra até que os cinco guardiões elementais ergueram a Montanha da Névoa para selá-los. Anos depois, Wenren Yixuan — o Enviado do Fogo — precisa abrir o selo e encarar feras colossais em combates pintados à tinta nanquim.",
    posterUrl:
      "https://images.unsplash.com/photo-1505506874110-6a7a69069a08?auto=format&fit=crop&w=600&q=80",
    bannerUrl:
      "https://images.unsplash.com/photo-1505506874110-6a7a69069a08?auto=format&fit=crop&w=1600&q=80",
    releaseYear: 2020,
    studio: "Samsara Animation Studio",
    country: "CN",
    ageRating: "16",
    featured: false,
    featuredOrder: 0,
    averageRating: 4.91,
    ratingsCount: 1120,
    viewsCount: 64800,
    genreSlugs: ["acao", "artes-marciais", "fantasia", "sobrenatural"],
    seasons: [
      {
        seasonNumber: 1,
        name: "Arco do Qilin",
        releaseYear: 2020,
        episodes: [
          {
            episodeNumber: 1,
            title: "O Enviado do Fogo",
            synopsis:
              "Feras da Montanha da Névoa invadem uma vila remota em busca do filhote de Qilin.",
            durationSeconds: 1680,
            thumbnailUrl:
              "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=800&q=80",
            airDate: "2020-07-26",
          },
          {
            episodeNumber: 2,
            title: "Cinco Elementos Despertos",
            synopsis:
              "Wenren Yixuan libera sua chama ancestral contra o temível demônio Chen.",
            durationSeconds: 1720,
            thumbnailUrl:
              "https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=800&q=80",
            airDate: "2020-08-02",
          },
        ],
      },
    ],
  },
  {
    slug: "renegade-immortal-xian-ni",
    title: "Renegade Immortal (Xian Ni)",
    originalTitle: "仙逆",
    type: "DONGHUA",
    status: "ONGOING",
    synopsis:
      "Wang Lin nasce com talento medíocre em uma vila simples, mas sua determinação implacável e uma misteriosa pérola ancestral o lançam em um universo brutal de cultivadores, onde desafiar os céus é a única forma de sobreviver.",
    posterUrl:
      "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=600&q=80",
    bannerUrl:
      "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=1600&q=80",
    releaseYear: 2023,
    studio: "Build Dream",
    country: "CN",
    ageRating: "16",
    featured: false,
    featuredOrder: 0,
    averageRating: 4.87,
    ratingsCount: 1390,
    viewsCount: 79200,
    genreSlugs: ["cultivo", "acao", "fantasia", "drama"],
    seasons: [
      {
        seasonNumber: 1,
        name: "A Pérola Desafiadora dos Céus",
        releaseYear: 2023,
        episodes: [
          {
            episodeNumber: 1,
            title: "O Teste da Seita Hengyue",
            synopsis:
              "Rejeitado por falta de aptidão espiritual, Wang Lin se recusa a aceitar seu destino.",
            durationSeconds: 1320,
            thumbnailUrl:
              "https://images.unsplash.com/photo-1504608524841-42fe6f032b4b?auto=format&fit=crop&w=800&q=80",
            airDate: "2023-09-25",
          },
          {
            episodeNumber: 2,
            title: "Orvalho Espiritual",
            synopsis:
              "A pérola misteriosa revela um segredo capaz de acelerar a condensação de Qi.",
            durationSeconds: 1340,
            thumbnailUrl:
              "https://images.unsplash.com/photo-1475274047050-1d0c0975c63e?auto=format&fit=crop&w=800&q=80",
            airDate: "2023-10-02",
          },
        ],
      },
    ],
  },
  {
    slug: "jujutsu-kaisen",
    title: "Jujutsu Kaisen",
    originalTitle: "呪術廻戦",
    type: "ANIME",
    status: "ONGOING",
    synopsis:
      "Para salvar seus colegas de uma maldição letal, Yuji Itadori engole o dedo amaldiçoado de Ryomen Sukuna e ingressa na Escola Técnica de Jujutsu de Tóquio sob a tutela de Satoru Gojo.",
    posterUrl:
      "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=600&q=80",
    bannerUrl:
      "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=1600&q=80",
    releaseYear: 2020,
    studio: "MAPPA",
    country: "JP",
    ageRating: "16",
    featured: false,
    featuredOrder: 0,
    averageRating: 4.84,
    ratingsCount: 2890,
    viewsCount: 168900,
    genreSlugs: ["acao", "sobrenatural", "fantasia"],
    seasons: [
      {
        seasonNumber: 1,
        name: "Temporada 1",
        releaseYear: 2020,
        episodes: [
          {
            episodeNumber: 1,
            title: "Ryomen Sukuna",
            synopsis:
              "Um talismã selado desperta na escola de Yuji, atraindo maldições de grau especial.",
            durationSeconds: 1435,
            thumbnailUrl:
              "https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=800&q=80",
            airDate: "2020-10-03",
          },
          {
            episodeNumber: 2,
            title: "Por Mim",
            synopsis:
              "Gojo apresenta a Yuji a sentença adiada: consumir todos os vinte dedos de Sukuna.",
            durationSeconds: 1440,
            thumbnailUrl:
              "https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=800&q=80",
            airDate: "2020-10-10",
          },
        ],
      },
    ],
  },
  {
    slug: "the-apothecary-diaries",
    title: "Diários de uma Apotecária",
    originalTitle: "薬屋のひとりごと",
    type: "ANIME",
    status: "ONGOING",
    synopsis:
      "Maomao, uma jovem apotecária obcecada por venenos e ervas medicinais, é sequestrada e vendida como serva no Palácio Imperial. Sua mente brilhante logo chama atenção ao desvendar conspirações mortais na corte.",
    posterUrl:
      "https://images.unsplash.com/photo-1528360983277-13d401cdc186?auto=format&fit=crop&w=600&q=80",
    bannerUrl:
      "https://images.unsplash.com/photo-1528360983277-13d401cdc186?auto=format&fit=crop&w=1600&q=80",
    releaseYear: 2023,
    studio: "OLM / TOHO animation",
    country: "JP",
    ageRating: "14",
    featured: false,
    featuredOrder: 0,
    averageRating: 4.89,
    ratingsCount: 1740,
    viewsCount: 94100,
    genreSlugs: ["misterio", "historico", "drama"],
    seasons: [
      {
        seasonNumber: 1,
        name: "Temporada 1",
        releaseYear: 2023,
        episodes: [
          {
            episodeNumber: 1,
            title: "Maomao",
            synopsis:
              "Um rumor sobre uma maldição que adoece os filhos do imperador desperta a curiosidade científica de Maomao.",
            durationSeconds: 1440,
            thumbnailUrl:
              "https://images.unsplash.com/photo-1545569341-9eb8b30979d9?auto=format&fit=crop&w=800&q=80",
            airDate: "2023-10-22",
          },
        ],
      },
    ],
  },
  {
    slug: "swallowed-star-tunshi-xingkong",
    title: "Swallowed Star (Tunshi Xingkong)",
    originalTitle: "吞噬星空",
    type: "DONGHUA",
    status: "ONGOING",
    synopsis:
      "Após um vírus misterioso transformar animais da Terra em monstros colossais, a humanidade ergue cidades-fortaleza e forma guerreiros evoluídos. Luo Feng desperta poderes espirituais raros que o levarão muito além do sistema solar.",
    posterUrl:
      "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=600&q=80",
    bannerUrl:
      "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1600&q=80",
    releaseYear: 2020,
    studio: "Sparkly Key Animation",
    country: "CN",
    ageRating: "14",
    featured: false,
    featuredOrder: 0,
    averageRating: 4.85,
    ratingsCount: 1480,
    viewsCount: 88300,
    genreSlugs: ["ficcao-cientifica", "acao", "cultivo", "aventura"],
    seasons: [
      {
        seasonNumber: 1,
        name: "Despertar do Guerreiro",
        releaseYear: 2020,
        episodes: [
          {
            episodeNumber: 1,
            title: "O Exame de Combate",
            synopsis:
              "Luo Feng treina para conquistar o título de guerreiro oficial e proteger sua família na Cidade Base de Jiangnan.",
            durationSeconds: 1320,
            thumbnailUrl:
              "https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?auto=format&fit=crop&w=800&q=80",
            airDate: "2020-11-29",
          },
        ],
      },
    ],
  },
];

async function seed() {
  console.log("🌱 Iniciando seed do banco Anytoons (PostgreSQL 19)...");

  // 1. Seed Genres
  const genreMap = new Map<string, string>();
  for (const g of SEED_GENRES) {
    const existing = await db.query.genres.findFirst({
      where: eq(genres.slug, g.slug),
    });
    if (existing) {
      genreMap.set(g.slug, existing.id);
    } else {
      const [inserted] = await db.insert(genres).values(g).returning();
      genreMap.set(g.slug, inserted.id);
    }
  }
  console.log(`✅ ${genreMap.size} gêneros garantidos.`);

  // 2. Seed Admin & Demo Users + Accounts + Profiles
  const seedUsers = [
    {
      id: "user_admin_anytoons",
      name: "Administrador Anytoons",
      email: "admin@anytoons.dev",
      password: "admin123456",
      role: "admin",
      profiles: [
        { name: "Admin", avatarUrl: PROFILE_AVATARS[1].url, isKids: false },
        { name: "Maratona Donghua", avatarUrl: PROFILE_AVATARS[3].url, isKids: false },
      ],
    },
    {
      id: "user_demo_anytoons",
      name: "Otaku Demo",
      email: "demo@anytoons.dev",
      password: "demo123456",
      role: "user",
      profiles: [
        { name: "Principal", avatarUrl: PROFILE_AVATARS[0].url, isKids: false },
        { name: "Kids", avatarUrl: PROFILE_AVATARS[5].url, isKids: true },
      ],
    },
  ];

  let demoProfileId: string | null = null;

  for (const u of seedUsers) {
    const existingUser = await db.query.user.findFirst({
      where: eq(user.email, u.email),
    });

    let userId = existingUser?.id;
    if (!existingUser) {
      const hashedPassword = await hashPassword(u.password);
      await db.insert(user).values({
        id: u.id,
        name: u.name,
        email: u.email,
        emailVerified: true,
        role: u.role,
      });
      await db.insert(account).values({
        id: `acc_${u.id}`,
        accountId: u.id,
        providerId: "credential",
        userId: u.id,
        password: hashedPassword,
      });
      userId = u.id;
    }

    if (userId) {
      const existingProfiles = await db
        .select()
        .from(profiles)
        .where(eq(profiles.userId, userId));

      if (existingProfiles.length === 0) {
        const createdProfiles = await db
          .insert(profiles)
          .values(
            u.profiles.map((p) => ({
              userId: userId!,
              name: p.name,
              avatarUrl: p.avatarUrl,
              isKids: p.isKids,
            }))
          )
          .returning();

        if (u.email === "demo@anytoons.dev") {
          demoProfileId = createdProfiles[0]?.id ?? null;
        }
      } else if (u.email === "demo@anytoons.dev") {
        demoProfileId = existingProfiles[0]?.id ?? null;
      }
    }
  }
  console.log("✅ Contas admin@anytoons.dev (admin123456) e demo@anytoons.dev (demo123456) prontas.");

  // 3. Seed Titles, Seasons, Episodes, Sources, Subtitles
  let firstEpisodeId: string | null = null;
  let firstTitleId: string | null = null;
  let secondTitleId: string | null = null;

  for (let i = 0; i < SEED_TITLES.length; i++) {
    const item = SEED_TITLES[i];
    const existingTitle = await db.query.titles.findFirst({
      where: eq(titles.slug, item.slug),
    });

    if (existingTitle) {
      if (i === 0) firstTitleId = existingTitle.id;
      if (i === 1) secondTitleId = existingTitle.id;
      continue;
    }

    const [createdTitle] = await db
      .insert(titles)
      .values({
        slug: item.slug,
        title: item.title,
        originalTitle: item.originalTitle,
        type: item.type,
        status: item.status,
        synopsis: item.synopsis,
        posterUrl: item.posterUrl,
        bannerUrl: item.bannerUrl,
        releaseYear: item.releaseYear,
        studio: item.studio,
        country: item.country,
        ageRating: item.ageRating,
        featured: item.featured,
        featuredOrder: item.featuredOrder,
        averageRating: item.averageRating,
        ratingsCount: item.ratingsCount,
        viewsCount: item.viewsCount,
      })
      .returning();

    if (i === 0) firstTitleId = createdTitle.id;
    if (i === 1) secondTitleId = createdTitle.id;

    // Link genres
    const genreLinks = item.genreSlugs
      .map((slug) => genreMap.get(slug))
      .filter((id): id is string => Boolean(id))
      .map((genreId) => ({ titleId: createdTitle.id, genreId }));

    if (genreLinks.length > 0) {
      await db.insert(titleGenres).values(genreLinks).onConflictDoNothing();
    }

    // Create seasons and episodes
    for (const s of item.seasons) {
      const [createdSeason] = await db
        .insert(seasons)
        .values({
          titleId: createdTitle.id,
          seasonNumber: s.seasonNumber,
          name: s.name,
          releaseYear: s.releaseYear,
        })
        .returning();

      for (const ep of s.episodes) {
        const [createdEp] = await db
          .insert(episodes)
          .values({
            titleId: createdTitle.id,
            seasonId: createdSeason.id,
            episodeNumber: ep.episodeNumber,
            title: ep.title,
            synopsis: ep.synopsis,
            thumbnailUrl: ep.thumbnailUrl,
            durationSeconds: ep.durationSeconds,
            introStartSeconds: 85,
            introEndSeconds: 175,
            airDate: ep.airDate,
            viewsCount: Math.floor(Math.random() * 12000) + 1500,
          })
          .returning();

        if (!firstEpisodeId) {
          firstEpisodeId = createdEp.id;
        }

        const hlsUrl = DEMO_HLS_STREAMS[(i + ep.episodeNumber) % DEMO_HLS_STREAMS.length];

        await db.insert(episodeSources).values([
          {
            episodeId: createdEp.id,
            label: "HLS Adaptativo (1080p)",
            quality: "Auto",
            format: "HLS",
            audioType: "SUB",
            url: hlsUrl,
            isDefault: true,
          },
          {
            episodeId: createdEp.id,
            label: "MP4 Direto (720p)",
            quality: "720p",
            format: "MP4",
            audioType: "DUB",
            url: DEMO_MP4_STREAM,
            isDefault: false,
          },
        ]);

        await db.insert(episodeSubtitles).values([
          {
            episodeId: createdEp.id,
            languageCode: "pt-BR",
            label: "Português (Fansub ASS)",
            format: "ASS",
            url: "/subtitles/demo-pt-br.ass",
            isDefault: false,
          },
          {
            episodeId: createdEp.id,
            languageCode: "pt-BR",
            label: "Português (Brasil)",
            format: "VTT",
            url: "/subtitles/demo-pt-br.vtt",
            isDefault: true,
          },
          {
            episodeId: createdEp.id,
            languageCode: "en",
            label: "English",
            format: "VTT",
            url: "/subtitles/demo-en.vtt",
            isDefault: false,
          },
        ]);
      }
    }
  }

  // 4. Seed initial engagement for demo profile
  if (demoProfileId && firstTitleId && firstEpisodeId) {
    await db
      .insert(watchlist)
      .values(
        [
          { profileId: demoProfileId, titleId: firstTitleId, listStatus: "WATCHING" as const },
          ...(secondTitleId
            ? [
                {
                  profileId: demoProfileId,
                  titleId: secondTitleId,
                  listStatus: "PLAN_TO_WATCH" as const,
                },
              ]
            : []),
        ]
      )
      .onConflictDoNothing();

    const existingNotifs = await db
      .select()
      .from(notifications)
      .where(eq(notifications.profileId, demoProfileId));
    if (existingNotifs.length === 0) {
      await db.insert(notifications).values({
        profileId: demoProfileId,
        type: "NEW_EPISODE",
        title: "Novo episódio disponível!",
        body: "Soul Land (Douluo Dalu) — Episódio 3 já está disponível para assistir.",
        actionUrl: `/watch/${firstEpisodeId}`,
        read: false,
      });
    }

    await db
      .insert(watchHistory)
      .values({
        profileId: demoProfileId,
        titleId: firstTitleId,
        episodeId: firstEpisodeId,
        progressSeconds: 420,
        durationSeconds: 1260,
        completed: false,
      })
      .onConflictDoNothing();

    const existingComments = await db
      .select()
      .from(episodeComments)
      .where(eq(episodeComments.episodeId, firstEpisodeId));

    if (existingComments.length === 0) {
      await db.insert(episodeComments).values([
        {
          episodeId: firstEpisodeId,
          profileId: demoProfileId,
          content:
            "A animação de Soul Land evolui absurdos ao longo da série! Esse primeiro episódio já dá arrepios.",
          isSpoiler: false,
          likesCount: 14,
        },
        {
          episodeId: firstEpisodeId,
          profileId: demoProfileId,
          content:
            "A cena em que ele revela o Martelo do Céu Claro mais tarde na história é inesquecível!",
          isSpoiler: true,
          likesCount: 6,
        },
      ]);
    }

    await db
      .insert(titleRatings)
      .values({
        titleId: firstTitleId,
        profileId: demoProfileId,
        score: 5,
        review: "Um dos melhores donghuas de cultivo já feitos!",
      })
      .onConflictDoNothing();
  }

  // 5. Seed Weekly Simulcast Schedule (idempotent)
  const existingSchedule = await db.select().from(scheduleEntries);
  if (existingSchedule.length === 0) {
    const allTitles = await db.select().from(titles);
    const bySlug = new Map(allTitles.map((t) => [t.slug, t.id]));
    const scheduleSeed = [
      { slug: "renegade-immortal-xian-ni", dayOfWeek: 1, airTime: "10:00", nextEpisodeNumber: 3, note: "Simulcast China" },
      { slug: "swallowed-star-tunshi-xingkong", dayOfWeek: 2, airTime: "10:00", nextEpisodeNumber: 2, note: "Simulcast China" },
      { slug: "link-click-shiguang-dailiren", dayOfWeek: 4, airTime: "11:00", nextEpisodeNumber: 3, note: "Novo episódio legendado" },
      { slug: "frieren-beyond-journeys-end", dayOfWeek: 5, airTime: "13:00", nextEpisodeNumber: 4, note: "Simulcast Japão" },
      { slug: "solo-leveling", dayOfWeek: 6, airTime: "14:30", nextEpisodeNumber: 3, note: "Simulcast Japão" },
      { slug: "battle-through-the-heavens", dayOfWeek: 0, airTime: "10:00", nextEpisodeNumber: 3, note: "Simulcast China" },
      { slug: "the-apothecary-diaries", dayOfWeek: 6, airTime: "15:00", nextEpisodeNumber: 2, note: "Simulcast Japão" },
    ];

    const toInsert = scheduleSeed
      .map((item) => {
        const titleId = bySlug.get(item.slug);
        if (!titleId) return null;
        return {
          titleId,
          dayOfWeek: item.dayOfWeek,
          airTime: item.airTime,
          nextEpisodeNumber: item.nextEpisodeNumber,
          note: item.note,
          active: true,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    if (toInsert.length > 0) {
      await db.insert(scheduleEntries).values(toInsert);
      console.log(`✅ ${toInsert.length} lançamentos adicionados ao Calendário Simulcast.`);
    }
  }

  console.log(`✅ ${SEED_TITLES.length} títulos (Animes e Donghuas) com temporadas, episódios e fontes HLS/MP4 prontos!`);
  await sqlClient.end();
}

seed().catch((err) => {
  console.error("❌ Erro ao executar seed:", err);
  process.exit(1);
});
