/**
 * SNMP Manager Module
 * Handles SNMP polling, metric collection, and data processing
 */

const snmp = require('net-snmp');
const config = require('./config');

class SNMPManager {
  constructor() {
    this.sessions = new Map();
    this.devices = new Map();
    this.metrics = new Map();
    this.alerts = [];
    this.pollingIntervals = new Map();
    this.previousNetworkStats = new Map();
  }

  /**
   * Add a device to monitor
   */
  addDevice(deviceConfig) {
    const { id, host, name, community = config.snmp.community } = deviceConfig;
    
    if (this.devices.has(id)) {
      throw new Error(`Device ${id} already exists`);
    }

    // Create SNMP session
    const session = snmp.createSession(host, community, {
      port: config.snmp.port,
      retries: config.snmp.retries,
      timeout: config.snmp.timeout,
      version: snmp.Version2c
    });

    this.sessions.set(id, session);
    this.devices.set(id, {
      id,
      host,
      name,
      community,
      enabled: true,
      lastUpdate: null,
      status: 'connecting'
    });

    this.metrics.set(id, {
      cpu: [],
      memory: [],
      disk: [],
      network: [],
      battery: [],
      system: {}
    });

    console.log(`Device added: ${name} (${host})`);
    return { success: true, deviceId: id };
  }

  /**
   * Remove a device from monitoring
   */
  removeDevice(deviceId) {
    if (!this.devices.has(deviceId)) {
      throw new Error(`Device ${deviceId} not found`);
    }

    // Stop polling
    this.stopPolling(deviceId);

    // Close SNMP session
    const session = this.sessions.get(deviceId);
    if (session) {
      session.close();
    }

    this.sessions.delete(deviceId);
    this.devices.delete(deviceId);
    this.metrics.delete(deviceId);

    console.log(`Device removed: ${deviceId}`);
    return { success: true };
  }

  /**
   * Start polling a device
   */
  startPolling(deviceId, callback) {
    if (!this.devices.has(deviceId)) {
      throw new Error(`Device ${deviceId} not found`);
    }

    if (this.pollingIntervals.has(deviceId)) {
      console.log(`Polling already active for device: ${deviceId}`);
      return;
    }

    const pollDevice = async () => {
      try {
        const metrics = await this.pollAllMetrics(deviceId);
        const device = this.devices.get(deviceId);
        device.lastUpdate = new Date();
        device.status = 'online';

        // Check thresholds and generate alerts
        const alerts = this.checkThresholds(deviceId, metrics);
        
        if (callback) {
          callback(deviceId, metrics, alerts);
        }
      } catch (error) {
        console.error(`Polling error for device ${deviceId}:`, error.message);
        const device = this.devices.get(deviceId);
        device.status = 'error';
        device.error = error.message;
      }
    };

    // Initial poll
    pollDevice();

    // Set up interval
    const interval = setInterval(pollDevice, config.snmp.pollInterval);
    this.pollingIntervals.set(deviceId, interval);

    console.log(`Started polling device: ${deviceId}`);
  }

  /**
   * Stop polling a device
   */
  stopPolling(deviceId) {
    const interval = this.pollingIntervals.get(deviceId);
    if (interval) {
      clearInterval(interval);
      this.pollingIntervals.delete(deviceId);
      console.log(`Stopped polling device: ${deviceId}`);
    }
  }

  /**
   * Poll all metrics for a device
   */
  async pollAllMetrics(deviceId) {
    const [cpu, memory, disk, network, battery, system] = await Promise.allSettled([
      this.getCPUMetrics(deviceId),
      this.getMemoryMetrics(deviceId),
      this.getDiskMetrics(deviceId),
      this.getNetworkMetrics(deviceId),
      this.getBatteryMetrics(deviceId),
      this.getSystemInfo(deviceId)
    ]);

    const metrics = {
      timestamp: new Date().toISOString(),
      cpu: cpu.status === 'fulfilled' ? cpu.value : null,
      memory: memory.status === 'fulfilled' ? memory.value : null,
      disk: disk.status === 'fulfilled' ? disk.value : null,
      network: network.status === 'fulfilled' ? network.value : null,
      battery: battery.status === 'fulfilled' ? battery.value : null,
      system: system.status === 'fulfilled' ? system.value : null
    };

    // Store metrics with retention limit
    this.storeMetrics(deviceId, metrics);

    return metrics;
  }

