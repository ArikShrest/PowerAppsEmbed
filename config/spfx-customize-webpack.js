module.exports = configuration => {
  configuration.module = configuration.module || {};
  configuration.module.rules = configuration.module.rules || [];
  configuration.module.rules.push({ test: /\.md$/i, type: 'asset/source' });

  // SPFx 1.23.2 replaces the launch URL's query string with debug parameters.
  // Restore configured page parameters after SPFx has generated its serve config.
  if (typeof configuration.devServer?.open === 'string') {
    const serve = require('./serve.json');
    // Task parameters belong to the serve plugin, not this customization task.
    // Use the default page configured for this project's development launch.
    const page = serve.serveConfigurations?.default?.pageUrl ?? serve.initialPage;
    if (page) {
      const launch = new URL(configuration.devServer.open);
      const configured = new URL(page);
      // A named serve configuration may launch another page. Do not mix in
      // parameters from the default page when their destinations differ.
      if (launch.origin !== configured.origin || launch.pathname !== configured.pathname) return;
      const debugKeys = new Set(launch.searchParams.keys());
      configured.searchParams.forEach((value, key) => {
        if (!debugKeys.has(key)) launch.searchParams.append(key, value);
      });
      configuration.devServer.open = launch.href;
    }
  }
};
