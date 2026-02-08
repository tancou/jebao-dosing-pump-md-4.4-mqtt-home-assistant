import { JebaoActions, JebaoDevice } from 'jebao-dosing-pump-md-4.4';
import mqtt from 'mqtt';
import pino from 'pino';
import {
  generateConnectedBinarySensorConfig,
  generateMasterSwitchConfig,
  generatePump1CronSwitchConfig,
  generatePump1RepeatDaySensorConfig,
  generatePump1SwitchConfig,
  generatePump2CronSwitchConfig,
  generatePump2RepeatDaySensorConfig,
  generatePump2SwitchConfig,
  generatePump3CronSwitchConfig,
  generatePump3RepeatDaySensorConfig,
  generatePump3SwitchConfig,
  generatePump4CronSwitchConfig,
  generatePump4RepeatDaySensorConfig,
  generatePump4SwitchConfig,
} from './mqtt-discovery';
import type { BridgeConfig, CommandMapping, JebaoPumpData } from './types/index';

const COMMAND_MAP: Record<string, CommandMapping> = {
  master: { on: JebaoActions.pump_enable, off: JebaoActions.pump_disable },
  pump1: { on: JebaoActions.pump1_start, off: JebaoActions.pump1_stop },
  pump2: { on: JebaoActions.pump2_start, off: JebaoActions.pump2_stop },
  pump3: { on: JebaoActions.pump3_start, off: JebaoActions.pump3_stop },
  pump4: { on: JebaoActions.pump4_start, off: JebaoActions.pump4_stop },
  pump1_cron: { on: JebaoActions.pump1_cron_enable, off: JebaoActions.pump1_cron_disable },
  pump2_cron: { on: JebaoActions.pump2_cron_enable, off: JebaoActions.pump2_cron_disable },
  pump3_cron: { on: JebaoActions.pump3_cron_enable, off: JebaoActions.pump3_cron_disable },
  pump4_cron: { on: JebaoActions.pump4_cron_enable, off: JebaoActions.pump4_cron_disable },
};

/**
 * Action queue to serialize all JebaoDevice calls and prevent coalescence bug.
 * The library reuses promises for concurrent calls with the same responseType,
 * causing the second call to never write to the socket.
 */
class ActionQueue {
  private queue: Array<{
    fn: () => Promise<unknown>;
    resolve: (value: unknown) => void;
    reject: (reason: unknown) => void;
  }> = [];

  private processing = false;

  async enqueue<T>(fn: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.queue.push({
        fn,
        resolve: resolve as (value: unknown) => void,
        reject: reject as (reason: unknown) => void,
      });
      this.process();
    });
  }

  private async process(): Promise<void> {
    if (this.processing || this.queue.length === 0) {
      return;
    }

    this.processing = true;

    while (this.queue.length > 0) {
      const item = this.queue.shift();
      if (!item) {
        break;
      }

      try {
        const result = await item.fn();
        item.resolve(result);
      } catch (error) {
        item.reject(error);
      }
    }

    this.processing = false;
  }

  clear(): void {
    for (const item of this.queue) {
      item.reject(new Error('Queue cleared during shutdown'));
    }
    this.queue = [];
  }
}

export class JebaoBridge {
  private config: BridgeConfig;
  private logger: pino.Logger;
  private mqttLogger: pino.Logger;
  private jebaoLogger: pino.Logger;
  private queueLogger: pino.Logger;
  private mqttClient: mqtt.MqttClient;
  private device: JebaoDevice;
  private actionQueue: ActionQueue;
  private lastState?: JebaoPumpData;
  private pollIntervalId?: NodeJS.Timeout;

  constructor(config: BridgeConfig) {
    this.config = config;
    this.logger = pino({ level: process.env.LOG_LEVEL || 'info' });
    this.mqttLogger = this.logger.child({ module: 'mqtt' });
    this.jebaoLogger = this.logger.child({ module: 'jebao' });
    this.queueLogger = this.logger.child({ module: 'queue' });
    this.actionQueue = new ActionQueue();

    this.mqttClient = mqtt.connect(config.mqttBrokerUrl, {
      username: config.mqttUsername,
      password: config.mqttPassword,
      will: {
        topic: `jebao_md44/${config.deviceId}/availability`,
        payload: 'offline',
        qos: 1,
        retain: true,
      },
    });

    this.device = new JebaoDevice(config.deviceIp, {
      autoReconnect: true,
      reconnectDelay: 10000,
      responseTimeout: 5000,
      pingInterval: 4000,
    });

    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    this.mqttClient.on('connect', () => this.handleMqttConnect());
    this.mqttClient.on('message', (topic, payload) => this.handleMqttMessage(topic, payload));
    this.mqttClient.on('error', (error) => {
      this.mqttLogger.error({ err: error }, 'MQTT client error');
    });
    this.mqttClient.on('close', () => {
      this.mqttLogger.warn('Disconnected from MQTT broker');
    });

    this.device.on('connected', () => this.handleJebaoConnected());
    this.device.on('data', (data) => this.handleJebaoData(data));
    this.device.on('disconnected', () => this.handleJebaoDisconnected());
    this.device.on('error', (...args) => this.handleJebaoError(...args));
  }

