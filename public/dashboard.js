/**
 * SNMP Performance Monitoring Dashboard
 * Frontend JavaScript for real-time monitoring
 */

// Global state
let socket = null;
let devices = new Map();
let charts = new Map();
let alerts = [];
let config = {};

// Initialize socket connection
function initializeSocket() {
  socket = io();

  // Connection status handlers
  socket.on('connect', () => {
    updateConnectionStatus('connected', 'Connected to server');
    console.log('Connected to server');
  });

  socket.on('disconnect', () => {
    updateConnectionStatus('disconnected', 'Disconnected from server');
    console.log('Disconnected from server');
  });

  socket.on('connect_error', () => {
    updateConnectionStatus('error', 'Connection error');
  });

  // Data handlers
  socket.on('initialData', (data) => {
    console.log('Received initial data:', data);
    config = data.config || {};
    
    if (data.devices && data.devices.length > 0) {
      data.devices.forEach(device => {
        devices.set(device.id, device);
        createDeviceCard(device);
      });
      updateDeviceCount();
    } else {
      showNoDevices();
    }

    if (data.alerts) {
      alerts = data.alerts;
      updateAlertCount();
    }
  });

  socket.on('metrics', (data) => {
    updateDeviceMetrics(data.deviceId, data.metrics, data.history);
  });

  socket.on('alerts', (newAlerts) => {
    newAlerts.forEach(alert => {
      alerts.push(alert);
      showAlertNotification(alert);
    });
    updateAlertCount();
  });

  socket.on('clientCount', (count) => {
    document.getElementById('clientCount').textContent = count;
  });

  socket.on('deviceAdded', (device) => {
    devices.set(device.id, device);
    createDeviceCard(device);
    updateDeviceCount();
    hideNoDevices();
  });

  socket.on('deviceRemoved', (data) => {
    removeDeviceCard(data.id);
    devices.delete(data.id);
    updateDeviceCount();
    if (devices.size === 0) {
      showNoDevices();
    }
  });

  socket.on('alertsCleared', () => {
    alerts = [];
    updateAlertCount();
    closeAlertBanner();
  });

  socket.on('error', (error) => {
    console.error('Socket error:', error);
    showNotification('Error: ' + error.message, 'error');
  });
}

// Update connection status
function updateConnectionStatus(status, message) {
  const statusEl = document.getElementById('connectionStatus');
  statusEl.className = `connection-status ${status}`;
  statusEl.querySelector('.status-text').textContent = message;
}

// Create device card
function createDeviceCard(device) {
  const container = document.getElementById('devicesContainer');
  
  const card = document.createElement('div');
  card.className = 'device-card';
  card.id = `device-${device.id}`;
  
  card.innerHTML = `
    <div class="device-header">
      <div class="device-info">
        <h3 class="device-name">${device.name}</h3>
        <span class="device-host">${device.host}</span>
        <span class="device-status status-${device.status || 'connecting'}">${device.status || 'connecting'}</span>
      </div>
      <div class="device-actions">
        <button class="btn-icon" onclick="refreshDevice('${device.id}')" title="Refresh">🔄</button>
        <button class="btn-icon" onclick="removeDevice('${device.id}')" title="Remove">🗑️</button>
      </div>
    </div>

    <div class="metrics-grid">
      <!-- CPU Metric -->
      <div class="metric-card">
        <div class="metric-header">
          <span class="metric-icon">💻</span>
          <span class="metric-title">CPU Usage</span>
        </div>
        <div class="metric-value" id="${device.id}-cpu-value">--</div>
        <div class="metric-chart-container">
          <canvas id="${device.id}-cpu-chart"></canvas>
        </div>
      </div>

      <!-- Memory Metric -->
      <div class="metric-card">
        <div class="metric-header">
          <span class="metric-icon">🧠</span>
          <span class="metric-title">Memory Usage</span>
        </div>
        <div class="metric-value" id="${device.id}-memory-value">--</div>
        <div class="metric-chart-container">
          <canvas id="${device.id}-memory-chart"></canvas>
        </div>
      </div>

      <!-- Disk Metric -->
      <div class="metric-card">
        <div class="metric-header">
          <span class="metric-icon">💾</span>
          <span class="metric-title">Disk Usage</span>
        </div>
        <div class="metric-value" id="${device.id}-disk-value">--</div>
        <div class="metric-chart-container">
          <canvas id="${device.id}-disk-chart"></canvas>
        </div>
      </div>

      <!-- Network Metric -->
      <div class="metric-card">
        <div class="metric-header">
          <span class="metric-icon">🌐</span>
          <span class="metric-title">Network Traffic</span>
        </div>
        <div class="metric-value" id="${device.id}-network-value">--</div>
        <div class="metric-chart-container">
          <canvas id="${device.id}-network-chart"></canvas>
        </div>
      </div>
    </div>

    <div class="device-footer">
      <div class="system-info" id="${device.id}-system-info">
        <span class="info-item">System: Loading...</span>
      </div>
      <div class="last-update">
        Last update: <span id="${device.id}-last-update">Never</span>
      </div>
    </div>
  `;
  
  container.appendChild(card);
  
  // Initialize charts
  initializeCharts(device.id);
}

