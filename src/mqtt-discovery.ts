import type {
  BinarySensorEntityConfig,
  BridgeConfig,
  MqttAvailabilityConfig,
  MqttDeviceConfig,
  MqttOriginConfig,
  SensorEntityConfig,
  SwitchEntityConfig,
} from './types/index';

const PACKAGE_VERSION = '1.0.0';
const GITHUB_URL = 'https://github.com/tancou/jebao-dosing-pump-md-4.4-mqtt-home-assistant';
const GITHUB_ISSUES_URL = `${GITHUB_URL}/issues`;

function buildOrigin(): MqttOriginConfig {
  return {
    name: 'Jebao MQTT Bridge',
    sw: PACKAGE_VERSION,
    support_url: GITHUB_ISSUES_URL,
  };
}

function buildDevice(config: BridgeConfig): MqttDeviceConfig {
  return {
    identifiers: [`jebao_md44_${config.deviceId}`],
    name: 'Jebao MD 4.4',
    manufacturer: 'Jebao',
    model: 'MD 4.4',
    sw_version: PACKAGE_VERSION,
    configuration_url: `http://${config.deviceIp}`,
    suggested_area: 'Aquarium',
  };
}

function buildAvailability(config: BridgeConfig): MqttAvailabilityConfig {
  return {
    topic: `jebao_md44/${config.deviceId}/availability`,
    payload_available: 'online',
    payload_not_available: 'offline',
  };
}

function buildBaseTopic(config: BridgeConfig, objectId: string): string {
  return `jebao_md44/${config.deviceId}/${objectId}`;
}

export function generateMasterSwitchConfig(config: BridgeConfig): SwitchEntityConfig {
  const objectId = 'master';
  const baseTopic = buildBaseTopic(config, objectId);
  return {
    origin: buildOrigin(),
    device: buildDevice(config),
    availability: buildAvailability(config),
    has_entity_name: true,
    unique_id: `jebao_md44_${config.deviceId}_${objectId}`,
    object_id: objectId,
    name: 'Master',
    state_topic: `${baseTopic}/state`,
    command_topic: `${baseTopic}/set`,
    payload_on: 'ON',
    payload_off: 'OFF',
    state_on: 'ON',
    state_off: 'OFF',
    optimistic: false,
    retain: true,
  };
}

export function generatePump1SwitchConfig(config: BridgeConfig): SwitchEntityConfig {
  const objectId = 'pump1';
  const baseTopic = buildBaseTopic(config, objectId);
  return {
    origin: buildOrigin(),
    device: buildDevice(config),
    availability: buildAvailability(config),
    has_entity_name: true,
    unique_id: `jebao_md44_${config.deviceId}_${objectId}`,
    object_id: objectId,
    name: 'Pump 1',
    state_topic: `${baseTopic}/state`,
    command_topic: `${baseTopic}/set`,
    payload_on: 'ON',
    payload_off: 'OFF',
    state_on: 'ON',
    state_off: 'OFF',
    optimistic: false,
    retain: true,
  };
}

export function generatePump2SwitchConfig(config: BridgeConfig): SwitchEntityConfig {
  const objectId = 'pump2';
  const baseTopic = buildBaseTopic(config, objectId);
  return {
    origin: buildOrigin(),
    device: buildDevice(config),
    availability: buildAvailability(config),
    has_entity_name: true,
    unique_id: `jebao_md44_${config.deviceId}_${objectId}`,
    object_id: objectId,
    name: 'Pump 2',
    state_topic: `${baseTopic}/state`,
    command_topic: `${baseTopic}/set`,
    payload_on: 'ON',
    payload_off: 'OFF',
    state_on: 'ON',
    state_off: 'OFF',
    optimistic: false,
    retain: true,
  };
}

