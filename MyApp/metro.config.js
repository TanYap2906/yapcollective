const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
function folderPattern(name) {
  const escaped = path.resolve(__dirname, name).split(path.sep)
    .map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[/\\\\]');
  return new RegExp(`^${escaped}(?:[/\\\\]|$)`);
}
const existing = config.resolver.blockList;
config.resolver.blockList = [
  ...(Array.isArray(existing) ? existing : existing ? [existing] : []),
  folderPattern('node_modules-sdk57-backup'),
  folderPattern('dist'),
  folderPattern('web-build'),
];
// Bound concurrent transforms on development machines with limited free memory.
config.maxWorkers = 2;
module.exports = config;
