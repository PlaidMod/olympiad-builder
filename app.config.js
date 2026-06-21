const baseConfig = require('./app.json');

function githubPagesBaseUrl() {
  const repository = process.env.GITHUB_REPOSITORY;
  if (!repository) return undefined;

  const repositoryName = repository.split('/')[1];
  return repositoryName ? `/${repositoryName}` : undefined;
}

module.exports = () => ({
  ...baseConfig.expo,
  experiments: {
    ...baseConfig.expo.experiments,
    baseUrl: process.env.EXPO_PUBLIC_BASE_URL || githubPagesBaseUrl(),
  },
});