export function generatePump3SwitchConfig(config: BridgeConfig): SwitchEntityConfig {
  const objectId = 'pump3';
  const baseTopic = buildBaseTopic(config, objectId);
  return {
    origin: buildOrigin(),
    device: buildDevice(config),
    availability: buildAvailability(config),
    has_entity_name: true,
    unique_id: `jebao_md44_${config.deviceId}_${objectId}`,
    object_id: objectId,
    name: 'Pump 3',
    state_topic: `${baseTopic}/state`,
    command_topic: `${baseTopic}/set`,
    payload_on: 'ON',
    payload_off: 'OFF',
    state_on: 'ON',
    state_off: 'OFF',
    optimistic: false,
    retain: true,
  };
}

export function generatePump4SwitchConfig(config: BridgeConfig): SwitchEntityConfig {
  const objectId = 'pump4';
  const baseTopic = buildBaseTopic(config, objectId);
  return {
    origin: buildOrigin(),
    device: buildDevice(config),
    availability: buildAvailability(config),
    has_entity_name: true,
    unique_id: `jebao_md44_${config.deviceId}_${objectId}`,
    object_id: objectId,
    name: 'Pump 4',
    state_topic: `${baseTopic}/state`,
    command_topic: `${baseTopic}/set`,
    payload_on: 'ON',
    payload_off: 'OFF',
    state_on: 'ON',
    state_off: 'OFF',
    optimistic: false,
    retain: true,
  };
}

export function generatePump1CronSwitchConfig(config: BridgeConfig): SwitchEntityConfig {
  const objectId = 'pump1_cron';
  const baseTopic = buildBaseTopic(config, objectId);
  return {
    origin: buildOrigin(),
    device: buildDevice(config),
    availability: buildAvailability(config),
    has_entity_name: true,
    unique_id: `jebao_md44_${config.deviceId}_${objectId}`,
    object_id: objectId,
    name: 'Pump 1 Cron',
    state_topic: `${baseTopic}/state`,
    command_topic: `${baseTopic}/set`,
    payload_on: 'ON',
    payload_off: 'OFF',
    state_on: 'ON',
    state_off: 'OFF',
    optimistic: false,
    retain: true,
  };
}

export function generatePump2CronSwitchConfig(config: BridgeConfig): SwitchEntityConfig {
  const objectId = 'pump2_cron';
  const baseTopic = buildBaseTopic(config, objectId);
  return {
    origin: buildOrigin(),
    device: buildDevice(config),
    availability: buildAvailability(config),
    has_entity_name: true,
    unique_id: `jebao_md44_${config.deviceId}_${objectId}`,
    object_id: objectId,
    name: 'Pump 2 Cron',
    state_topic: `${baseTopic}/state`,
    command_topic: `${baseTopic}/set`,
    payload_on: 'ON',
    payload_off: 'OFF',
    state_on: 'ON',
    state_off: 'OFF',
    optimistic: false,
    retain: true,
  };
}

export function generatePump3CronSwitchConfig(config: BridgeConfig): SwitchEntityConfig {
  const objectId = 'pump3_cron';
  const baseTopic = buildBaseTopic(config, objectId);
  return {
    origin: buildOrigin(),
    device: buildDevice(config),
    availability: buildAvailability(config),
    has_entity_name: true,
    unique_id: `jebao_md44_${config.deviceId}_${objectId}`,
    object_id: objectId,
    name: 'Pump 3 Cron',
    state_topic: `${baseTopic}/state`,
    command_topic: `${baseTopic}/set`,
    payload_on: 'ON',
    payload_off: 'OFF',
    state_on: 'ON',
    state_off: 'OFF',
    optimistic: false,
    retain: true,
  };
}

