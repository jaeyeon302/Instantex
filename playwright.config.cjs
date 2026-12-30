const { defineConfig } = require('@playwright/test');
module.exports = defineConfig({testDir:'./tests',testMatch:'**/*.spec.cjs',timeout:20000,use:{baseURL:'http://127.0.0.1:8173',browserName:'chromium'},webServer:{command:'python -m http.server 8173 --directory ..',url:'http://127.0.0.1:8173/Instantex/',reuseExistingServer:true,timeout:20000}});
