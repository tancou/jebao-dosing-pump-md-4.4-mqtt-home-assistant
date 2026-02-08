/**
 * Type declarations for jebao-dosing-pump-md-4.4 library
 * This module provides type definitions for the CommonJS library
 */

declare module 'jebao-dosing-pump-md-4.4' {
  import { EventEmitter } from 'events';

  /**
   * Options for JebaoDevice configuration
   */
  interface JebaoDeviceOptions {
    ip?: string;
    port?: number;
    devicePasscode?: string | Buffer;
    autoReconnect?: boolean;
    reconnectDelay?: number;
    responseTimeout?: number;
    pingInterval?: number;
  }

  /**
   * Schedule for pump cron operation
   */
  interface PumpSchedule {
    hour: number;
    minute: number;
    quantity: number;
  }

  /**
   * Cron configuration for pump scheduling
   */
  interface PumpCronConfig {
    day_interval: number;
    schedules: PumpSchedule[];
  }

  /**
   * State of individual pump channel
   */
  interface PumpState {
    active: boolean;
    repeatDay: number;
    cron: boolean;
    configDays: PumpCronConfig;
  }

  /**
   * Complete pump data structure returned by device
   */
  interface JebaoPumpData {
    active: boolean;
    pump1: PumpState;
    pump2: PumpState;
    pump3: PumpState;
    pump4: PumpState;
  }

  /**
   * Main class for communicating with Jebao device via TCP
   */
  class JebaoDevice extends EventEmitter {
    /**
     * Creates a new JebaoDevice instance
     * @param ip IP address of the device
     * @param options Configuration options
     */
    constructor(ip: string, options?: JebaoDeviceOptions);

    /**
     * Creates a new JebaoDevice instance with combined options
     * @param options Configuration options including ip field
     */
    constructor(options: JebaoDeviceOptions & { ip: string });

    /**
     * Establishes TCP connection to the device
     * @returns Promise resolves to true when connected successfully
     * @emits connected
     * @emits error
     */
    connect(): Promise<boolean>;

    /**
     * Authenticates with the device using passcode
     * @param passcode Optional passcode, will be retrieved from device if not provided
     * @returns Promise resolves to true on successful authentication
     */
    login(passcode?: string | Buffer): Promise<boolean>;

    /**
     * Retrieves current device data and registers for automatic updates
     * @returns Promise resolves with complete pump data structure
     * @emits data
     */
    retrieveData(): Promise<JebaoPumpData>;

    /**
     * Sends an action command to the device
     * @param actionBuffer Pre-constructed command buffer from JebaoActions
     * @returns Promise resolves with confirmation message
     */
    sendAction(actionBuffer: Buffer): Promise<{ message: string }>;

    /**
     * Closes connection to device with optional reconnect
     * @param reconnect Whether to allow automatic reconnection
     * @returns Promise resolves to true when connection is closed
     */
    close(reconnect: boolean): Promise<boolean>;

    /**
     * Destroys device connection without reconnection
     * @returns Promise resolves to true when connection is destroyed
     */
    destroy(): Promise<boolean>;

    /**
     * Gets current connection status
     * @returns true if connected, false otherwise
     */
    isConnected(): boolean;

    /**
     * Emitted when TCP connection is established
     * @event connected
     */
    on(event: 'connected', listener: () => void): this;

    /**
     * Emitted when connection is lost
     * @event disconnected
     */
    on(event: 'disconnected', listener: () => void): this;

    /**
     * Emitted when pump data is received or updated
     * @event data
     */
    on(event: 'data', listener: (data: JebaoPumpData) => void): this;

    /**
     * Emitted when command is sent successfully
     * @event sent
     */
    on(event: 'sent', listener: (result: { message: string }) => void): this;

    /**
     * Emitted on connection errors
     * @event error
     */
    on(
      event: 'error',
      listener: (error: Error | string, buffer?: Buffer) => void
    ): this;

    on(event: string, listener: (...args: any[]) => void): this;
  }

  /**
   * Device discovery helper for finding Jebao devices on local network
   */
  class JebaoDiscovery extends EventEmitter {
    /**
     * Creates a new JebaoDiscovery instance
     * @param options Configuration options
     */
    constructor(options?: { listenAddress?: string });

    /**
     * Discovers devices on the local network
     * @returns Promise resolves to true when discovery completes
     */
    discover(): Promise<boolean>;

    /**
     * Stops device discovery
     * @returns Promise resolves to true when stopped
     */
    stop(): Promise<boolean>;
  }

  /**
   * Predefined action commands for controlling the pump
   * All values are frozen to prevent modification
   */
  const JebaoActions: Readonly<{
    pump_enable: Buffer;
    pump_disable: Buffer;
    pump1_start: Buffer;
    pump1_stop: Buffer;
    pump2_start: Buffer;
    pump2_stop: Buffer;
    pump3_start: Buffer;
    pump3_stop: Buffer;
    pump4_start: Buffer;
    pump4_stop: Buffer;
    pump1_cron_enable: Buffer;
    pump1_cron_disable: Buffer;
    pump2_cron_enable: Buffer;
    pump2_cron_disable: Buffer;
    pump3_cron_enable: Buffer;
    pump3_cron_disable: Buffer;
    pump4_cron_enable: Buffer;
    pump4_cron_disable: Buffer;
  }>;

  export { JebaoDevice, JebaoDiscovery, JebaoActions };
  export type {
    JebaoDeviceOptions,
    JebaoPumpData,
    PumpState,
    PumpSchedule,
    PumpCronConfig,
  };
}