  /**
   * Get CPU metrics
   */
  async getCPUMetrics(deviceId) {
    const session = this.sessions.get(deviceId);
    const oids = [
      config.oids.cpuUser,
      config.oids.cpuSystem,
      config.oids.cpuIdle
    ];

    return new Promise((resolve, reject) => {
      session.get(oids, (error, varbinds) => {
        if (error) {
          reject(error);
        } else {
          const cpuUser = varbinds[0] ? parseInt(varbinds[0].value) : 0;
          const cpuSystem = varbinds[1] ? parseInt(varbinds[1].value) : 0;
          const cpuIdle = varbinds[2] ? parseInt(varbinds[2].value) : 0;
          
          const cpuUsage = 100 - cpuIdle;

          resolve({
            usage: Math.max(0, Math.min(100, cpuUsage)),
            user: cpuUser,
            system: cpuSystem,
            idle: cpuIdle
          });
        }
      });
    });
  }

  /**
   * Get Memory metrics
   */
  async getMemoryMetrics(deviceId) {
    const session = this.sessions.get(deviceId);
    const oids = [
      config.oids.memTotalReal,
      config.oids.memAvailReal,
      config.oids.memBuffer,
      config.oids.memCached
    ];

    return new Promise((resolve, reject) => {
      session.get(oids, (error, varbinds) => {
        if (error) {
          reject(error);
        } else {
          const total = varbinds[0] ? parseInt(varbinds[0].value) : 0;
          const available = varbinds[1] ? parseInt(varbinds[1].value) : 0;
          const buffer = varbinds[2] ? parseInt(varbinds[2].value) : 0;
          const cached = varbinds[3] ? parseInt(varbinds[3].value) : 0;
          
          const used = total - available;
          const usagePercent = total > 0 ? (used / total) * 100 : 0;

          resolve({
            total: total,
            used: used,
            available: available,
            buffer: buffer,
            cached: cached,
            usage: Math.max(0, Math.min(100, usagePercent))
          });
        }
      });
    });
  }

  /**
   * Get Disk metrics
   */
  async getDiskMetrics(deviceId) {
    const session = this.sessions.get(deviceId);
    const baseOid = config.oids.dskPercent;

    return new Promise((resolve, reject) => {
      // Get first disk partition percentage
      session.get([baseOid + '.1'], (error, varbinds) => {
        if (error) {
          reject(error);
        } else {
          const diskUsage = varbinds[0] ? parseInt(varbinds[0].value) : 0;

          resolve({
            usage: Math.max(0, Math.min(100, diskUsage)),
            path: '/'
          });
        }
      });
    });
  }

  /**
   * Get Network metrics
   */
  async getNetworkMetrics(deviceId) {
    const session = this.sessions.get(deviceId);
    
    return new Promise((resolve, reject) => {
      // Get network interface stats for interface 1 (usually eth0 or lo)
      const oids = [
        config.oids.ifInOctets + '.2',  // Interface 2 (usually first real interface)
        config.oids.ifOutOctets + '.2'
      ];

      session.get(oids, (error, varbinds) => {
        if (error) {
          reject(error);
        } else {
          const inOctets = varbinds[0] ? parseInt(varbinds[0].value) : 0;
          const outOctets = varbinds[1] ? parseInt(varbinds[1].value) : 0;

          // Calculate bandwidth usage (bytes per second)
          const previousStats = this.previousNetworkStats.get(deviceId) || { inOctets: 0, outOctets: 0, timestamp: Date.now() };
          const timeDiff = (Date.now() - previousStats.timestamp) / 1000; // seconds

          const inBytesPerSec = timeDiff > 0 ? (inOctets - previousStats.inOctets) / timeDiff : 0;
          const outBytesPerSec = timeDiff > 0 ? (outOctets - previousStats.outOctets) / timeDiff : 0;

          // Store current stats for next calculation
          this.previousNetworkStats.set(deviceId, {
            inOctets,
            outOctets,
            timestamp: Date.now()
          });

          resolve({
            inBytes: inOctets,
            outBytes: outOctets,
            inBytesPerSec: Math.max(0, inBytesPerSec),
            outBytesPerSec: Math.max(0, outBytesPerSec),
            totalBytesPerSec: Math.max(0, inBytesPerSec + outBytesPerSec)
          });
        }
      });
    });
  }

