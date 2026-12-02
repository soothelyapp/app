module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    env: {
      // Release builds only: strip every console.* call so logs can't leak app
      // logic, endpoints or tokens to anyone attaching a debugger. Development
      // and the web preview keep console output. (babel-preset-expo is pinned in
      // devDependencies so this top-level config can resolve it.)
      production: {
        plugins: ['transform-remove-console'],
      },
    },
  };
};
