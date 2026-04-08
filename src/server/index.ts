import 'dotenv/config';
import { createApp } from './app.js';
import { loadConfig } from '../config.js';
import { startCronJobs } from '../scheduler/cron.js';
import logger from '../utils/logger.js';

const config = loadConfig();
const app = createApp();

app.listen(config.port, () => {
  logger.info({ port: config.port }, 'ZENITH server started');
  startCronJobs();
});