  async start(): Promise<void> {
    this.logger.info('Starting Jebao MQTT Bridge');

    await this.device.connect();

    this.pollIntervalId = setInterval(() => {
      if (this.device.isConnected()) {
        this.queueLogger.debug('Polling pump state');
        this.actionQueue
          .enqueue(() => this.device.retrieveData())
          .catch((error) => {
            this.queueLogger.warn({ err: error }, 'Failed to poll pump state');
          });
      }
    }, this.config.pollInterval);
  }

  async shutdown(): Promise<void> {
    this.logger.info('Initiating graceful shutdown');

    if (this.pollIntervalId) {
      clearInterval(this.pollIntervalId);
      this.pollIntervalId = undefined;
    }

    this.actionQueue.clear();

    this.mqttClient.publish(
      `jebao_md44/${this.config.deviceId}/availability`,
      'offline',
      { retain: true, qos: 1 },
      () => {},
    );

    this.mqttClient.publish(
      `jebao_md44/${this.config.deviceId}/connected/state`,
      'OFF',
      { retain: true, qos: 0 },
      () => {},
    );

    try {
      await this.device.destroy();
    } catch (err) {
      this.logger.warn({ err }, 'Error destroying Jebao device');
    }

    await new Promise<void>((resolve) => {
      this.mqttClient.end(false, () => resolve());
    });

    this.logger.info('Bridge shutdown complete');
  }

  private async handleMqttConnect(): Promise<void> {
    this.mqttLogger.info('Connected to MQTT broker');

    this.mqttClient.publish(
      `jebao_md44/${this.config.deviceId}/availability`,
      'online',
      { retain: true, qos: 1 },
      () => {},
    );

    this.mqttClient.subscribe('homeassistant/status', { qos: 0 }, () => {});

    const commandTopics = [
      `jebao_md44/${this.config.deviceId}/master/set`,
      `jebao_md44/${this.config.deviceId}/pump1/set`,
      `jebao_md44/${this.config.deviceId}/pump2/set`,
      `jebao_md44/${this.config.deviceId}/pump3/set`,
      `jebao_md44/${this.config.deviceId}/pump4/set`,
      `jebao_md44/${this.config.deviceId}/pump1_cron/set`,
      `jebao_md44/${this.config.deviceId}/pump2_cron/set`,
      `jebao_md44/${this.config.deviceId}/pump3_cron/set`,
      `jebao_md44/${this.config.deviceId}/pump4_cron/set`,
    ];

    for (const topic of commandTopics) {
      this.mqttClient.subscribe(topic, { qos: 1 }, () => {});
    }

    await this.publishDiscoveryConfigs();
  }

  private async publishDiscoveryConfigs(): Promise<void> {
    const configs = [
      { component: 'switch', objectId: 'master', payload: generateMasterSwitchConfig(this.config) },
      { component: 'switch', objectId: 'pump1', payload: generatePump1SwitchConfig(this.config) },
      { component: 'switch', objectId: 'pump2', payload: generatePump2SwitchConfig(this.config) },
      { component: 'switch', objectId: 'pump3', payload: generatePump3SwitchConfig(this.config) },
      { component: 'switch', objectId: 'pump4', payload: generatePump4SwitchConfig(this.config) },
      {
        component: 'switch',
        objectId: 'pump1_cron',
        payload: generatePump1CronSwitchConfig(this.config),
      },
      {
        component: 'switch',
        objectId: 'pump2_cron',
        payload: generatePump2CronSwitchConfig(this.config),
      },
      {
        component: 'switch',
        objectId: 'pump3_cron',
        payload: generatePump3CronSwitchConfig(this.config),
      },
      {
        component: 'switch',
        objectId: 'pump4_cron',
        payload: generatePump4CronSwitchConfig(this.config),
      },
      {
        component: 'sensor',
        objectId: 'pump1_repeat_day',
        payload: generatePump1RepeatDaySensorConfig(this.config),
      },
      {
        component: 'sensor',
        objectId: 'pump2_repeat_day',
        payload: generatePump2RepeatDaySensorConfig(this.config),
      },
      {
        component: 'sensor',
        objectId: 'pump3_repeat_day',
        payload: generatePump3RepeatDaySensorConfig(this.config),
      },
      {
        component: 'sensor',
        objectId: 'pump4_repeat_day',
        payload: generatePump4RepeatDaySensorConfig(this.config),
      },
      {
        component: 'binary_sensor',
        objectId: 'connected',
        payload: generateConnectedBinarySensorConfig(this.config),
      },
    ];

    for (const { component, objectId, payload } of configs) {
      const topic = `${this.config.discoveryPrefix}/${component}/${this.config.deviceId}/${objectId}/config`;
      this.mqttClient.publish(topic, JSON.stringify(payload), { retain: true, qos: 1 }, () => {});
      this.mqttLogger.debug({ topic, objectId }, 'Published discovery config');
    }

    if (this.lastState) {
      this.publishState(this.lastState);
    }
  }

