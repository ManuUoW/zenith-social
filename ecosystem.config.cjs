module.exports = {
  apps: [{
    name: 'zenith-server',
    script: 'dist/server/index.js',
    env: { NODE_ENV: 'production' },
    watch: false,
    max_memory_restart: '500M',
    log_date_format: 'YYYY-MM-DD HH:mm:ss',
    error_file: 'logs/zenith-error.log',
    out_file: 'logs/zenith-out.log',
    merge_logs: true,
    restart_delay: 5000,
    max_restarts: 10,
  }]
};
