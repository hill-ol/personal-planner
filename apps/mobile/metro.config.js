const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.unstable_enablePackageExports = true;

// tslib's "node" export wraps its CommonJS build in a way Metro's server render can't import.
config.resolver.resolveRequest = (context, moduleName, platform) => {
    if (moduleName === 'tslib') {
        return context.resolveRequest(context, 'tslib/tslib.es6.js', platform);
    }
    return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
