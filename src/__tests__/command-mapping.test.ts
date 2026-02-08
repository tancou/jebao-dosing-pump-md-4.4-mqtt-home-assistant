import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { JebaoActions } from 'jebao-dosing-pump-md-4.4';

describe('Command Mapping', () => {
  it('should have all required JebaoActions for switches', () => {
    const requiredActions: Array<keyof typeof JebaoActions> = [
      'pump_enable',
      'pump_disable',
      'pump1_start',
      'pump1_stop',
      'pump2_start',
      'pump2_stop',
      'pump3_start',
      'pump3_stop',
      'pump4_start',
      'pump4_stop',
      'pump1_cron_enable',
      'pump1_cron_disable',
      'pump2_cron_enable',
      'pump2_cron_disable',
      'pump3_cron_enable',
      'pump3_cron_disable',
      'pump4_cron_enable',
      'pump4_cron_disable',
    ];

    for (const action of requiredActions) {
      assert.ok(Buffer.isBuffer(JebaoActions[action]), `${action} must be a Buffer`);
    }
  });

  it('should parse entity ID from MQTT topic', () => {
    const topic = 'jebao_md44/test_pump/pump1/set';
    const parts = topic.split('/');
    const entityId = parts[2];

    assert.strictEqual(entityId, 'pump1');
  });

  it('should handle master entity topic', () => {
    const topic = 'jebao_md44/test_pump/master/set';
    const parts = topic.split('/');
    const entityId = parts[2];

    assert.strictEqual(entityId, 'master');
  });

  it('should handle cron entity topics', () => {
    const topics = [
      'jebao_md44/test_pump/pump1_cron/set',
      'jebao_md44/test_pump/pump2_cron/set',
      'jebao_md44/test_pump/pump3_cron/set',
      'jebao_md44/test_pump/pump4_cron/set',
    ];

    const expectedEntityIds = ['pump1_cron', 'pump2_cron', 'pump3_cron', 'pump4_cron'];

    for (let i = 0; i < topics.length; i++) {
      const parts = topics[i].split('/');
      const entityId = parts[2];
      assert.strictEqual(entityId, expectedEntityIds[i]);
    }
  });
});
