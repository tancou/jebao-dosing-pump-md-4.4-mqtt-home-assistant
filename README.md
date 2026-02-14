![Logo](https://raw.githubusercontent.com/tancou/jebao-dosing-pump-md-4.4-express/main/dosing-pump-jebao-md-44.png)

# Jebao MD 4.4 MQTT Bridge for Home Assistant

MQTT bridge that exposes a [Jebao MD 4.4 dosing pump](https://github.com/tancou/jebao-dosing-pump-md-4.4) as an auto-discoverable device in Home Assistant via MQTT Discovery protocol.

## Features

- **14 Auto-Discovered Entities**: 9 switches (master + 4 pumps + 4 cron schedulers), 4 sensors (repeat day intervals), 1 binary sensor (connectivity)
- **MQTT Discovery**: Zero manual configuration in Home Assistant
- **Last Will Testament (LWT)**: Automatic availability tracking
- **Graceful Shutdown**: Proper cleanup on SIGTERM/SIGINT
- **Structured Logging**: JSON logs with configurable level (pino)
- **Action Queue**: Prevents command coalescence bug in Jebao library
- **Docker Support**: Multi-stage build with minimal production image (~115MB)

## Prerequisites

- **Node.js 25+** (if running without Docker)
- **MQTT Broker** (Mosquitto, etc.) accessible on your network
- **Jebao MD 4.4 Dosing Pump** on the same local network with a known IP address
- **Home Assistant** with MQTT integration configured

## Quick Start (Docker - Recommended)

1. Clone the repository:
   ```bash
   git clone https://github.com/tancou/jebao-dosing-pump-md-4.4-mqtt-home-assistant.git
   cd jebao-dosing-pump-md-4.4-mqtt-home-assistant
   ```

2. Copy the environment template and edit it:
   ```bash
   cp .env.example .env
   nano .env  # Or use your favorite editor
   ```

3. Set the required environment variables in `.env`:
   ```env
   DEVICE_IP=192.168.1.100          # IP address of your Jebao pump
   MQTT_BROKER_URL=mqtt://localhost:1883   # Your MQTT broker URL
   ```

4. Start the bridge:
   ```bash
   docker compose up -d
   ```

5. Check logs:
   ```bash
   docker compose logs -f
   ```

The bridge will automatically connect to your pump and publish discovery messages to Home Assistant. Within seconds, 14 new entities should appear in your MQTT integration.

## Quick Start (Without Docker)

1. Clone and install:
   ```bash
   git clone https://github.com/tancou/jebao-dosing-pump-md-4.4-mqtt-home-assistant.git
   cd jebao-dosing-pump-md-4.4-mqtt-home-assistant
   npm install
   npm run build
   ```

2. Set environment variables:
   ```bash
   export DEVICE_IP=192.168.1.100
   export MQTT_BROKER_URL=mqtt://localhost:1883
   ```

3. Start the bridge:
   ```bash
   npm start
   ```

## Configuration

All configuration is done via environment variables:

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DEVICE_IP` | ✅ | - | IP address of the Jebao MD 4.4 pump on your local network |
| `MQTT_BROKER_URL` | ✅ | - | MQTT broker URL (must start with `mqtt://` or `mqtts://`) |
| `MQTT_USERNAME` | ❌ | - | MQTT broker username (if authentication is enabled) |
| `MQTT_PASSWORD` | ❌ | - | MQTT broker password (if authentication is enabled) |
| `DEVICE_ID` | ❌ | `jebao_md44` | Unique identifier for the device (useful if you have multiple pumps) |
| `DISCOVERY_PREFIX` | ❌ | `homeassistant` | MQTT Discovery prefix used by Home Assistant |
| `POLL_INTERVAL` | ❌ | `30000` | State polling interval in milliseconds (minimum: 5000) |
| `LOG_LEVEL` | ❌ | `info` | Log level: `trace`, `debug`, `info`, `warn`, `error`, `fatal` |

## Home Assistant Entities

Once the bridge connects, Home Assistant will auto-discover 14 entities:

### Switches (9)

| Entity ID | Name | Description |
|-----------|------|-------------|
| `switch.jebao_md_4_4_master` | Master | Enable/disable the entire pump system |
| `switch.jebao_md_4_4_pump_1` | Pump 1 | Start/stop pump 1 manually |
| `switch.jebao_md_4_4_pump_2` | Pump 2 | Start/stop pump 2 manually |
| `switch.jebao_md_4_4_pump_3` | Pump 3 | Start/stop pump 3 manually |
| `switch.jebao_md_4_4_pump_4` | Pump 4 | Start/stop pump 4 manually |
| `switch.jebao_md_4_4_pump_1_cron` | Pump 1 Cron | Enable/disable scheduled dosing for pump 1 |
| `switch.jebao_md_4_4_pump_2_cron` | Pump 2 Cron | Enable/disable scheduled dosing for pump 2 |
| `switch.jebao_md_4_4_pump_3_cron` | Pump 3 Cron | Enable/disable scheduled dosing for pump 3 |
| `switch.jebao_md_4_4_pump_4_cron` | Pump 4 Cron | Enable/disable scheduled dosing for pump 4 |

### Sensors (4)

| Entity ID | Name | Unit | Description |
|-----------|------|------|-------------|
| `sensor.jebao_md_4_4_pump_1_repeat_day` | Pump 1 Repeat Day | days | Dosing interval for pump 1 |
| `sensor.jebao_md_4_4_pump_2_repeat_day` | Pump 2 Repeat Day | days | Dosing interval for pump 2 |
| `sensor.jebao_md_4_4_pump_3_repeat_day` | Pump 3 Repeat Day | days | Dosing interval for pump 3 |
| `sensor.jebao_md_4_4_pump_4_repeat_day` | Pump 4 Repeat Day | days | Dosing interval for pump 4 |

### Binary Sensors (1)

| Entity ID | Name | Device Class | Description |
|-----------|------|--------------|-------------|
| `binary_sensor.jebao_md_4_4_connected` | Connected | connectivity | TCP connection status to the pump |

## MQTT Topics Reference

All topics use the pattern `jebao_md44/<DEVICE_ID>/<entity>/<topic_type>`.

### State Topics (Published by Bridge)

| Topic | Payload | Description |
|-------|---------|-------------|
| `jebao_md44/<DEVICE_ID>/availability` | `online` / `offline` | Bridge availability (LWT) |
| `jebao_md44/<DEVICE_ID>/master/state` | `ON` / `OFF` | Master pump state |
| `jebao_md44/<DEVICE_ID>/pump1/state` | `ON` / `OFF` | Pump 1 state |
| `jebao_md44/<DEVICE_ID>/pump1_cron/state` | `ON` / `OFF` | Pump 1 cron state |
| `jebao_md44/<DEVICE_ID>/state` | JSON | Full pump state (for sensors) |
| `jebao_md44/<DEVICE_ID>/connected/state` | `ON` / `OFF` | TCP connection state |

### Command Topics (Subscribed by Bridge)

| Topic | Payload | Description |
|-------|---------|-------------|
| `jebao_md44/<DEVICE_ID>/master/set` | `ON` / `OFF` | Enable/disable master pump |
| `jebao_md44/<DEVICE_ID>/pump1/set` | `ON` / `OFF` | Start/stop pump 1 |
| `jebao_md44/<DEVICE_ID>/pump1_cron/set` | `ON` / `OFF` | Enable/disable pump 1 cron |
| *(and so on for pumps 2-4)* | | |

## Development

### Prerequisites

- Node.js 25+
- npm or yarn

### Commands

```bash
# Install dependencies
npm install

# Run in development mode with hot reload
npm run dev

# Build TypeScript to dist/
npm run build

# Run tests
npm test

# Lint code
npm run lint

# Auto-fix lint issues
npm run lint:fix

# Run production build
npm start
```

### Project Structure

```
src/
  ├── index.ts              # Entry point with signal handlers
  ├── bridge.ts             # Core MQTT <-> Jebao orchestrator
  ├── config.ts             # Environment variable loading
  ├── mqtt-discovery.ts     # MQTT Discovery payload generators
  ├── types/
  │   ├── jebao.d.ts       # Type declarations for Jebao library
  │   └── index.ts          # Bridge-specific types
  └── __tests__/            # Unit tests (node:test)
```

## Troubleshooting

### Entities show "Unavailable" in Home Assistant

**Causes:**
- Bridge is not running (`docker compose ps` to check)
- MQTT broker is unreachable
- Pump IP address is wrong or pump is offline

**Solutions:**
1. Check bridge logs: `docker compose logs -f`
2. Verify MQTT broker is accessible: `mosquitto_sub -h <broker> -t '#'`
3. Ping the pump: `ping <DEVICE_IP>`
4. Check Home Assistant MQTT integration status

### "Only one TCP connection allowed" error

**Cause:** The Jebao pump only accepts a single TCP connection at a time.

**Solution:** Close the Jebao mobile app before starting the bridge. The pump cannot be controlled by both simultaneously.

### Commands don't work / pump doesn't respond

**Causes:**
- Pump is disconnected (check `binary_sensor.jebao_md_4_4_connected`)
- Command was sent while pump was offline (commands are not queued)

**Solutions:**
1. Wait for pump to reconnect (auto-reconnect is enabled with 10s delay)
2. Check `binary_sensor.jebao_md_4_4_connected` is `ON`
3. Resend the command after reconnection

### Enable debug logging

Set `LOG_LEVEL=debug` in your `.env` file or environment:

```bash
# Docker
echo "LOG_LEVEL=debug" >> .env
docker compose up -d

# Non-Docker
export LOG_LEVEL=debug
npm start
```

Debug logs show:
- All MQTT messages received
- All commands sent to pump
- State updates
- Connection events

## License

MIT - See [LICENSE](LICENSE) file for details.

## Credits

This project uses the [jebao-dosing-pump-md-4.4](https://github.com/tancou/jebao-dosing-pump-md-4.4) library for local communication with the pump hardware.

Built with ❤️ for the aquarium automation community.
