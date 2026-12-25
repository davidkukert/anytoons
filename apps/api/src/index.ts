import { createApp } from "./app";
import { env } from "./env";

const app = createApp().listen(env.PORT);

console.log(
  `🚀 Anytoons API rodando em http://${app.server?.hostname}:${app.server?.port}`
);

export type { App } from "./app";
