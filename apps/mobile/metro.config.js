const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Keep Metro worker count bounded so Windows release builds do not exhaust commit memory
config.maxWorkers = 2;

module.exports = config;