// Initialize charts for a device
function initializeCharts(deviceId) {
  const chartConfig = {
    type: 'line',
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false
        },
        tooltip: {
          mode: 'index',
          intersect: false
        }
      },
      scales: {
        x: {
          display: false
        },
        y: {
          beginAtZero: true,
          max: 100,
          ticks: {
            callback: function(value) {
              return value + '%';
            }
          }
        }
      },
      animation: {
        duration: 300
      }
    }
  };

  // CPU Chart
  const cpuCtx = document.getElementById(`${deviceId}-cpu-chart`).getContext('2d');
  charts.set(`${deviceId}-cpu`, new Chart(cpuCtx, {
    ...chartConfig,
    data: {
      labels: [],
      datasets: [{
        label: 'CPU Usage',
        data: [],
        borderColor: '#3b82f6',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        borderWidth: 2,
        fill: true,
        tension: 0.4
      }]
    }
  }));

  // Memory Chart
  const memoryCtx = document.getElementById(`${deviceId}-memory-chart`).getContext('2d');
  charts.set(`${deviceId}-memory`, new Chart(memoryCtx, {
    ...chartConfig,
    data: {
      labels: [],
      datasets: [{
        label: 'Memory Usage',
        data: [],
        borderColor: '#8b5cf6',
        backgroundColor: 'rgba(139, 92, 246, 0.1)',
        borderWidth: 2,
        fill: true,
        tension: 0.4
      }]
    }
  }));

  // Disk Chart
  const diskCtx = document.getElementById(`${deviceId}-disk-chart`).getContext('2d');
  charts.set(`${deviceId}-disk`, new Chart(diskCtx, {
    ...chartConfig,
    data: {
      labels: [],
      datasets: [{
        label: 'Disk Usage',
        data: [],
        borderColor: '#10b981',
        backgroundColor: 'rgba(16, 185, 129, 0.1)',
        borderWidth: 2,
        fill: true,
        tension: 0.4
      }]
    }
  }));

  // Network Chart (different scale)
  const networkCtx = document.getElementById(`${deviceId}-network-chart`).getContext('2d');
  const networkConfig = { ...chartConfig };
  networkConfig.options.scales.y = {
    beginAtZero: true,
    ticks: {
      callback: function(value) {
        return formatBytes(value) + '/s';
      }
    }
  };
  
  charts.set(`${deviceId}-network`, new Chart(networkCtx, {
    ...networkConfig,
    data: {
      labels: [],
      datasets: [{
        label: 'Network Traffic',
        data: [],
        borderColor: '#f59e0b',
        backgroundColor: 'rgba(245, 158, 11, 0.1)',
        borderWidth: 2,
        fill: true,
        tension: 0.4
      }]
    }
  }));
}

// Update device metrics
function updateDeviceMetrics(deviceId, metrics, history) {
  if (!metrics) return;

  // Update device status
  const device = devices.get(deviceId);
  if (device) {
    device.status = 'online';
    const statusEl = document.querySelector(`#device-${deviceId} .device-status`);
    if (statusEl) {
      statusEl.className = 'device-status status-online';
      statusEl.textContent = 'online';
    }
  }

  // Update CPU
  if (metrics.cpu) {
    updateMetric(deviceId, 'cpu', metrics.cpu.usage, history?.cpu);
  }

  // Update Memory
  if (metrics.memory) {
    updateMetric(deviceId, 'memory', metrics.memory.usage, history?.memory);
  }

  // Update Disk
  if (metrics.disk) {
    updateMetric(deviceId, 'disk', metrics.disk.usage, history?.disk);
  }

  // Update Network
  if (metrics.network) {
    updateNetworkMetric(deviceId, metrics.network.totalBytesPerSec, history?.network);
  }

  // Update System Info
  if (metrics.system) {
    updateSystemInfo(deviceId, metrics.system);
  }

  // Update last update time
  const lastUpdateEl = document.getElementById(`${deviceId}-last-update`);
  if (lastUpdateEl) {
    lastUpdateEl.textContent = new Date().toLocaleTimeString();
  }
}

