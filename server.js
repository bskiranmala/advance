/**
 * SNMP Performance Monitoring System - Main Server
 * Real-time monitoring of multiple systems using SNMP protocol
 */

const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const SNMPManager = require('./snmp-manager');
const config = require('./config');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

// Middleware
app.use(express.json());
app.use(express.static('public'));

// Initialize SNMP Manager
const snmpManager = new SNMPManager();

// Track connected clients
let connectedClients = 0;

// Initialize default devices
config.defaultDevices.forEach(device => {
  try {
    snmpManager.addDevice(device);
    snmpManager.startPolling(device.id, (deviceId, metrics, alerts) => {
      // Broadcast metrics to all connected clients
      io.emit('metrics', {
        deviceId,
        metrics,
        timestamp: new Date().toISOString()
      });

      // Broadcast alerts if any
      if (alerts && alerts.length > 0) {
        io.emit('alerts', alerts);
      }
    });
  } catch (error) {
    console.error(`Failed to initialize device ${device.id}:`, error.message);
  }
});

// REST API Endpoints

/**
 * GET /api/devices - Get all monitored devices
 */
app.get('/api/devices', (req, res) => {
  try {
    const devices = snmpManager.getDevices();
    res.json({ success: true, devices });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/devices - Add a new device to monitor
 */
app.post('/api/devices', (req, res) => {
  try {
    const { id, name, host, community } = req.body;

    if (!id || !name || !host) {
      return res.status(400).json({ 
        success: false, 
        error: 'Missing required fields: id, name, host' 
      });
    }

    const result = snmpManager.addDevice({ id, name, host, community });
    
    // Start polling the new device
    snmpManager.startPolling(id, (deviceId, metrics, alerts) => {
      io.emit('metrics', { deviceId, metrics, timestamp: new Date().toISOString() });
      if (alerts && alerts.length > 0) {
        io.emit('alerts', alerts);
      }
    });

    // Notify all clients about the new device
    io.emit('deviceAdded', { id, name, host });

    res.json({ success: true, message: 'Device added successfully', deviceId: id });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * DELETE /api/devices/:id - Remove a device from monitoring
 */
app.delete('/api/devices/:id', (req, res) => {
  try {
    const { id } = req.params;
    const result = snmpManager.removeDevice(id);

    // Notify all clients about device removal
    io.emit('deviceRemoved', { id });

    res.json({ success: true, message: 'Device removed successfully' });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/metrics/:deviceId - Get metrics for a specific device
 */
app.get('/api/metrics/:deviceId', (req, res) => {
  try {
    const { deviceId } = req.params;
    const metrics = snmpManager.getMetrics(deviceId);

    if (!metrics) {
      return res.status(404).json({ 
        success: false, 
        error: 'Device not found' 
      });
    }

    res.json({ success: true, deviceId, metrics });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/alerts - Get all alerts
 */
app.get('/api/alerts', (req, res) => {
  try {
    const alerts = snmpManager.getAlerts();
    res.json({ success: true, alerts });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * DELETE /api/alerts - Clear all alerts
 */
app.delete('/api/alerts', (req, res) => {
  try {
    snmpManager.clearAlerts();
    io.emit('alertsCleared');
    res.json({ success: true, message: 'Alerts cleared' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/config - Get current configuration
 */
app.get('/api/config', (req, res) => {
  try {
    res.json({ 
      success: true, 
      config: {
        thresholds: config.thresholds,
        pollInterval: config.snmp.pollInterval,
        dataRetention: config.dataRetention
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/export/:deviceId - Export metrics data
 */
app.get('/api/export/:deviceId', (req, res) => {
  try {
    const { deviceId } = req.params;
    const { format = 'json' } = req.query;
    const metrics = snmpManager.getMetrics(deviceId);

    if (!metrics) {
      return res.status(404).json({ 
        success: false, 
        error: 'Device not found' 
      });
    }

    if (format === 'csv') {
      // Convert to CSV
      let csv = 'Timestamp,Metric Type,Value\n';
      
      ['cpu', 'memory', 'disk', 'network'].forEach(type => {
        metrics[type].forEach(entry => {
          const value = entry.usage || entry.totalBytesPerSec || 0;
          csv += `${entry.timestamp},${type},${value}\n`;
        });
      });

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${deviceId}_metrics.csv"`);
      res.send(csv);
    } else {
      // Return JSON
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="${deviceId}_metrics.json"`);
      res.json({ deviceId, metrics, exportedAt: new Date().toISOString() });
    }
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/status - Get server status
 */
app.get('/api/status', (req, res) => {
  try {
    const devices = snmpManager.getDevices();
    const alerts = snmpManager.getAlerts();
    
    res.json({
      success: true,
      status: 'running',
      connectedClients,
      devicesCount: devices.length,
      activeAlerts: alerts.length,
      uptime: process.uptime()
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// WebSocket Connection Handling
io.on('connection', (socket) => {
  connectedClients++;
  console.log(`Client connected. Total clients: ${connectedClients}`);

  // Send current client count
  io.emit('clientCount', connectedClients);

  // Send initial data
  socket.emit('initialData', {
    devices: snmpManager.getDevices(),
    alerts: snmpManager.getAlerts(),
    config: {
      thresholds: config.thresholds,
      pollInterval: config.snmp.pollInterval
    }
  });

  // Send current metrics for all devices
  snmpManager.getDevices().forEach(device => {
    const metrics = snmpManager.getMetrics(device.id);
    if (metrics) {
      socket.emit('metrics', {
        deviceId: device.id,
        metrics: {
          cpu: metrics.cpu[metrics.cpu.length - 1],
          memory: metrics.memory[metrics.memory.length - 1],
          disk: metrics.disk[metrics.disk.length - 1],
          network: metrics.network[metrics.network.length - 1],
          battery: metrics.battery[metrics.battery.length - 1],
          system: metrics.system
        },
        history: {
          cpu: metrics.cpu.slice(-20),
          memory: metrics.memory.slice(-20),
          disk: metrics.disk.slice(-20),
          network: metrics.network.slice(-20)
        }
      });
    }
  });

  // Handle client disconnect
  socket.on('disconnect', () => {
    connectedClients--;
    console.log(`Client disconnected. Total clients: ${connectedClients}`);
    io.emit('clientCount', connectedClients);
  });

  // Handle manual refresh request
  socket.on('refreshDevice', async (deviceId) => {
    try {
      const metrics = await snmpManager.pollAllMetrics(deviceId);
      socket.emit('metrics', {
        deviceId,
        metrics,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      socket.emit('error', {
        message: `Failed to refresh device ${deviceId}: ${error.message}`
      });
    }
  });

  // Handle clear alerts request
  socket.on('clearAlerts', () => {
    snmpManager.clearAlerts();
    io.emit('alertsCleared');
  });
});

// Error handling
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ 
    success: false, 
    error: 'Internal server error' 
  });
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down gracefully...');
  snmpManager.cleanup();
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGTERM', () => {
  console.log('\nShutting down gracefully...');
  snmpManager.cleanup();
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

// Start server
const PORT = config.server.port;
const HOST = config.server.host;

server.listen(PORT, HOST, () => {
  console.log('='.repeat(60));
  console.log('🚀 SNMP Performance Monitoring System');
  console.log('='.repeat(60));
  console.log(`Server running at http://${HOST}:${PORT}`);
  console.log(`Monitoring ${snmpManager.getDevices().length} device(s)`);
  console.log(`Poll interval: ${config.snmp.pollInterval / 1000} seconds`);
  console.log('='.repeat(60));
});
