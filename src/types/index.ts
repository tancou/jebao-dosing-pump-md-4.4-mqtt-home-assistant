/// <reference path="./jebao.d.ts" />

import type {
  JebaoPumpData,
  PumpCronConfig,
  PumpSchedule,
  PumpState,
} from 'jebao-dosing-pump-md-4.4';

export type { JebaoPumpData, PumpCronConfig, PumpSchedule, PumpState };

export interface BridgeConfig {
  deviceIp: string;
  mqttBrokerUrl: string;
  mqttUsername?: string;
  mqttPassword?: string;
  deviceId: string;
  discoveryPrefix: string;
  pollInterval: number;
}

export interface CommandMapping {
  on: Buffer;
  off: Buffer;
}

export interface MqttOriginConfig {
  name: string;
  sw?: string;
  support_url?: string;
}

export interface MqttDeviceConfig {
  identifiers: string[];
  name: string;
  manufacturer?: string;
  model?: string;
  sw_version?: string;
  configuration_url?: string;
  suggested_area?: string;
}

export interface MqttAvailabilityConfig {
  topic: string;
  payload_available?: string;
  payload_not_available?: string;
}

export interface BaseMqttEntityConfig {
  name: string;
  unique_id: string;
  object_id: string;
  has_entity_name: boolean;
  origin: MqttOriginConfig;
  device: MqttDeviceConfig;
  availability: MqttAvailabilityConfig;
}

export interface SwitchEntityConfig extends BaseMqttEntityConfig {
  state_topic: string;
  command_topic: string;
  payload_on: string;
  payload_off: string;
  state_on: string;
  state_off: string;
  optimistic: boolean;
  retain: boolean;
}

export interface SensorEntityConfig extends BaseMqttEntityConfig {
  state_topic: string;
  value_template: string;
  unit_of_measurement: string;
  state_class: string;
  retain: boolean;
  icon?: string;
}

export interface BinarySensorEntityConfig extends BaseMqttEntityConfig {
  state_topic: string;
  payload_on: string;
  payload_off: string;
  device_class: string;
  retain: boolean;
}
