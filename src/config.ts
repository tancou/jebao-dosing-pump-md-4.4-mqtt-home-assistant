import type { BridgeConfig } from './types/index';

export function loadConfig(): BridgeConfig {
  const deviceIp = process.env.DEVICE_IP;
  const mqttBrokerUrl = process.env.MQTT_BROKER_URL;
  const mqttUsername = process.env.MQTT_USERNAME;
  const mqttPassword = process.env.MQTT_PASSWORD;
  const deviceId = process.env.DEVICE_ID || 'jebao_md44';
  const discoveryPrefix = process.env.DISCOVERY_PREFIX || 'homeassistant';
  const pollIntervalStr = process.env.POLL_INTERVAL;

  if (!deviceIp) {
    throw new Error('DEVICE_IP environment variable is required');
  }
  if (!mqttBrokerUrl) {
    throw new Error('MQTT_BROKER_URL environment variable is required');
  }

  if (!mqttBrokerUrl.startsWith('mqtt://') && !mqttBrokerUrl.startsWith('mqtts://')) {
    throw new Error('MQTT_BROKER_URL must start with mqtt:// or mqtts://');
  }

  const pollInterval = pollIntervalStr ? Number.parseInt(pollIntervalStr, 10) : 30000;
  if (Number.isNaN(pollInterval)) {
    throw new Error('POLL_INTERVAL must be a valid number');
  }
  if (pollInterval < 5000) {
    throw new Error('POLL_INTERVAL must be at least 5000ms');
  }

  return Object.freeze<BridgeConfig>({
    deviceIp,
    mqttBrokerUrl,
    mqttUsername,
    mqttPassword,
    deviceId,
    discoveryPrefix,
    pollInterval,
  });
}
