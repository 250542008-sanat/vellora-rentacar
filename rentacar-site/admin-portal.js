/*
 * Vellora - Bağımsız Admin Paneli sunucusu (müşteri sitesinden ayrı portta çalışır)
 * Çalıştırma: node admin-portal.js  (veya npm run admin)  ->  http://localhost:3001
 */
'use strict';

if (!process.env.SITE_URL) process.env.SITE_URL = 'http://localhost:3000';
const { startServer } = require('./server');
startServer({ adminOnly: true, port: Number(process.env.ADMIN_PORT) || 3001 });