  private handleMqttMessage(topic: string, payload: Buffer): void {
    const message = payload.toString();
    this.mqttLogger.debug({ topic, payload: message }, 'Command received');

    if (topic === 'homeassistant/status' && message === 'online') {
      this.mqttLogger.info('Home Assistant restarted, republishing discovery configs');
      this.publishDiscoveryConfigs().catch((error) => {
        this.mqttLogger.error({ err: error }, 'Failed to republish discovery configs');
      });
      return;
    }

    const setTopicPattern = new RegExp(`^jebao_md44/${this.config.deviceId}/(.+)/set$`);
    const match = topic.match(setTopicPattern);

    if (!match) {
      return;
    }

    const entityId = match[1];

    if (message !== 'ON' && message !== 'OFF') {
      this.mqttLogger.warn(
        { topic, payload: message },
        'Invalid command payload, expected ON or OFF',
      );
      return;
    }

    const commandMapping = COMMAND_MAP[entityId];
    if (!commandMapping) {
      this.mqttLogger.warn({ entityId }, 'Unknown entity ID in command topic');
      return;
    }

    if (!this.device.isConnected()) {
      this.mqttLogger.warn({ entityId, command: message }, 'Pump not connected, ignoring command');
      return;
    }

    const actionBuffer = message === 'ON' ? commandMapping.on : commandMapping.off;

    this.queueLogger.debug({ entityId, command: message }, 'Action enqueued');

    this.actionQueue
      .enqueue(() => this.device.sendAction(actionBuffer))
      .then(() => {
        this.queueLogger.debug({ entityId, command: message }, 'Action executed');
        return this.actionQueue.enqueue(() => this.device.retrieveData());
      })
      .catch((error) => {
        this.mqttLogger.error(
          { err: error, entityId, command: message },
          'Failed to execute command',
        );
      });
  }

  private async handleJebaoConnected(): Promise<void> {
    this.jebaoLogger.info('Connected to Jebao pump');

    try {
      await this.actionQueue.enqueue(() => this.device.login());
      await this.actionQueue.enqueue(() => this.device.retrieveData());
    } catch (error) {
      this.jebaoLogger.error({ err: error }, 'Failed to login or retrieve data');
      return;
    }

    this.mqttClient.publish(
      `jebao_md44/${this.config.deviceId}/connected/state`,
      'ON',
      { retain: true, qos: 0 },
      () => {},
    );
  }

  private handleJebaoData(data: JebaoPumpData): void {
    this.lastState = data;
    this.jebaoLogger.debug({ data }, 'Pump state received');
    this.publishState(data);
  }

  private handleJebaoDisconnected(): void {
    this.jebaoLogger.warn('Disconnected from Jebao pump');

    this.mqttClient.publish(
      `jebao_md44/${this.config.deviceId}/connected/state`,
      'OFF',
      { retain: true, qos: 0 },
      () => {},
    );
  }

  private handleJebaoError(...args: unknown[]): void {
    if (args.length === 1 && args[0] instanceof Error) {
      this.jebaoLogger.error({ err: args[0] }, 'Jebao device error');
    } else if (args.length === 2 && typeof args[0] === 'string') {
      this.jebaoLogger.error({ message: args[0], buffer: args[1] }, 'Jebao device error');
    } else {
      this.jebaoLogger.error({ args }, 'Jebao device error (unknown signature)');
    }
  }

  private publishState(data: JebaoPumpData): void {
    this.mqttClient.publish(
      `jebao_md44/${this.config.deviceId}/state`,
      JSON.stringify(data),
      { retain: true, qos: 0 },
      () => {},
    );

    const stateMap: Array<{ topic: string; value: string }> = [
      { topic: 'master/state', value: data.active ? 'ON' : 'OFF' },
      { topic: 'pump1/state', value: data.pump1.active ? 'ON' : 'OFF' },
      { topic: 'pump2/state', value: data.pump2.active ? 'ON' : 'OFF' },
      { topic: 'pump3/state', value: data.pump3.active ? 'ON' : 'OFF' },
      { topic: 'pump4/state', value: data.pump4.active ? 'ON' : 'OFF' },
      { topic: 'pump1_cron/state', value: data.pump1.cron ? 'ON' : 'OFF' },
      { topic: 'pump2_cron/state', value: data.pump2.cron ? 'ON' : 'OFF' },
      { topic: 'pump3_cron/state', value: data.pump3.cron ? 'ON' : 'OFF' },
      { topic: 'pump4_cron/state', value: data.pump4.cron ? 'ON' : 'OFF' },
    ];

    for (const { topic, value } of stateMap) {
      this.mqttClient.publish(
        `jebao_md44/${this.config.deviceId}/${topic}`,
        value,
        { retain: true, qos: 0 },
        () => {},
      );
    }
  }
}
