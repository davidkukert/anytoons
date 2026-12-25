# Anytoons — Streaming de Animes & Donghuas

Plataforma de streaming estilo Netflix/Crunchyroll dedicada a **Animes** e **Donghuas**, construída em monorepo TypeScript com **Bun**, **ElysiaJS**, **Drizzle ORM**, **PostgreSQL 19**, **Better Auth**, **Next.js** e **Tailwind CSS**.

## Arquitetura do Monorepo

```text
anytoons/
├── apps/
│   ├── api/            # Backend ElysiaJS + Better Auth + S3/R2/MinIO (Bun.s3)
│   ├── web/            # Frontend Next.js (App Router) + Tailwind CSS v4 + hls.js
│   └── worker/         # Worker Bun + FFmpeg (fila PostgreSQL SKIP LOCKED -> HLS)
├── packages/
│   ├── db/             # Drizzle ORM + Schema PostgreSQL 19 + Seed
│   └── shared/         # Tipos, enums, constantes e helpers compartilhados
├── docker-compose.yml  # PostgreSQL 19 (postgres:19-alpine) + MinIO (S3 local)
└── turbo.json          # Pipeline Turborepo
```

## Funcionalidades Incluídas

- **Catálogo de Animes & Donghuas**: Home com carrossel de destaques, prateleiras por categoria (Donghuas em Alta, Animes Populares, Melhor Avaliados, Atualizados Recentemente) e busca com filtros por tipo (`ANIME`/`DONGHUA`), gênero, status, ano e ordenação.
- **Player HLS / MP4 (`hls.js`)**: Troca dinâmica de qualidade HLS, alternância de fontes/áudio (`SUB`/`DUB`/`RAW`), legendas WebVTT, velocidade de reprodução, botão "Pular abertura", atalhos de teclado, auto-próximo episódio e sincronização contínua de progresso ("Continuar assistindo").
- **Autenticação & Múltiplos Perfis (Better Auth)**: Até 5 perfis por conta (com modo Kids, avatar e preferências), onde cada perfil mantém sua própria **Minha Lista** e **Histórico**.
- **Comunidade**: Comentários por episódio (com respostas aninhadas, curtidas e proteção contra spoilers) e avaliações de 1 a 5 estrelas por título com cálculo automático da média.
- **Painel Admin (`/admin`)**: Dashboard de métricas e CRUD completo de títulos, temporadas, episódios, fontes HLS/MP4, legendas WebVTT e geração de URLs assinadas compatíveis com S3 / Cloudflare R2 / MinIO.

## Como Rodar Localmente

### 1. Variáveis de ambiente
```bash
cp .env.example .env
```

### 2. Subir PostgreSQL 19 e MinIO
```bash
bun run infra:up
```

### 3. Instalar dependências
```bash
bun install
```

### 4. Sincronizar schema e popular dados de exemplo (seed)
```bash
bun run db:push
bun run db:seed
```

### 5. Rodar API e Frontend em desenvolvimento
```bash
bun run dev
```

### 6. Rodar o Worker FFmpeg (transcodificação HLS automática)
```bash
# Se tiver FFmpeg instalado localmente:
bun run dev:worker

# Ou via Docker (já inclui Bun + FFmpeg):
bun run infra:worker
```

- **Frontend (Next.js)**: http://localhost:3000
- **Backend (ElysiaJS)**: http://localhost:4000
- **MinIO Console (S3 local)**: http://localhost:9001

### Contas de Teste Criadas pelo Seed

| Papel | Email | Senha |
| --- | --- | --- |
| **Admin** | `admin@anytoons.dev` | `admin123456` |
| **Usuário** | `demo@anytoons.dev` | `demo123456` |
