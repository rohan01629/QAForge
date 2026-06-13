export const storageConfig = () => ({
  storage: {
    backend: process.env.STORAGE_BACKEND ?? 'LOCAL',
    path: process.env.STORAGE_PATH ?? './storage',
    maxUploadMb: parseInt(process.env.STORAGE_MAX_UPLOAD_MB ?? '100', 10),
  },
});
