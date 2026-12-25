# Anytoons — Streaming de Animes & Donghuas

Plataforma de streaming estilo Netflix/Crunchyroll dedicada a **Animes** e **Donghuas**, construída em monorepo TypeScript com **Bun**, **ElysiaJS**, **Drizzle ORM**, **PostgreSQL 19**, **Better Auth**, **Next.js** e **Tailwind CSS**.

## Arquitetura do Monorepo

```text
anytoons/
├── apps/
│   ├── api/            # Backend ElysiaJS (REST + WebSockets + Better Auth + Rate Limit)
│   ├── web/            # Frontend Next.js (App Router + Tailwind CSS v4 + HLS/ASS Player)
│   └── worker/         # Worker Bun + FFmpeg (fila PostgreSQL SKIP LOCKED -> HLS)
├── packages/
│   ├── db/             # Drizzle ORM + Schema PostgreSQL 19 + Migrações SQL + Seed
│   └── shared/         # Tipos, enums, constantes e helpers compartilhados
├── .github/workflows/  # CI (Typecheck, Migrações PG 19, bun test e Build)
├── docker-compose.yml      # Dev: PostgreSQL 19 + MinIO + Bucket Auto-Init + Worker
└── docker-compose.prod.yml # Produção completa em containers
```

## Recursos (v0.2.3)

- **Catálogo, Descoberta & Simulcast**: Home com carrossel, *Continuar assistindo*, *Recomendados para você*, *Títulos Similares*, busca com filtros avançados (`ANIME`/`DONGHUA`, gênero, status, ano, ordenação) e **Calendário Semanal Simulcast** (`/schedule`).
- **Player Avançado (HLS/MP4 + ASS/SSA)**: `hls.js` com qualidade adaptativa, fontes `SUB`/`DUB`/`RAW`, legendas **WebVTT** e **ASS/SSA** estilizadas (fansub), customização visual persistida por perfil, **Picture-in-Picture**, **Modo Teatro**, botão *Pular abertura* e sync de progresso.
- **Watch Party em Tempo Real**: Salas compartilhadas via WebSockets nativos do ElysiaJS (`/ws/party/:roomCode`) com sincronização play/pause/seek controlada pelo anfitrião, transferência automática de host e chat ao vivo.
- **Múltiplos Perfis, Modo Kids & Notificações**: Até 5 perfis por conta (Better Auth), **Modo Kids** real (restringe classificação até `12+`), status na Minha Lista (`Assistindo`, `Quero ver`, `Concluído`, `Em espera`, `Dropado`) e notificações in-app de novos episódios e respostas em comentários.
- **Admin Studio & Pipeline de Mídia Real**: Upload direto do navegador para MinIO/R2/S3 via URLs pré-assinadas (`Bun.s3`), worker FFmpeg com fila no PostgreSQL 19 (`FOR UPDATE SKIP LOCKED`) gerando HLS multi-qualidade (`1080p`/`720p`/`480p`) + thumbnail automática, **Importação 1-clique via AniList** (`/admin/import`), gestão de calendário (`/admin/schedule`) e painel da fila (`/admin/jobs`).
- **Engenharia & Produção**: Migrações versionadas Drizzle (`packages/db/drizzle`), testes automatizados (`bun run test`), rate limiting + headers de segurança, SEO dinâmico (`OpenGraph`, `sitemap.xml`, `robots.txt`), GitHub Actions CI e Dockerfiles multi-stage.

## Como Rodar Localmente

```bash
# 1. Configurar variáveis de ambiente
cp .env.example .env

# 2. Subir PostgreSQL 19 + MinIO (com bucket e CORS configurados automaticamente)
bun run infra:up

# 3. Instalar dependências
bun install

# 4. Aplicar migrações SQL e popular dados de exemplo (seed)
bun run db:migrate
bun run db:seed

# 5. Rodar API (4000) e Frontend (3000)
bun run dev

# 6. (Opcional) Rodar Worker FFmpeg para transcodificação HLS
bun run infra:worker   # via Docker (inclui FFmpeg)
# ou: bun run dev:worker (se tiver FFmpeg instalado localmente)
```

### Testes & Verificação
```bash
bun run test
bun run typecheck
bun run build
```

### Contas de Teste (Seed)

| Papel | Email | Senha |
| --- | --- | --- |
| **Admin** | `admin@anytoons.dev` | `admin123456` |
| **Usuário** | `demo@anytoons.dev` | `demo123456` |