  /**
   * Get Battery metrics (optional - may not be available on all systems)
   */
  async getBatteryMetrics(deviceId) {
    const session = this.sessions.get(deviceId);
    const oids = [config.oids.upsBatteryCapacity];

    return new Promise((resolve, reject) => {
      session.get(oids, (error, varbinds) => {
        if (error || !varbinds[0] || varbinds[0].value === null) {
          // Battery info not available
          resolve({
            available: false,
            capacity: null
          });
        } else {
          const capacity = parseInt(varbinds[0].value);
          resolve({
            available: true,
            capacity: Math.max(0, Math.min(100, capacity))
          });
        }
      });
    });
  }

  /**
   * Get System information
   */
  async getSystemInfo(deviceId) {
    const session = this.sessions.get(deviceId);
    const oids = [
      config.oids.sysDescr,
      config.oids.sysName,
      config.oids.sysUpTime
    ];

    return new Promise((resolve, reject) => {
      session.get(oids, (error, varbinds) => {
        if (error) {
          reject(error);
        } else {
          resolve({
            description: varbinds[0] ? varbinds[0].value.toString() : 'Unknown',
            hostname: varbinds[1] ? varbinds[1].value.toString() : 'Unknown',
            uptime: varbinds[2] ? parseInt(varbinds[2].value) : 0
          });
        }
      });
    });
  }

  /**
   * Store metrics with retention limit
   */
  storeMetrics(deviceId, metrics) {
    const deviceMetrics = this.metrics.get(deviceId);
    const maxPoints = config.dataRetention.maxDataPoints;

    // Store each metric type
    ['cpu', 'memory', 'disk', 'network'].forEach(type => {
      if (metrics[type]) {
        deviceMetrics[type].push({
          timestamp: metrics.timestamp,
          ...metrics[type]
        });

        // Trim to max data points
        if (deviceMetrics[type].length > maxPoints) {
          deviceMetrics[type] = deviceMetrics[type].slice(-maxPoints);
        }
      }
    });

    // Store battery separately (may not always be available)
    if (metrics.battery && metrics.battery.available) {
      deviceMetrics.battery.push({
        timestamp: metrics.timestamp,
        ...metrics.battery
      });

      if (deviceMetrics.battery.length > maxPoints) {
        deviceMetrics.battery = deviceMetrics.battery.slice(-maxPoints);
      }
    }

    // Store system info (not time-series)
    if (metrics.system) {
      deviceMetrics.system = metrics.system;
    }
  }

