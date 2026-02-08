import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { loadConfig } from '../config';

describe('loadConfig', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    delete process.env.DEVICE_IP;
    delete process.env.MQTT_BROKER_URL;
    delete process.env.MQTT_USERNAME;
    delete process.env.MQTT_PASSWORD;
    delete process.env.DEVICE_ID;
    delete process.env.DISCOVERY_PREFIX;
    delete process.env.POLL_INTERVAL;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('should throw when DEVICE_IP is missing', () => {
    process.env.MQTT_BROKER_URL = 'mqtt://localhost:1883';
    assert.throws(() => loadConfig(), /DEVICE_IP environment variable is required/);
  });

  it('should throw when MQTT_BROKER_URL is missing', () => {
    process.env.DEVICE_IP = '192.168.1.100';
    assert.throws(() => loadConfig(), /MQTT_BROKER_URL environment variable is required/);
  });

  it('should throw when MQTT_BROKER_URL does not start with mqtt:// or mqtts://', () => {
    process.env.DEVICE_IP = '192.168.1.100';
    process.env.MQTT_BROKER_URL = 'http://localhost:1883';
    assert.throws(() => loadConfig(), /MQTT_BROKER_URL must start with mqtt:\/\/ or mqtts:\/\//);
  });

  it('should apply default values when optional env vars are not set', () => {
    process.env.DEVICE_IP = '192.168.1.100';
    process.env.MQTT_BROKER_URL = 'mqtt://localhost:1883';

    const config = loadConfig();

    assert.strictEqual(config.deviceId, 'jebao_md44');
    assert.strictEqual(config.discoveryPrefix, 'homeassistant');
    assert.strictEqual(config.pollInterval, 30000);
    assert.strictEqual(config.mqttUsername, undefined);
    assert.strictEqual(config.mqttPassword, undefined);
  });

  it('should use custom values when optional env vars are set', () => {
    process.env.DEVICE_IP = '192.168.1.100';
    process.env.MQTT_BROKER_URL = 'mqtt://broker.local:1883';
    process.env.MQTT_USERNAME = 'testuser';
    process.env.MQTT_PASSWORD = 'testpass';
    process.env.DEVICE_ID = 'custom_pump';
    process.env.DISCOVERY_PREFIX = 'custom_ha';
    process.env.POLL_INTERVAL = '60000';

    const config = loadConfig();

    assert.strictEqual(config.deviceId, 'custom_pump');
    assert.strictEqual(config.discoveryPrefix, 'custom_ha');
    assert.strictEqual(config.pollInterval, 60000);
    assert.strictEqual(config.mqttUsername, 'testuser');
    assert.strictEqual(config.mqttPassword, 'testpass');
  });

  it('should throw when POLL_INTERVAL is below minimum (5000ms)', () => {
    process.env.DEVICE_IP = '192.168.1.100';
    process.env.MQTT_BROKER_URL = 'mqtt://localhost:1883';
    process.env.POLL_INTERVAL = '3000';

    assert.throws(() => loadConfig(), /POLL_INTERVAL must be at least 5000ms/);
  });

  it('should throw when POLL_INTERVAL is not a valid integer', () => {
    process.env.DEVICE_IP = '192.168.1.100';
    process.env.MQTT_BROKER_URL = 'mqtt://localhost:1883';
    process.env.POLL_INTERVAL = 'invalid';

    assert.throws(() => loadConfig(), /POLL_INTERVAL must be a valid number/);
  });
});