// Update individual metric
function updateMetric(deviceId, metricType, value, history) {
  const valueEl = document.getElementById(`${deviceId}-${metricType}-value`);
  if (valueEl) {
    const formattedValue = value.toFixed(1);
    valueEl.textContent = `${formattedValue}%`;
    
    // Apply color based on thresholds
    const thresholds = config.thresholds?.[metricType] || { warning: 70, critical: 85 };
    if (value >= thresholds.critical) {
      valueEl.className = 'metric-value critical';
    } else if (value >= thresholds.warning) {
      valueEl.className = 'metric-value warning';
    } else {
      valueEl.className = 'metric-value normal';
    }
  }

  // Update chart
  const chart = charts.get(`${deviceId}-${metricType}`);
  if (chart && history) {
    const labels = history.map(h => new Date(h.timestamp).toLocaleTimeString());
    const data = history.map(h => h.usage);
    
    chart.data.labels = labels;
    chart.data.datasets[0].data = data;
    chart.update('none');
  }
}

// Update network metric
function updateNetworkMetric(deviceId, value, history) {
  const valueEl = document.getElementById(`${deviceId}-network-value`);
  if (valueEl) {
    valueEl.textContent = formatBytes(value) + '/s';
    valueEl.className = 'metric-value normal';
  }

  // Update chart
  const chart = charts.get(`${deviceId}-network`);
  if (chart && history) {
    const labels = history.map(h => new Date(h.timestamp).toLocaleTimeString());
    const data = history.map(h => h.totalBytesPerSec || 0);
    
    chart.data.labels = labels;
    chart.data.datasets[0].data = data;
    chart.update('none');
  }
}

// Update system info
function updateSystemInfo(deviceId, systemInfo) {
  const infoEl = document.getElementById(`${deviceId}-system-info`);
  if (infoEl && systemInfo) {
    const uptime = formatUptime(systemInfo.uptime);
    infoEl.innerHTML = `
      <span class="info-item">📋 ${systemInfo.hostname || 'Unknown'}</span>
      <span class="info-item">⏱️ Uptime: ${uptime}</span>
    `;
  }
}

// Format bytes to human readable
function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Format uptime
function formatUptime(timeticks) {
  const seconds = Math.floor(timeticks / 100);
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

// Show alert notification
function showAlertNotification(alert) {
  const banner = document.getElementById('alertBanner');
  const message = document.getElementById('alertMessage');
  
  message.textContent = `${alert.deviceName}: ${alert.message}`;
  banner.className = `alert-banner ${alert.severity}`;
  
  // Auto-hide after 5 seconds
  setTimeout(() => {
    closeAlertBanner();
  }, 5000);
}

// Close alert banner
function closeAlertBanner() {
  const banner = document.getElementById('alertBanner');
  banner.className = 'alert-banner hidden';
}

// Update alert count
function updateAlertCount() {
  document.getElementById('alertCount').textContent = alerts.length;
  document.getElementById('alertCountBtn').textContent = alerts.length;
}

// Update device count
function updateDeviceCount() {
  document.getElementById('deviceCount').textContent = devices.size;
}

// Show/hide no devices message
function showNoDevices() {
  document.getElementById('noDevices').classList.remove('hidden');
  document.getElementById('devicesContainer').style.display = 'none';
}

function hideNoDevices() {
  document.getElementById('noDevices').classList.add('hidden');
  document.getElementById('devicesContainer').style.display = 'grid';
}

// Modal functions
function showAddDeviceModal() {
  document.getElementById('addDeviceModal').classList.remove('hidden');
}

function closeAddDeviceModal() {
  document.getElementById('addDeviceModal').classList.add('hidden');
  document.getElementById('addDeviceForm').reset();
}

function showAlertsModal() {
  const modal = document.getElementById('alertsModal');
  const alertsList = document.getElementById('alertsList');
  
  if (alerts.length === 0) {
    alertsList.innerHTML = '<p class="no-alerts">No alerts to display</p>';
  } else {
    alertsList.innerHTML = alerts.map(alert => `
      <div class="alert-item ${alert.severity}">
        <div class="alert-item-header">
          <span class="alert-severity">${alert.severity.toUpperCase()}</span>
          <span class="alert-time">${new Date(alert.timestamp).toLocaleString()}</span>
        </div>
        <div class="alert-item-body">
          <strong>${alert.deviceName}</strong>: ${alert.message}
        </div>
      </div>
    `).reverse().join('');
  }
  
  modal.classList.remove('hidden');
}

function closeAlertsModal() {
  document.getElementById('alertsModal').classList.add('hidden');
}

function showExportModal() {
  const modal = document.getElementById('exportModal');
  const select = document.getElementById('exportDevice');
  
  select.innerHTML = Array.from(devices.values()).map(device => 
    `<option value="${device.id}">${device.name}</option>`
  ).join('');
  
  modal.classList.remove('hidden');
}

function closeExportModal() {
  document.getElementById('exportModal').classList.add('hidden');
}

// Device management functions
async function addDevice(event) {
  event.preventDefault();
  
  const id = document.getElementById('deviceId').value.trim();
  const name = document.getElementById('deviceName').value.trim();
  const host = document.getElementById('deviceHost').value.trim();
  const community = document.getElementById('deviceCommunity').value.trim() || 'public';
  
  try {
    const response = await fetch('/api/devices', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, name, host, community })
    });
    
    const result = await response.json();
    
    if (result.success) {
      showNotification('Device added successfully', 'success');
      closeAddDeviceModal();
    } else {
      showNotification('Error: ' + result.error, 'error');
    }
  } catch (error) {
    showNotification('Failed to add device: ' + error.message, 'error');
  }
}

