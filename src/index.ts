import pino from 'pino';
import { JebaoBridge } from './bridge';
import { loadConfig } from './config';
import type { BridgeConfig } from './types/index';

const logger = pino({ level: process.env.LOG_LEVEL || 'info' });

async function main(): Promise<void> {
  let config: BridgeConfig;

  try {
    config = loadConfig();
  } catch (err) {
    logger.fatal({ err }, 'Configuration validation failed');
    process.exit(1);
  }

  logger.info(
    {
      deviceIp: config.deviceIp,
      mqttBroker: config.mqttBrokerUrl,
      deviceId: config.deviceId,
      pollInterval: config.pollInterval,
    },
    'Starting Jebao MQTT Bridge',
  );

  const bridge = new JebaoBridge(config);

  const shutdown = async (signal: string): Promise<void> => {
    logger.info({ signal }, 'Received shutdown signal');
    await bridge.shutdown();
    process.exit(0);
  };

  process.on('SIGTERM', () => {
    shutdown('SIGTERM').catch((err) => {
      logger.error({ err }, 'Error during SIGTERM shutdown');
      process.exit(1);
    });
  });

  process.on('SIGINT', () => {
    shutdown('SIGINT').catch((err) => {
      logger.error({ err }, 'Error during SIGINT shutdown');
      process.exit(1);
    });
  });

  process.on('uncaughtException', async (err) => {
    logger.fatal({ err }, 'Uncaught exception');
    await bridge.shutdown();
    process.exit(1);
  });

  process.on('unhandledRejection', async (reason) => {
    logger.fatal({ reason }, 'Unhandled promise rejection');
    await bridge.shutdown();
    process.exit(1);
  });

  await bridge.start();
}

main().catch((err) => {
  logger.fatal({ err }, 'Fatal error during startup');
  process.exit(1);
});
