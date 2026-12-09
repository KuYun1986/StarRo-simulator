'use strict';

async function allowLocalRequests(context, origin) {
  await context.route('**/*', route =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort()
  );
}

module.exports = { allowLocalRequests };
