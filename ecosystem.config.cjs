/**
 * PM2: run from the repository root (after `npm install` and `npm run build`):
 *   export PUBLIC_BASE_URL="http://YOUR_PUBLIC_IP:3000"
 *   # Optional: let outbound simulator hit your own public base:
 *   export ALLOWED_WEBHOOK_TARGET_HOSTS="*"
 *   pm2 start ecosystem.config.cjs
 *
 * See README.md → “Deploy on AWS EC2 (PM2)”.
 */
module.exports = {
  apps: [
    {
      name: "learning-playground",
      cwd: __dirname,
      script: "server/index.js",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "800M",
      env: {
        NODE_ENV: "production",
        PORT: 3000
      }
    }
  ]
};