export function generatePump4CronSwitchConfig(config: BridgeConfig): SwitchEntityConfig {
  const objectId = 'pump4_cron';
  const baseTopic = buildBaseTopic(config, objectId);
  return {
    origin: buildOrigin(),
    device: buildDevice(config),
    availability: buildAvailability(config),
    has_entity_name: true,
    unique_id: `jebao_md44_${config.deviceId}_${objectId}`,
    object_id: objectId,
    name: 'Pump 4 Cron',
    state_topic: `${baseTopic}/state`,
    command_topic: `${baseTopic}/set`,
    payload_on: 'ON',
    payload_off: 'OFF',
    state_on: 'ON',
    state_off: 'OFF',
    optimistic: false,
    retain: true,
  };
}

export function generatePump1RepeatDaySensorConfig(config: BridgeConfig): SensorEntityConfig {
  const objectId = 'pump1_repeat_day';
  return {
    origin: buildOrigin(),
    device: buildDevice(config),
    availability: buildAvailability(config),
    has_entity_name: true,
    unique_id: `jebao_md44_${config.deviceId}_${objectId}`,
    object_id: objectId,
    name: 'Pump 1 Repeat Day',
    state_topic: `jebao_md44/${config.deviceId}/state`,
    value_template: '{{ value_json.pump1.repeatDay }}',
    unit_of_measurement: 'days',
    state_class: 'measurement',
    retain: true,
    icon: 'mdi:calendar-repeat',
  };
}

export function generatePump2RepeatDaySensorConfig(config: BridgeConfig): SensorEntityConfig {
  const objectId = 'pump2_repeat_day';
  return {
    origin: buildOrigin(),
    device: buildDevice(config),
    availability: buildAvailability(config),
    has_entity_name: true,
    unique_id: `jebao_md44_${config.deviceId}_${objectId}`,
    object_id: objectId,
    name: 'Pump 2 Repeat Day',
    state_topic: `jebao_md44/${config.deviceId}/state`,
    value_template: '{{ value_json.pump2.repeatDay }}',
    unit_of_measurement: 'days',
    state_class: 'measurement',
    retain: true,
    icon: 'mdi:calendar-repeat',
  };
}

export function generatePump3RepeatDaySensorConfig(config: BridgeConfig): SensorEntityConfig {
  const objectId = 'pump3_repeat_day';
  return {
    origin: buildOrigin(),
    device: buildDevice(config),
    availability: buildAvailability(config),
    has_entity_name: true,
    unique_id: `jebao_md44_${config.deviceId}_${objectId}`,
    object_id: objectId,
    name: 'Pump 3 Repeat Day',
    state_topic: `jebao_md44/${config.deviceId}/state`,
    value_template: '{{ value_json.pump3.repeatDay }}',
    unit_of_measurement: 'days',
    state_class: 'measurement',
    retain: true,
    icon: 'mdi:calendar-repeat',
  };
}

export function generatePump4RepeatDaySensorConfig(config: BridgeConfig): SensorEntityConfig {
  const objectId = 'pump4_repeat_day';
  return {
    origin: buildOrigin(),
    device: buildDevice(config),
    availability: buildAvailability(config),
    has_entity_name: true,
    unique_id: `jebao_md44_${config.deviceId}_${objectId}`,
    object_id: objectId,
    name: 'Pump 4 Repeat Day',
    state_topic: `jebao_md44/${config.deviceId}/state`,
    value_template: '{{ value_json.pump4.repeatDay }}',
    unit_of_measurement: 'days',
    state_class: 'measurement',
    retain: true,
    icon: 'mdi:calendar-repeat',
  };
}

export function generateConnectedBinarySensorConfig(
  config: BridgeConfig,
): BinarySensorEntityConfig {
  const objectId = 'connected';
  const baseTopic = buildBaseTopic(config, objectId);
  return {
    origin: buildOrigin(),
    device: buildDevice(config),
    availability: buildAvailability(config),
    has_entity_name: true,
    unique_id: `jebao_md44_${config.deviceId}_${objectId}`,
    object_id: objectId,
    name: 'Connected',
    state_topic: `${baseTopic}/state`,
    payload_on: 'ON',
    payload_off: 'OFF',
    device_class: 'connectivity',
    retain: true,
  };
}
