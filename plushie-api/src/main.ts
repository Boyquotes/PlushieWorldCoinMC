import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { CONFIG, type Config } from './config/config.js';

const ENV_FILE = join(import.meta.dirname, '..', '.env');

async function start() {
  // Variables already set (by a host, for example) win over the file's.
  if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);
  const app = await NestFactory.create(AppModule);
  const { host, port, corsOrigins } = app.get<Config>(CONFIG);
  app.enableCors({ origin: corsOrigins, methods: ['GET'] });
  app.enableShutdownHooks();
  await app.listen(port, host);
}

void start();