async function removeDevice(deviceId) {
  if (!confirm('Are you sure you want to remove this device?')) {
    return;
  }
  
  try {
    const response = await fetch(`/api/devices/${deviceId}`, {
      method: 'DELETE'
    });
    
    const result = await response.json();
    
    if (result.success) {
      showNotification('Device removed successfully', 'success');
    } else {
      showNotification('Error: ' + result.error, 'error');
    }
  } catch (error) {
    showNotification('Failed to remove device: ' + error.message, 'error');
  }
}

function removeDeviceCard(deviceId) {
  const card = document.getElementById(`device-${deviceId}`);
  if (card) {
    card.remove();
  }
  
  // Destroy charts
  ['cpu', 'memory', 'disk', 'network'].forEach(type => {
    const chart = charts.get(`${deviceId}-${type}`);
    if (chart) {
      chart.destroy();
      charts.delete(`${deviceId}-${type}`);
    }
  });
}

function refreshDevice(deviceId) {
  socket.emit('refreshDevice', deviceId);
  showNotification('Refreshing device...', 'info');
}

function refreshAllDevices() {
  devices.forEach((device, deviceId) => {
    socket.emit('refreshDevice', deviceId);
  });
  showNotification('Refreshing all devices...', 'info');
}

async function clearAllAlerts() {
  try {
    const response = await fetch('/api/alerts', {
      method: 'DELETE'
    });
    
    const result = await response.json();
    
    if (result.success) {
      showNotification('Alerts cleared', 'success');
    }
  } catch (error) {
    showNotification('Failed to clear alerts: ' + error.message, 'error');
  }
}

function exportData() {
  if (devices.size === 0) {
    showNotification('No devices to export', 'warning');
    return;
  }
  showExportModal();
}

async function performExport() {
  const deviceId = document.getElementById('exportDevice').value;
  const format = document.getElementById('exportFormat').value;
  
  try {
    const response = await fetch(`/api/export/${deviceId}?format=${format}`);
    
    if (response.ok) {
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${deviceId}_metrics.${format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      showNotification('Data exported successfully', 'success');
      closeExportModal();
    } else {
      showNotification('Export failed', 'error');
    }
  } catch (error) {
    showNotification('Export error: ' + error.message, 'error');
  }
}

// Notification system
function showNotification(message, type = 'info') {
  const banner = document.getElementById('alertBanner');
  const messageEl = document.getElementById('alertMessage');
  
  messageEl.textContent = message;
  banner.className = `alert-banner ${type}`;
  
  setTimeout(() => {
    closeAlertBanner();
  }, 3000);
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
  initializeSocket();
});

// Close modals on outside click
window.onclick = function(event) {
  if (event.target.classList.contains('modal')) {
    event.target.classList.add('hidden');
  }
};
