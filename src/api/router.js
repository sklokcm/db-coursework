function createRouter() {
  const routes = [];

  function add(method, path, handler) {
    const names = [];
    const pattern = path.replace(/:([A-Za-z_]+)/g, (_, name) => {
      names.push(name);
      return '([^/]+)';
    });
    routes.push({ method, regex: new RegExp(`^${pattern}/?$`), names, handler });
  }

  function match(method, pathname) {
    const allowed = [];
    for (const route of routes) {
      const m = route.regex.exec(pathname);
      if (!m) continue;
      if (route.method !== method) {
        allowed.push(route.method);
        continue;
      }
      const params = {};
      route.names.forEach((name, i) => {
        params[name] = decodeURIComponent(m[i + 1]);
      });
      return { handler: route.handler, params };
    }
    return allowed.length > 0 ? { allowed } : null;
  }

  return { add, match };
}

module.exports = { createRouter };
