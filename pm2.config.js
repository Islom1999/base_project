module.exports = {
  apps: [
    {
      name: 'base_server',
      script: 'dist/apps/base_server/main.js',
      cwd: '/root/base',
      env_file: 'apps/base_server/.env',
      instances: 1,
      exec_mode: 'fork',
      watch: false,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'development',
        PORT: 7269,
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 6972,
      },
    },
  ],
};