  /**
   * Check thresholds and generate alerts
   */
  checkThresholds(deviceId, metrics) {
    const alerts = [];
    const device = this.devices.get(deviceId);
    const thresholds = config.thresholds;

    // Check CPU
    if (metrics.cpu && metrics.cpu.usage >= thresholds.cpu.critical) {
      alerts.push({
        deviceId,
        deviceName: device.name,
        type: 'cpu',
        severity: 'critical',
        message: `CPU usage critical: ${metrics.cpu.usage.toFixed(1)}%`,
        value: metrics.cpu.usage,
        threshold: thresholds.cpu.critical,
        timestamp: new Date().toISOString()
      });
    } else if (metrics.cpu && metrics.cpu.usage >= thresholds.cpu.warning) {
      alerts.push({
        deviceId,
        deviceName: device.name,
        type: 'cpu',
        severity: 'warning',
        message: `CPU usage high: ${metrics.cpu.usage.toFixed(1)}%`,
        value: metrics.cpu.usage,
        threshold: thresholds.cpu.warning,
        timestamp: new Date().toISOString()
      });
    }

    // Check Memory
    if (metrics.memory && metrics.memory.usage >= thresholds.memory.critical) {
      alerts.push({
        deviceId,
        deviceName: device.name,
        type: 'memory',
        severity: 'critical',
        message: `Memory usage critical: ${metrics.memory.usage.toFixed(1)}%`,
        value: metrics.memory.usage,
        threshold: thresholds.memory.critical,
        timestamp: new Date().toISOString()
      });
    } else if (metrics.memory && metrics.memory.usage >= thresholds.memory.warning) {
      alerts.push({
        deviceId,
        deviceName: device.name,
        type: 'memory',
        severity: 'warning',
        message: `Memory usage high: ${metrics.memory.usage.toFixed(1)}%`,
        value: metrics.memory.usage,
        threshold: thresholds.memory.warning,
        timestamp: new Date().toISOString()
      });
    }

    // Check Disk
    if (metrics.disk && metrics.disk.usage >= thresholds.disk.critical) {
      alerts.push({
        deviceId,
        deviceName: device.name,
        type: 'disk',
        severity: 'critical',
        message: `Disk usage critical: ${metrics.disk.usage.toFixed(1)}%`,
        value: metrics.disk.usage,
        threshold: thresholds.disk.critical,
        timestamp: new Date().toISOString()
      });
    } else if (metrics.disk && metrics.disk.usage >= thresholds.disk.warning) {
      alerts.push({
        deviceId,
        deviceName: device.name,
        type: 'disk',
        severity: 'warning',
        message: `Disk usage high: ${metrics.disk.usage.toFixed(1)}%`,
        value: metrics.disk.usage,
        threshold: thresholds.disk.warning,
        timestamp: new Date().toISOString()
      });
    }

    // Check Battery (if available)
    if (metrics.battery && metrics.battery.available) {
      if (metrics.battery.capacity <= thresholds.battery.critical) {
        alerts.push({
          deviceId,
          deviceName: device.name,
          type: 'battery',
          severity: 'critical',
          message: `Battery level critical: ${metrics.battery.capacity}%`,
          value: metrics.battery.capacity,
          threshold: thresholds.battery.critical,
          timestamp: new Date().toISOString()
        });
      } else if (metrics.battery.capacity <= thresholds.battery.warning) {
        alerts.push({
          deviceId,
          deviceName: device.name,
          type: 'battery',
          severity: 'warning',
          message: `Battery level low: ${metrics.battery.capacity}%`,
          value: metrics.battery.capacity,
          threshold: thresholds.battery.warning,
          timestamp: new Date().toISOString()
        });
      }
    }

    // Store alerts
    if (alerts.length > 0) {
      this.alerts.push(...alerts);
      
      // Trim alert history
      if (this.alerts.length > config.alerts.maxAlertHistory) {
        this.alerts = this.alerts.slice(-config.alerts.maxAlertHistory);
      }
    }

    return alerts;
  }

  /**
   * Get all devices
   */
  getDevices() {
    return Array.from(this.devices.values());
  }

  /**
   * Get metrics for a device
   */
  getMetrics(deviceId) {
    return this.metrics.get(deviceId);
  }

  /**
   * Get all alerts
   */
  getAlerts() {
    return this.alerts;
  }

  /**
   * Clear alerts
   */
  clearAlerts() {
    this.alerts = [];
  }

  /**
   * Cleanup and close all sessions
   */
  cleanup() {
    // Stop all polling
    this.pollingIntervals.forEach((interval, deviceId) => {
      this.stopPolling(deviceId);
    });

    // Close all sessions
    this.sessions.forEach(session => {
      session.close();
    });

    console.log('SNMP Manager cleanup completed');
  }
}

module.exports = SNMPManager;
