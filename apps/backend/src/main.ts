import { NestFactory } from "@nestjs/core";
import { ValidationPipe } from "@nestjs/common";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();
  // Every response here is dynamic (auth-scoped, mutated by the very next
  // request) — without this, a client's own HTTP stack (Android's OkHttp
  // under React Native's fetch, in particular) is free to serve a cached GET
  // response using its own heuristics, which reads as "I removed/cancelled
  // this and it came back" the moment a stale entry gets reused.
  app.use((_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
