import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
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
} from '../mqtt-discovery';
import type { BridgeConfig } from '../types/index';

const testConfig: BridgeConfig = {
  deviceIp: '192.168.1.100',
  mqttBrokerUrl: 'mqtt://localhost:1883',
  deviceId: 'test_pump',
  discoveryPrefix: 'homeassistant',
  pollInterval: 30000,
};

describe('MQTT Discovery', () => {
  it('should generate 14 unique entity configs', () => {
    const configs = [
      generateMasterSwitchConfig(testConfig),
      generatePump1SwitchConfig(testConfig),
      generatePump2SwitchConfig(testConfig),
      generatePump3SwitchConfig(testConfig),
      generatePump4SwitchConfig(testConfig),
      generatePump1CronSwitchConfig(testConfig),
      generatePump2CronSwitchConfig(testConfig),
      generatePump3CronSwitchConfig(testConfig),
      generatePump4CronSwitchConfig(testConfig),
      generatePump1RepeatDaySensorConfig(testConfig),
      generatePump2RepeatDaySensorConfig(testConfig),
      generatePump3RepeatDaySensorConfig(testConfig),
      generatePump4RepeatDaySensorConfig(testConfig),
      generateConnectedBinarySensorConfig(testConfig),
    ];

    assert.strictEqual(configs.length, 14);

    const uniqueIds = configs.map((c) => c.unique_id);
    const uniqueSet = new Set(uniqueIds);
    assert.strictEqual(uniqueSet.size, 14, 'All unique_id values must be unique');
  });

  it('should include origin object in all entities', () => {
    const config = generateMasterSwitchConfig(testConfig);

    assert.ok(config.origin, 'origin must be present');
    assert.strictEqual(config.origin.name, 'Jebao MQTT Bridge');
    assert.ok(config.origin.sw, 'origin.sw must be present');
    assert.ok(config.origin.support_url, 'origin.support_url must be present');
  });

  it('should include device object with correct identifiers', () => {
    const config = generatePump1SwitchConfig(testConfig);

    assert.ok(config.device, 'device must be present');
    assert.deepStrictEqual(config.device.identifiers, ['jebao_md44_test_pump']);
    assert.strictEqual(config.device.name, 'Jebao MD 4.4');
    assert.strictEqual(config.device.manufacturer, 'Jebao');
    assert.strictEqual(config.device.model, 'MD 4.4');
  });

  it('should include availability object', () => {
    const config = generatePump2CronSwitchConfig(testConfig);

    assert.ok(config.availability, 'availability must be present');
    assert.strictEqual(config.availability.topic, 'jebao_md44/test_pump/availability');
    assert.strictEqual(config.availability.payload_available, 'online');
    assert.strictEqual(config.availability.payload_not_available, 'offline');
  });

  it('should have has_entity_name: true on all entities', () => {
    const configs = [
      generateMasterSwitchConfig(testConfig),
      generatePump3SwitchConfig(testConfig),
      generatePump4RepeatDaySensorConfig(testConfig),
      generateConnectedBinarySensorConfig(testConfig),
    ];

    for (const config of configs) {
      assert.strictEqual(config.has_entity_name, true);
    }
  });

  it('should generate switch configs with correct MQTT topics and payloads', () => {
    const config = generatePump1SwitchConfig(testConfig);

    assert.strictEqual(config.state_topic, 'jebao_md44/test_pump/pump1/state');
    assert.strictEqual(config.command_topic, 'jebao_md44/test_pump/pump1/set');
    assert.strictEqual(config.payload_on, 'ON');
    assert.strictEqual(config.payload_off, 'OFF');
    assert.strictEqual(config.state_on, 'ON');
    assert.strictEqual(config.state_off, 'OFF');
    assert.strictEqual(config.optimistic, false);
    assert.strictEqual(config.retain, true);
  });

  it('should generate sensor configs with value_template', () => {
    const config = generatePump2RepeatDaySensorConfig(testConfig);

    assert.strictEqual(config.state_topic, 'jebao_md44/test_pump/state');
    assert.ok(config.value_template.includes('pump2.repeatDay'));
    assert.strictEqual(config.unit_of_measurement, 'days');
    assert.strictEqual(config.state_class, 'measurement');
    assert.strictEqual(config.retain, true);
  });

  it('should generate binary sensor with connectivity device_class', () => {
    const config = generateConnectedBinarySensorConfig(testConfig);

    assert.strictEqual(config.device_class, 'connectivity');
    assert.strictEqual(config.state_topic, 'jebao_md44/test_pump/connected/state');
    assert.strictEqual(config.payload_on, 'ON');
    assert.strictEqual(config.payload_off, 'OFF');
  });
});
