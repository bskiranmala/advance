/**
 * SNMP Performance Monitoring System Configuration
 * Configure SNMP settings, OIDs, thresholds, and polling intervals
 */

module.exports = {
  // SNMP Configuration
  snmp: {
    version: 'v2c',           // SNMP version: v1, v2c, or v3
    community: 'public',       // SNMP community string (default: public)
    port: 161,                 // SNMP port (default: 161)
    timeout: 5000,             // Request timeout in milliseconds
    retries: 1,                // Number of retries for failed requests
    pollInterval: 5000         // Polling interval in milliseconds (5 seconds)
  },

  // SNMP OIDs for different metrics
  oids: {
    // System Information
    sysDescr: '1.3.6.1.2.1.1.1.0',
    sysUpTime: '1.3.6.1.2.1.1.3.0',
    sysName: '1.3.6.1.2.1.1.5.0',

    // CPU Metrics (NET-SNMP MIB)
    cpuIdle: '1.3.6.1.4.1.2021.11.11.0',        // ssCpuIdle
    cpuUser: '1.3.6.1.4.1.2021.11.9.0',         // ssCpuUser
    cpuSystem: '1.3.6.1.4.1.2021.11.10.0',      // ssCpuSystem
    cpuRawIdle: '1.3.6.1.4.1.2021.11.53.0',     // ssCpuRawIdle
    cpuRawUser: '1.3.6.1.4.1.2021.11.50.0',     // ssCpuRawUser
    cpuRawSystem: '1.3.6.1.4.1.2021.11.52.0',   // ssCpuRawSystem

    // Memory Metrics (NET-SNMP MIB)
    memTotalReal: '1.3.6.1.4.1.2021.4.5.0',     // memTotalReal (KB)
    memAvailReal: '1.3.6.1.4.1.2021.4.6.0',     // memAvailReal (KB)
    memTotalFree: '1.3.6.1.4.1.2021.4.11.0',    // memTotalFree (KB)
    memBuffer: '1.3.6.1.4.1.2021.4.14.0',       // memBuffer (KB)
    memCached: '1.3.6.1.4.1.2021.4.15.0',       // memCached (KB)

    // Disk/Storage Metrics (NET-SNMP MIB)
    dskPath: '1.3.6.1.4.1.2021.9.1.2',          // dskPath (table)
    dskTotal: '1.3.6.1.4.1.2021.9.1.6',         // dskTotal (KB)
    dskAvail: '1.3.6.1.4.1.2021.9.1.7',         // dskAvail (KB)
    dskUsed: '1.3.6.1.4.1.2021.9.1.8',          // dskUsed (KB)
    dskPercent: '1.3.6.1.4.1.2021.9.1.9',       // dskPercent (%)
    dskPercentNode: '1.3.6.1.4.1.2021.9.1.10',  // dskPercentNode (%)

    // Network Interface Metrics (IF-MIB)
    ifNumber: '1.3.6.1.2.1.2.1.0',              // Number of interfaces
    ifDescr: '1.3.6.1.2.1.2.2.1.2',             // Interface description (table)
    ifType: '1.3.6.1.2.1.2.2.1.3',              // Interface type (table)
    ifSpeed: '1.3.6.1.2.1.2.2.1.5',             // Interface speed (table)
    ifInOctets: '1.3.6.1.2.1.2.2.1.10',         // Bytes received (table)
    ifOutOctets: '1.3.6.1.2.1.2.2.1.16',        // Bytes sent (table)
    ifOperStatus: '1.3.6.1.2.1.2.2.1.8',        // Operational status (table)

    // Load Average (NET-SNMP MIB)
    loadAvg1min: '1.3.6.1.4.1.2021.10.1.3.1',   // 1-minute load average
    loadAvg5min: '1.3.6.1.4.1.2021.10.1.3.2',   // 5-minute load average
    loadAvg15min: '1.3.6.1.4.1.2021.10.1.3.3',  // 15-minute load average

    // Battery/UPS Metrics (UPS-MIB) - Optional
    upsBatteryStatus: '1.3.6.1.2.1.33.1.2.1.0',
    upsSecondsOnBattery: '1.3.6.1.2.1.33.1.2.2.0',
    upsBatteryVoltage: '1.3.6.1.2.1.33.1.2.5.0',
    upsBatteryCapacity: '1.3.6.1.2.1.33.1.2.4.0'
  },

  // Alert Thresholds
  thresholds: {
    cpu: {
      warning: 70,    // CPU usage warning threshold (%)
      critical: 85    // CPU usage critical threshold (%)
    },
    memory: {
      warning: 75,    // Memory usage warning threshold (%)
      critical: 90    // Memory usage critical threshold (%)
    },
    disk: {
      warning: 80,    // Disk usage warning threshold (%)
      critical: 95    // Disk usage critical threshold (%)
    },
    network: {
      warning: 80,    // Network utilization warning threshold (%)
      critical: 95    // Network utilization critical threshold (%)
    },
    battery: {
      warning: 30,    // Battery capacity warning threshold (%)
      critical: 15    // Battery capacity critical threshold (%)
    }
  },

  // Data Retention Settings
  dataRetention: {
    maxDataPoints: 100,        // Maximum data points to keep per metric
    historyDuration: 3600000   // History duration in milliseconds (1 hour)
  },

  // Server Configuration
  server: {
    port: 3000,                // Web server port
    host: '0.0.0.0'           // Web server host
  },

  // Default Devices (can be modified via UI)
  defaultDevices: [
    {
      id: 'localhost',
      name: 'Local System',
      host: '127.0.0.1',
      enabled: true,
      description: 'Local monitoring agent'
    }
  ],

  // Alert Configuration
  alerts: {
    enabled: true,
    soundEnabled: true,
    persistAlerts: true,
    maxAlertHistory: 50
  },

  // Export Configuration
  export: {
    formats: ['json', 'csv'],
    includeTimestamp: true
  }
};
