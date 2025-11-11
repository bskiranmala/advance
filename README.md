# 🚀 Real-Time Performance Monitoring and Analysis System using SNMP

A comprehensive, real-time performance monitoring system that uses SNMP (Simple Network Management Protocol) to monitor multiple systems simultaneously. Track CPU, Memory, Disk, Network, and Battery metrics with beautiful visualizations and intelligent alerting.

![SNMP Monitoring Dashboard](https://img.shields.io/badge/Status-Production%20Ready-success)
![Node.js](https://img.shields.io/badge/Node.js-22.x-green)
![License](https://img.shields.io/badge/License-ISC-blue)

## ✨ Features

### 🎯 Core Functionality
- **Real-Time Monitoring**: Live metrics updated every 5 seconds
- **Multi-Device Support**: Monitor multiple systems from a single dashboard
- **SNMP Protocol**: Industry-standard network management protocol
- **WebSocket Communication**: Real-time data streaming with Socket.IO
- **Interactive Charts**: Beautiful visualizations using Chart.js

### 📊 Monitored Metrics
- **CPU Usage**: User, System, and Idle percentages
- **Memory Usage**: Total, Used, Available, Buffer, and Cached memory
- **Disk Usage**: Storage utilization and available space
- **Network Traffic**: Incoming/Outgoing bytes per second
- **Battery Status**: Capacity monitoring (if available)
- **System Information**: Hostname, uptime, and system description

### 🔔 Alerting System
- **Configurable Thresholds**: Warning and Critical levels for each metric
- **Real-Time Notifications**: Instant alerts when thresholds are exceeded
- **Alert History**: Track all alerts with timestamps
- **Visual Indicators**: Color-coded metrics (Green/Yellow/Red)
- **Sound Alerts**: Optional audio notifications

### 💾 Data Management
- **Historical Data**: Store up to 100 data points per metric
- **Export Functionality**: Export data in JSON or CSV format
- **In-Memory Storage**: Fast data access with configurable retention
- **Data Visualization**: Interactive time-series charts

### 🎨 User Interface
- **Modern Design**: Dark theme with gradient backgrounds
- **Responsive Layout**: Works on desktop, tablet, and mobile
- **Real-Time Updates**: Live metrics without page refresh
- **Device Management**: Add/Remove devices through UI
- **Connection Status**: Visual indicator of server connectivity

---

## 📋 Table of Contents

1. [Prerequisites](#prerequisites)
2. [Installation](#installation)
3. [SNMP Agent Setup](#snmp-agent-setup)
4. [Configuration](#configuration)
5. [Running the Application](#running-the-application)
6. [Usage Guide](#usage-guide)
7. [API Documentation](#api-documentation)
8. [Troubleshooting](#troubleshooting)
9. [Architecture](#architecture)
10. [Contributing](#contributing)

---

## 🔧 Prerequisites

### System Requirements
- **Node.js**: Version 18.x or higher (22.x recommended)
- **npm**: Version 8.x or higher
- **Operating System**: Linux, macOS, or Windows
- **Network**: TCP/IP connectivity between manager and agents

### SNMP Requirements
- **SNMP Agent**: Must be installed and running on target systems
- **SNMP Version**: v1, v2c, or v3 supported (v2c recommended)
- **Community String**: Default is "public" (configurable)
- **Ports**: UDP 161 (SNMP), UDP 162 (SNMP Trap)
- **Firewall**: Allow SNMP traffic between systems

---

## 📦 Installation

### 1. Clone the Repository
```bash
git clone <repository-url>
cd snmp-performance-monitoring-system
```

### 2. Install Dependencies
```bash
npm install
```

This will install:
- `express`: Web server framework
- `socket.io`: Real-time WebSocket communication
- `net-snmp`: SNMP protocol implementation
- `chart.js`: Data visualization library

### 3. Verify Installation
```bash
npm list
```

---

## 🖥️ SNMP Agent Setup

The SNMP agent must be installed and configured on each system you want to monitor.

### Linux (Ubuntu/Debian)

#### Install SNMP Daemon
```bash
sudo apt-get update
sudo apt-get install snmpd snmp
```

#### Configure SNMP Agent
Edit the SNMP configuration file:
```bash
sudo nano /etc/snmp/snmpd.conf
```

Add or modify these lines:
```conf
# Listen on all interfaces
agentAddress udp:161

# Community string (change 'public' to your preferred string)
rocommunity public default

# System information
syslocation "Your Location"
syscontact "admin@example.com"

# Enable full MIB access
view systemview included .1

# Load average monitoring
load 12 10 5

# Disk monitoring (adjust paths as needed)
disk / 10%
disk /home 10%

# Process monitoring
proc sshd
proc cron
```

#### Restart SNMP Service
```bash
sudo systemctl restart snmpd
sudo systemctl enable snmpd
```

#### Verify SNMP is Running
```bash
sudo systemctl status snmpd
```

#### Test SNMP Locally
```bash
snmpwalk -v2c -c public localhost system
```

### Linux (CentOS/RHEL/Fedora)

#### Install SNMP Daemon
```bash
sudo dnf install net-snmp net-snmp-utils
```

#### Configure SNMP Agent
```bash
sudo nano /etc/snmp/snmpd.conf
```

Use the same configuration as Ubuntu/Debian above.

#### Start and Enable Service
```bash
sudo systemctl start snmpd
sudo systemctl enable snmpd
```

#### Configure Firewall
```bash
sudo firewall-cmd --permanent --add-port=161/udp
sudo firewall-cmd --reload
```

### macOS

#### Install SNMP via Homebrew
```bash
brew install net-snmp
```

#### Configure SNMP
```bash
sudo nano /usr/local/etc/snmp/snmpd.conf
```

Use the same configuration as Linux.

#### Start SNMP Service
```bash
sudo snmpd -f -Lo -C -c /usr/local/etc/snmp/snmpd.conf
```

### Windows

#### Enable SNMP Service
1. Open **Control Panel** → **Programs** → **Turn Windows features on or off**
2. Enable **Simple Network Management Protocol (SNMP)**
3. Click **OK** and wait for installation

#### Configure SNMP Service
1. Open **Services** (services.msc)
2. Find **SNMP Service** and double-click
3. Go to **Security** tab
4. Add community name: `public` with **READ ONLY** rights
5. Under **Accept SNMP packets from these hosts**, add the IP of your monitoring server
6. Click **Apply** and restart the service

### Testing SNMP Connection

From the monitoring server, test connectivity to the agent:

```bash
# Test system information
snmpget -v2c -c public <target-ip> 1.3.6.1.2.1.1.1.0

# Test CPU usage
snmpget -v2c -c public <target-ip> 1.3.6.1.4.1.2021.11.11.0

# Walk through all available OIDs
snmpwalk -v2c -c public <target-ip> .1
```

Replace `<target-ip>` with the IP address of the system you want to monitor.

---

## ⚙️ Configuration

### Main Configuration File: `config.js`

#### SNMP Settings
```javascript
snmp: {
  version: 'v2c',           // SNMP version
  community: 'public',       // Community string
  port: 161,                 // SNMP port
  timeout: 5000,             // Request timeout (ms)
  retries: 1,                // Number of retries
  pollInterval: 5000         // Polling interval (ms)
}
```

#### Alert Thresholds
```javascript
thresholds: {
  cpu: {
    warning: 70,    // CPU warning at 70%
    critical: 85    // CPU critical at 85%
  },
  memory: {
    warning: 75,    // Memory warning at 75%
    critical: 90    // Memory critical at 90%
  },
  disk: {
    warning: 80,    // Disk warning at 80%
    critical: 95    // Disk critical at 95%
  }
}
```

#### Server Settings
```javascript
server: {
  port: 3000,                // Web server port
  host: '0.0.0.0'           // Listen on all interfaces
}
```

#### Default Devices
```javascript
defaultDevices: [
  {
    id: 'localhost',
    name: 'Local System',
    host: '127.0.0.1',
    enabled: true
  }
]
```

### Environment Variables (Optional)

Create a `.env` file for sensitive configuration:
```env
SNMP_COMMUNITY=your_secret_community
SERVER_PORT=3000
POLL_INTERVAL=5000
```

---

## 🚀 Running the Application

### Development Mode
```bash
npm start
```

### Production Mode
```bash
NODE_ENV=production npm start
```

### Using PM2 (Recommended for Production)
```bash
# Install PM2 globally
npm install -g pm2

# Start application
pm2 start server.js --name snmp-monitor

# View logs
pm2 logs snmp-monitor

# Monitor
pm2 monit

# Auto-start on system boot
pm2 startup
pm2 save
```

### Access the Dashboard
Open your web browser and navigate to:
```
http://localhost:3000
```

Or from another machine:
```
http://<server-ip>:3000
```

---

## 📖 Usage Guide

### Adding a New Device

1. Click the **"➕ Add Device"** button
2. Fill in the device information:
   - **Device ID**: Unique identifier (e.g., `server-01`)
   - **Device Name**: Friendly name (e.g., `Production Server`)
   - **IP Address**: Target system IP (e.g., `192.168.1.100`)
   - **Community String**: SNMP community (default: `public`)
3. Click **"Add Device"**
4. The device will appear in the dashboard and start monitoring

### Viewing Metrics

Each device card displays:
- **Real-time values**: Current CPU, Memory, Disk, Network usage
- **Historical charts**: Time-series graphs for each metric
- **Status indicator**: Online/Offline/Error status
- **System information**: Hostname and uptime

### Managing Alerts

1. Click **"🔔 View Alerts"** to see alert history
2. Alerts are color-coded:
   - **Yellow**: Warning threshold exceeded
   - **Red**: Critical threshold exceeded
3. Click **"🗑️ Clear Alerts"** to clear alert history

### Exporting Data

1. Click **"📥 Export Data"**
2. Select the device to export
3. Choose format (JSON or CSV)
4. Click **"Export"** to download

### Removing a Device

1. Click the **🗑️** icon on the device card
2. Confirm the removal
3. The device will be removed from monitoring

---

## 🔌 API Documentation

### REST API Endpoints

#### Get All Devices
```http
GET /api/devices
```

**Response:**
```json
{
  "success": true,
  "devices": [
    {
      "id": "localhost",
      "name": "Local System",
      "host": "127.0.0.1",
      "status": "online",
      "lastUpdate": "2025-11-11T10:30:00.000Z"
    }
  ]
}
```

#### Add Device
```http
POST /api/devices
Content-Type: application/json

{
  "id": "server-01",
  "name": "Production Server",
  "host": "192.168.1.100",
  "community": "public"
}
```

#### Remove Device
```http
DELETE /api/devices/:id
```

#### Get Device Metrics
```http
GET /api/metrics/:deviceId
```

#### Get All Alerts
```http
GET /api/alerts
```

#### Clear Alerts
```http
DELETE /api/alerts
```

#### Export Data
```http
GET /api/export/:deviceId?format=json
GET /api/export/:deviceId?format=csv
```

#### Server Status
```http
GET /api/status
```

### WebSocket Events

#### Client → Server
- `refreshDevice`: Manually refresh a device
- `clearAlerts`: Clear all alerts

#### Server → Client
- `initialData`: Initial configuration and devices
- `metrics`: Real-time metric updates
- `alerts`: New alert notifications
- `clientCount`: Connected client count
- `deviceAdded`: New device added
- `deviceRemoved`: Device removed
- `alertsCleared`: Alerts cleared

---

## 🐛 Troubleshooting

### Common Issues

#### 1. SNMP Connection Timeout
**Problem**: Device shows "error" status or connection timeout

**Solutions**:
- Verify SNMP agent is running: `sudo systemctl status snmpd`
- Check firewall allows UDP port 161
- Test with snmpwalk: `snmpwalk -v2c -c public <ip> system`
- Verify community string matches configuration
- Check network connectivity: `ping <ip>`

#### 2. No Data Displayed
**Problem**: Charts show no data or "--" values

**Solutions**:
- Verify SNMP OIDs are supported: `snmpwalk -v2c -c public <ip> .1.3.6.1.4.1.2021`
- Check SNMP agent configuration includes NET-SNMP MIBs
- Review server logs for errors: `pm2 logs` or check console
- Ensure polling interval is appropriate (not too fast)

#### 3. Permission Denied
**Problem**: SNMP agent returns "No Such Object" or permission errors

**Solutions**:
- Edit `/etc/snmp/snmpd.conf` and add: `view systemview included .1`
- Restart SNMP service: `sudo systemctl restart snmpd`
- Verify community string has read permissions

#### 4. High CPU Usage
**Problem**: Monitoring system uses too much CPU

**Solutions**:
- Increase poll interval in `config.js`: `pollInterval: 10000` (10 seconds)
- Reduce number of monitored devices
- Limit data retention: `maxDataPoints: 50`

#### 5. WebSocket Connection Failed
**Problem**: Dashboard shows "Disconnected from server"

**Solutions**:
- Verify server is running: `pm2 status` or check process
- Check firewall allows port 3000
- Ensure no other service is using port 3000
- Review browser console for errors (F12)

### Debug Mode

Enable detailed logging:
```javascript
// In server.js, add at the top
process.env.DEBUG = 'snmp:*';
```

### Checking Logs

```bash
# PM2 logs
pm2 logs snmp-monitor

# System logs
journalctl -u snmpd -f

# SNMP test
snmpwalk -v2c -c public -d localhost system
```

---

## 🏗️ Architecture

### System Components

```
┌─────────────────────────────────────────────────────────┐
│                    Web Browser (Client)                  │
│  ┌──────────────────────────────────────────────────┐  │
│  │  Dashboard UI (HTML/CSS/JavaScript + Chart.js)   │  │
│  └──────────────────────────────────────────────────┘  │
└─────────────────────┬───────────────────────────────────┘
                      │ WebSocket (Socket.IO)
                      │ HTTP/REST API
┌─────────────────────▼───────────────────────────────────┐
│              Node.js Server (Manager)                    │
│  ┌──────────────────────────────────────────────────┐  │
│  │  Express.js + Socket.IO                          │  │
│  │  - REST API Endpoints                            │  │
│  │  - WebSocket Server                              │  │
│  │  - Session Management                            │  │
│  └──────────────────────────────────────────────────┘  │
│  ┌──────────────────────────────────────────────────┐  │
│  │  SNMP Manager (snmp-manager.js)                  │  │
│  │  - Device Management                             │  │
│  │  - Metric Collection                             │  │
│  │  - Alert Processing                              │  │
│  │  - Data Storage                                  │  │
│  └──────────────────────────────────────────────────┘  │
└─────────────────────┬───────────────────────────────────┘
                      │ SNMP Protocol (UDP 161)
        ┌─────────────┼─────────────┬─────────────┐
        │             │             │             │
┌───────▼──────┐ ┌───▼──────┐ ┌───▼──────┐ ┌───▼──────┐
│   Agent 1    │ │ Agent 2  │ │ Agent 3  │ │ Agent N  │
│  (Target PC) │ │(Target PC│ │(Target PC│ │(Target PC│
│              │ │          │ │          │ │          │
│  SNMP Daemon │ │SNMP Daemon│ │SNMP Daemon│ │SNMP Daemon│
│  - CPU       │ │- CPU     │ │- CPU     │ │- CPU     │
│  - Memory    │ │- Memory  │ │- Memory  │ │- Memory  │
│  - Disk      │ │- Disk    │ │- Disk    │ │- Disk    │
│  - Network   │ │- Network │ │- Network │ │- Network │
└──────────────┘ └──────────┘ └──────────┘ └──────────┘
```

### Data Flow

1. **SNMP Manager** polls agents every 5 seconds (configurable)
2. **Agents** respond with metric data via SNMP protocol
3. **Manager** processes data, checks thresholds, generates alerts
4. **Server** broadcasts updates to all connected clients via WebSocket
5. **Dashboard** updates charts and displays in real-time

### File Structure

```
snmp-performance-monitoring-system/
├── server.js              # Main server application
├── snmp-manager.js        # SNMP polling and management
├── config.js              # Configuration settings
├── package.json           # Dependencies and scripts
├── README.md              # This file
└── public/                # Frontend files
    ├── index.html         # Dashboard UI
    ├── dashboard.js       # Client-side JavaScript
    └── styles.css         # Styling
```

---

## 🤝 Contributing

Contributions are welcome! Please follow these guidelines:

1. Fork the repository
2. Create a feature branch: `git checkout -b feature-name`
3. Commit changes: `git commit -am 'Add feature'`
4. Push to branch: `git push origin feature-name`
5. Submit a pull request

---

## 📄 License

ISC License - See LICENSE file for details

---

## 🙏 Acknowledgments

- **net-snmp**: SNMP protocol implementation
- **Socket.IO**: Real-time WebSocket communication
- **Chart.js**: Beautiful data visualization
- **Express.js**: Fast web framework

---

## 📞 Support

For issues, questions, or contributions:
- Open an issue on GitHub
- Contact: admin@example.com

---

## 🎯 Roadmap

### Planned Features
- [ ] SNMP v3 authentication support
- [ ] Email/SMS alert notifications
- [ ] Historical data persistence (SQLite/InfluxDB)
- [ ] Custom dashboard layouts
- [ ] Multi-user authentication
- [ ] Docker containerization
- [ ] Kubernetes deployment support
- [ ] Mobile app (React Native)
- [ ] Advanced analytics and predictions
- [ ] Custom SNMP OID configuration via UI

---

**Built with ❤️ for System Administrators and Network Engineers**
